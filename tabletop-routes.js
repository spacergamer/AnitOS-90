const crypto = require("node:crypto");

const BUCKET = "anitos-tabletop-assets";
const MAX_ASSET_BYTES = 10 * 1024 * 1024;
const CATEGORIES = new Set(["background", "ground", "wall", "door", "window", "decoration", "custom", "character"]);
const SHAPES = new Set(["square", "rectangle", "circle", "triangle", "pentagon", "hexagon", "heptagon", "octagon"]);
const MIME_EXTENSIONS = {"image/png":"png","image/jpeg":"jpg","image/webp":"webp"};

function sendError(res, status, error) {
  return res.status(status).json({error});
}

function boundedNumber(value, min, max, fallback) {
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max ? number : fallback;
}

function validId(value) {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(value);
}

function normalizeName(value, fallback, max = 80) {
  const name = String(value || "").trim().replace(/\s+/g, " ").slice(0, max);
  return name || fallback;
}

function getImageDimensions(buffer, mime) {
  if (mime === "image/png") {
    if (buffer.length < 24 || buffer.toString("hex", 0, 8) !== "89504e470d0a1a0a") throw new TypeError("O arquivo PNG é inválido.");
    return {width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20)};
  }
  if (mime === "image/webp") {
    if (buffer.length < 30 || buffer.toString("ascii", 0, 4) !== "RIFF" || buffer.toString("ascii", 8, 12) !== "WEBP") throw new TypeError("O arquivo WebP é inválido.");
    let offset = 12;
    while (offset + 8 <= buffer.length) {
      const kind = buffer.toString("ascii", offset, offset + 4);
      const length = buffer.readUInt32LE(offset + 4);
      const start = offset + 8;
      if (start + length > buffer.length) break;
      if (kind === "VP8X" && length >= 10) return {width: 1 + buffer.readUIntLE(start + 4, 3), height: 1 + buffer.readUIntLE(start + 7, 3)};
      if (kind === "VP8 " && length >= 10 && buffer[start + 3] === 0x9d && buffer[start + 4] === 0x01 && buffer[start + 5] === 0x2a) return {width: buffer.readUInt16LE(start + 6) & 0x3fff, height: buffer.readUInt16LE(start + 8) & 0x3fff};
      if (kind === "VP8L" && length >= 5 && buffer[start] === 0x2f) {
        const bits = buffer.readUInt32LE(start + 1);
        return {width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1};
      }
      offset = start + length + (length % 2);
    }
    throw new TypeError("Não foi possível ler as dimensões do WebP.");
  }
  if (mime === "image/jpeg") {
    if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) throw new TypeError("O arquivo JPEG é inválido.");
    let offset = 2;
    while (offset + 9 < buffer.length) {
      if (buffer[offset] !== 0xff) { offset++; continue; }
      const marker = buffer[offset + 1];
      offset += 2;
      if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (offset + 2 > buffer.length) break;
      const length = buffer.readUInt16BE(offset);
      if (length < 2 || offset + length > buffer.length) break;
      if ([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)) {
        return {height: buffer.readUInt16BE(offset + 3), width: buffer.readUInt16BE(offset + 5)};
      }
      offset += length;
    }
    throw new TypeError("Não foi possível ler as dimensões do JPEG.");
  }
  throw new TypeError("Formato de imagem não permitido. Use PNG, JPEG ou WebP.");
}

function storageConfig() {
  const url = String(process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || "";
  return url && key ? {url, key} : null;
}

function storageObjectUrl(config, storagePath) {
  return config.url + "/storage/v1/object/" + BUCKET + "/" + storagePath.split("/").map(encodeURIComponent).join("/");
}

async function ensureStorageBucket(config) {
  const headers = {apikey:config.key,authorization:"Bearer "+config.key,"content-type":"application/json"};
  const created = await fetch(config.url + "/storage/v1/bucket", {
    method:"POST",
    headers,
    body:JSON.stringify({id:BUCKET,name:BUCKET,public:false,fileSizeLimit:MAX_ASSET_BYTES,allowedMimeTypes:Object.keys(MIME_EXTENSIONS)})
  });
  if (created.ok) return;
  const existing = await fetch(config.url + "/storage/v1/bucket/" + encodeURIComponent(BUCKET), {headers});
  if (existing.ok) {
    const bucket = await existing.json().catch(()=>({}));
    if (bucket.public !== false) throw Object.assign(new Error("O bucket do Tabletop precisa permanecer privado."),{status:409});
    if (Number(bucket.file_size_limit)>0 && Number(bucket.file_size_limit)<MAX_ASSET_BYTES) throw Object.assign(new Error("O limite de tamanho do bucket é menor que o limite de importação do Tabletop."),{status:409});
    return;
  }
  const detail = await created.text().catch(()=>"");
  throw Object.assign(new Error("Não foi possível preparar o bucket privado do Tabletop. " + detail.slice(0,160)),{status:502});
}

async function storageUpload(storagePath, buffer, mime) {
  const config = storageConfig();
  if (!config) throw Object.assign(new Error("O armazenamento de arquivos ainda não foi configurado no servidor. Configure SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY."), {status:503});
  await ensureStorageBucket(config);
  const response = await fetch(storageObjectUrl(config, storagePath), {
    method: "POST",
    headers: {apikey: config.key, authorization: "Bearer " + config.key, "content-type": mime, "x-upsert": "false", "cache-control": "3600"},
    body: buffer
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw Object.assign(new Error("O armazenamento recusou o arquivo. " + detail.slice(0, 180)), {status:502});
  }
}

async function storageDelete(storagePath) {
  const config = storageConfig();
  if (!config) throw Object.assign(new Error("O armazenamento de arquivos não está configurado."), {status:503});
  const response = await fetch(config.url + "/storage/v1/object/" + BUCKET, {
    method: "DELETE",
    headers: {apikey: config.key, authorization: "Bearer " + config.key, "content-type": "application/json"},
    body: JSON.stringify({prefixes:[storagePath]})
  });
  if (!response.ok && response.status !== 404) throw Object.assign(new Error("Não foi possível remover o arquivo do armazenamento."), {status:502});
}

async function storageDownload(storagePath) {
  const config = storageConfig();
  if (!config) throw Object.assign(new Error("O armazenamento de arquivos não está configurado."), {status:503});
  const response = await fetch(storageObjectUrl(config, storagePath), {
    headers: {apikey: config.key, authorization: "Bearer " + config.key}
  });
  if (!response.ok) throw Object.assign(new Error("Arquivo não encontrado no armazenamento."), {status:404});
  return Buffer.from(await response.arrayBuffer());
}


function rotatedBounds(object) {
  const angle = Number(object.rotation || 0) * Math.PI / 180;
  const cosine = Math.abs(Math.cos(angle)), sine = Math.abs(Math.sin(angle));
  const halfWidth = Number(object.width) / 2, halfHeight = Number(object.height) / 2;
  return {
    left:Number(object.x) - cosine * halfWidth - sine * halfHeight,
    right:Number(object.x) + cosine * halfWidth + sine * halfHeight,
    top:Number(object.y) - sine * halfWidth - cosine * halfHeight,
    bottom:Number(object.y) + sine * halfWidth + cosine * halfHeight
  };
}
function boxesOverlap(a, b) {
  const boundsA = a.left === undefined ? rotatedBounds(a) : a;
  const boundsB = b.left === undefined ? rotatedBounds(b) : b;
  return boundsA.left < boundsB.right && boundsA.right > boundsB.left && boundsA.top < boundsB.bottom && boundsA.bottom > boundsB.top;
}
function tokenVisibleToUser(token, userId, ownerId) {
  if (userId === ownerId || token.visibility_mode === "everyone") return true;
  if (token.visibility_mode === "controller") return token.assigned_player_id === userId;
  return Array.isArray(token.visible_to_user_ids) && token.visible_to_user_ids.includes(userId);
}

function registerTabletopRoutes(app, express, db, requireAuth) {
  const authenticated = [requireAuth];
  const campaignRoom = campaignId => "tabletop:campaign:" + campaignId;
  const emitCampaignChange = (campaignId,kind) => {
    const io=app.get("io");
    if(io)io.to(campaignRoom(campaignId)).emit("tabletop:campaign:changed",{campaign_id:campaignId,kind});
  };
  const emitMapChange = (mapId,kind) => {
    const io=app.get("io");
    if(io)io.to(tabletopRoom(mapId)).emit("tabletop:map:changed",{map_id:mapId,kind});
  };
  const campaignAccess = async (campaignId, userId) => {
    const result = await db.query(
      "SELECT c.owner_id,c.title,EXISTS(SELECT 1 FROM anitos_campaign_members m WHERE m.campaign_id=c.id AND m.user_id=$2) AS is_member,c.tabletop_transmission_enabled FROM anitos_campaigns c WHERE c.id=$1 LIMIT 1",
      [campaignId, userId]
    );
    const campaign = result.rows[0];
    return campaign && (campaign.owner_id === userId || (campaign.is_member && campaign.tabletop_transmission_enabled !== false)) ? campaign : null;
  };
  const mapAccess = async (mapId, userId) => {
    const result = await db.query(
      "SELECT m.*,c.owner_id FROM anitos_tabletop_maps m JOIN anitos_campaigns c ON c.id=m.campaign_id WHERE m.id=$1 LIMIT 1",
      [mapId]
    );
    const map = result.rows[0];
    if (!map) return null;
    const access = await campaignAccess(map.campaign_id, userId);
    return access ? {map, access} : null;
  };
  const assetAccess = async (assetId, userId) => {
    const result = await db.query(
      "SELECT a.*,c.owner_id FROM anitos_tabletop_assets a JOIN anitos_campaigns c ON c.id=a.campaign_id WHERE a.id=$1 LIMIT 1",
      [assetId]
    );
    const asset = result.rows[0];
    if (!asset) return null;
    const access = await campaignAccess(asset.campaign_id, userId);
    return access ? {asset, access} : null;
  };
  const ownerOnly = (access, userId) => Boolean(access && access.owner_id === userId);

  app.get("/api/campaigns/:campaignId/tabletop", ...authenticated, async (req, res) => {
    try {
      const campaignId = String(req.params.campaignId || "");
      if (!validId(campaignId)) return sendError(res, 400, "Campanha inválida.");
      const access = await campaignAccess(campaignId, req.user.id);
      if (!access) return sendError(res, 404, "Campanha não encontrada ou sem permissão.");
      if(access.owner_id!==req.user.id&&access.tabletop_transmission_enabled===false)return sendError(res,403,"A transmissão desta mesa está desligada.");
      const [mapsResult, assetsResult, spritesResult] = await Promise.all([
        db.query("SELECT * FROM anitos_tabletop_maps WHERE campaign_id=$1 ORDER BY sort_order,created_at", [campaignId]),
        db.query("SELECT id,campaign_id,name,category,mime_type,file_size,width,height,shape,metadata,created_by,created_at FROM anitos_tabletop_assets WHERE campaign_id=$1 ORDER BY created_at DESC", [campaignId]),
        db.query("SELECT s.*,a.name AS asset_name,a.category AS asset_category,a.width AS asset_width,a.height AS asset_height,a.shape,a.mime_type FROM anitos_tabletop_sprites s JOIN anitos_tabletop_assets a ON a.id=s.asset_id WHERE s.campaign_id=$1 ORDER BY s.created_at DESC", [campaignId])
      ]);
      const maps = mapsResult.rows;
      if (maps.length) {
        const ids = maps.map(map => map.id);
        const [layersResult, objectsResult] = await Promise.all([
          db.query("SELECT * FROM anitos_tabletop_layers WHERE map_id=ANY($1::text[]) ORDER BY sort_order", [ids]),
          db.query("SELECT o.*,a.name AS asset_name,a.category AS asset_category,a.shape AS asset_shape,a.width AS asset_width,a.height AS asset_height,e.event_type,e.config AS event_config FROM anitos_tabletop_map_objects o LEFT JOIN anitos_tabletop_assets a ON a.id=o.asset_id LEFT JOIN anitos_tabletop_events e ON e.object_id=o.id WHERE o.map_id=ANY($1::text[]) ORDER BY o.z_index,o.created_at", [ids])
        ]);
        const layers = layersResult.rows;
        const objects = objectsResult.rows;
        for (const map of maps) {
          map.layers = layers.filter(layer => layer.map_id === map.id);
          map.objects = objects.filter(object => object.map_id === map.id).map(object => {
            const safeObject=Object.assign({},object,{file_url:"/api/tabletop/assets/" + object.asset_id + "/file"});
            if(access.owner_id!==req.user.id&&safeObject.event_type!=="window"){
              safeObject.event_config=safeObject.event_type==="door"
                ?{locked:Boolean(safeObject.event_config?.locked),open:Boolean(safeObject.event_config?.open)}
                :null;
            }
            return safeObject;
          });
        }
      }
      const storedSnapshotResult=await db.query("SELECT payload,updated_at FROM anitos_tabletop_snapshots WHERE campaign_id=$1 LIMIT 1",[campaignId]);
      const storedSnapshot=storedSnapshotResult.rows[0]?.payload||null;
      let savedSnapshot=null;
      if(storedSnapshot){
        if(access.owner_id===req.user.id)savedSnapshot=storedSnapshot;
        else{
          const safeMaps=(Array.isArray(storedSnapshot.maps)?storedSnapshot.maps:[]).map(map=>Object.assign({},map,{
            objects:(Array.isArray(map.objects)?map.objects:[]).map(object=>Object.assign({},object,{
              event_config:object.event_type==="door"?{locked:Boolean(object.event_config?.locked),open:Boolean(object.event_config?.open)}:null
            }))
          }));
          savedSnapshot={
            savedAt:storedSnapshot.savedAt||storedSnapshot.saved_at||storedSnapshotResult.rows[0].updated_at,
            maps:safeMaps,
            map:safeMaps.find(map=>map.id===storedSnapshot.map?.id)||safeMaps[0]||null,
            assets:Array.isArray(storedSnapshot.assets)?storedSnapshot.assets:[],
            sprites:Array.isArray(storedSnapshot.sprites)?storedSnapshot.sprites:[],
          };
        }
      }
      return res.json({campaignId,campaignTitle:access.title,canEdit:access.owner_id === req.user.id,transmissionEnabled:access.tabletop_transmission_enabled!==false,maps,assets:assetsResult.rows.map(asset => Object.assign({}, asset, {file_url:"/api/tabletop/assets/" + asset.id + "/file"})),sprites:spritesResult.rows.map(sprite=>Object.assign({},sprite,{file_url:"/api/tabletop/assets/"+sprite.asset_id+"/file"})),savedSnapshot});
    } catch (error) {
      console.error("[tabletop] Falha ao carregar mapas:", error.message);
      return sendError(res, 500, "Não foi possível carregar os mapas desta campanha.");
    }
  });

  app.patch("/api/campaigns/:campaignId/tabletop/transmission", ...authenticated, async (req,res) => {
    const campaignId=String(req.params.campaignId||"");
    if(!validId(campaignId))return sendError(res,400,"Campanha inválida.");
    if(typeof req.body?.enabled!=="boolean"||Object.keys(req.body||{}).some(key=>key!=="enabled"))return sendError(res,400,"Informe o estado booleano da transmissão.");
    try{
      const updated=await db.query(
        "UPDATE anitos_campaigns SET tabletop_transmission_enabled=$1,updated_at=now() WHERE id=$2 AND owner_id=$3 RETURNING tabletop_transmission_enabled",
        [req.body.enabled,campaignId,req.user.id]
      );
      if(!updated.rows[0])return sendError(res,404,"Campanha não encontrada ou somente o Mestre proprietário pode alterar a transmissão.");
      const enabled=updated.rows[0].tabletop_transmission_enabled!==false;
      const io=app.get("io");
      if(io)io.to(campaignRoom(campaignId)).emit("tabletop:transmission:changed",{campaign_id:campaignId,enabled});
      return res.json({success:true,enabled});
    }catch(error){
      console.error("[tabletop] Falha ao alterar transmissão:",error.message);
      return sendError(res,500,"Não foi possível alterar a transmissão da mesa.");
    }
  });

  app.put("/api/campaigns/:campaignId/tabletop/snapshot", ...authenticated, async (req,res) => {
    const campaignId=String(req.params.campaignId||"");
    if(!validId(campaignId))return sendError(res,400,"Campanha inválida.");
    const snapshot=req.body?.snapshot;
    if(!snapshot||typeof snapshot!=="object"||Array.isArray(snapshot)||!Array.isArray(snapshot.maps)||snapshot.maps.length>100||!Array.isArray(snapshot.assets)||snapshot.assets.length>500||!Array.isArray(snapshot.sprites)||snapshot.sprites.length>500||!Array.isArray(snapshot.tokens)||snapshot.tokens.length>1000)return sendError(res,400,"O save local não possui uma estrutura válida.");
    let serialized;
    try{serialized=JSON.stringify(snapshot);}catch{return sendError(res,400,"Não foi possível serializar o save local.");}
    if(Buffer.byteLength(serialized,"utf8")>14*1024*1024)return sendError(res,413,"O save local excede o limite de 14 MB. Reduza os arquivos importados e tente novamente.");
    try{
      const access=await campaignAccess(campaignId,req.user.id);
      if(!access)return sendError(res,404,"Campanha não encontrada ou sem permissão.");
      if(!ownerOnly(access,req.user.id))return sendError(res,403,"Somente o Mestre proprietário pode enviar o save local.");
      const saved=await db.query(
        "INSERT INTO anitos_tabletop_snapshots(campaign_id,payload,updated_by,updated_at) VALUES($1,$2::jsonb,$3,now()) ON CONFLICT(campaign_id) DO UPDATE SET payload=EXCLUDED.payload,updated_by=EXCLUDED.updated_by,updated_at=now() RETURNING updated_at",
        [campaignId,serialized,req.user.id]
      );
      return res.json({success:true,savedAt:saved.rows[0].updated_at});
    }catch(error){
      console.error("[tabletop] Falha ao enviar save local:",error.message);
      return sendError(res,500,"Não foi possível enviar o save local ao servidor.");
    }
  });

  app.post("/api/campaigns/:campaignId/tabletop/maps", ...authenticated, async (req, res) => {
    const campaignId = String(req.params.campaignId || "");
    if (!validId(campaignId)) return sendError(res, 400, "Campanha inválida.");
    try {
      const access = await campaignAccess(campaignId, req.user.id);
      if (!access) return sendError(res, 404, "Campanha não encontrada ou sem permissão.");
      if (!ownerOnly(access, req.user.id)) return sendError(res, 403, "Somente o Mestre proprietário pode criar mapas nesta etapa.");
      const id = crypto.randomUUID();
      const name = normalizeName(req.body?.name, "Novo mapa");
      const width = boundedNumber(req.body?.width, 256, 16384, 2400);
      const height = boundedNumber(req.body?.height, 256, 16384, 1600);
      const requestedGrid = Number(req.body?.grid_size);
      const gridSize = [16,32,64,128,256,512].includes(requestedGrid) ? requestedGrid : 64;
      const client = await db.connect();
      let map;
      try {
        await client.query("BEGIN");
        const inserted = await client.query(
          "INSERT INTO anitos_tabletop_maps(id,campaign_id,name,width,height,grid_enabled,grid_size,grid_color,background_color,rotation,created_by) VALUES($1,$2,$3,$4,$5,true,$7,'#9aa0a6','#ffffff',0,$6) RETURNING *",
          [id,campaignId,name,width,height,req.user.id,gridSize]
        );
        map = inserted.rows[0];
        const defaults = [["Terreno","ground",0],["Paredes","wall",1],["Portas","door",2],["Janelas","window",3],["Decoração","decoration",4],["Personalizados","custom",5]];
        map.layers=[];
        for (const [layerName,category,sort_order] of defaults) {
          const layer={id:crypto.randomUUID(),map_id:id,name:layerName,category,sort_order,visible:true,locked:false,opacity:1,revision:1};
          await client.query(
            "INSERT INTO anitos_tabletop_layers(id,map_id,name,category,sort_order) VALUES($1,$2,$3,$4,$5)",
            [layer.id,id,layerName,category,sort_order]
          );
          map.layers.push(layer);
        }
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
      emitCampaignChange(campaignId,"maps");
      return res.status(201).json({map});
    } catch (error) {
      console.error("[tabletop] Falha ao criar mapa:", error.message);
      return sendError(res, 500, "Não foi possível criar o mapa.");
    }
  });

  app.patch("/api/tabletop/maps/:mapId/layers/order", ...authenticated, async (req,res) => {
    const mapId=String(req.params.mapId||""),items=req.body?.layers;
    if(!validId(mapId)||!Array.isArray(items)||items.length<1||items.length>100)return sendError(res,400,"Lista de camadas inválida.");
    const ids=items.map(item=>String(item?.id||""));
    if(ids.some(id=>!validId(id))||new Set(ids).size!==ids.length||items.some(item=>!Number.isSafeInteger(item?.expected_revision)||item.expected_revision<1))return sendError(res,400,"Cada camada precisa de ID único e revisão válida.");
    try{
      const found=await mapAccess(mapId,req.user.id);
      if(!found)return sendError(res,404,"Mapa não encontrado ou sem permissão.");
      if(!ownerOnly(found.access,req.user.id))return sendError(res,403,"Somente o Mestre proprietário pode reorganizar as camadas.");
      const client=await db.connect();let layers=[];
      try{
        await client.query("BEGIN");
        const current=await client.query("SELECT * FROM anitos_tabletop_layers WHERE map_id=$1 ORDER BY sort_order,id FOR UPDATE",[mapId]);
        const byId=new Map(current.rows.map(layer=>[layer.id,layer]));
        if(current.rows.length!==items.length||items.some(item=>!byId.has(item.id))){
          await client.query("ROLLBACK");
          return sendError(res,409,"A lista de camadas mudou. Atualize a mesa antes de reorganizar.");
        }
        const stale=items.find(item=>byId.get(item.id).revision!==item.expected_revision);
        if(stale){
          await client.query("ROLLBACK");
          return res.status(409).json({error:"Uma camada foi alterada por outro participante.",current_layers:current.rows});
        }
        for(let index=0;index<items.length;index++){
          const result=await client.query("UPDATE anitos_tabletop_layers SET sort_order=$1,revision=revision+1 WHERE id=$2 AND map_id=$3 AND revision=$4 RETURNING *",[index,items[index].id,mapId,items[index].expected_revision]);
          if(!result.rows[0])throw new Error("A revisão da camada mudou durante a reorganização.");
          layers.push(result.rows[0]);
        }
        await client.query("COMMIT");
      }catch(error){await client.query("ROLLBACK");throw error;}
      finally{client.release();}
      emitMapChange(mapId,"layers");
      return res.json({layers});
    }catch(error){
      console.error("[tabletop] Falha ao reorganizar camadas:",error.message);
      return sendError(res,500,"Não foi possível reorganizar as camadas.");
    }
  });

  app.patch("/api/tabletop/layers/:layerId", ...authenticated, async (req,res) => {
    const layerId=String(req.params.layerId||"");
    const expectedRevision=Number(req.body?.expected_revision);
    if(!validId(layerId))return sendError(res,400,"Camada inválida.");
    if(!Number.isSafeInteger(expectedRevision)||expectedRevision<1)return sendError(res,400,"A revisão atual da camada é obrigatória.");
    try{
      const found=await db.query(
        "SELECT l.*,m.campaign_id,c.owner_id FROM anitos_tabletop_layers l JOIN anitos_tabletop_maps m ON m.id=l.map_id JOIN anitos_campaigns c ON c.id=m.campaign_id WHERE l.id=$1 LIMIT 1",
        [layerId]
      );
      const layer=found.rows[0];
      if(!layer)return sendError(res,404,"Camada não encontrada.");
      const access=await campaignAccess(layer.campaign_id,req.user.id);
      if(!access)return sendError(res,404,"Camada não encontrada ou sem permissão.");
      if(!ownerOnly(access,req.user.id))return sendError(res,403,"Somente o Mestre proprietário pode editar as camadas.");
      const body=req.body||{},updates=[],values=[];
      const fields={
        name:value=>typeof value==="string"&&value.trim().length>0&&value.trim().length<=80?value.trim().replace(/\\s+/g," "):null,
        visible:value=>typeof value==="boolean"?value:null,
        locked:value=>typeof value==="boolean"?value:null,
        opacity:value=>Number.isFinite(Number(value))&&Number(value)>=0&&Number(value)<=1?Number(value):null,
        sort_order:value=>Number.isSafeInteger(Number(value))&&Number(value)>=0&&Number(value)<=100000?Number(value):null
      };
      for(const key of Object.keys(fields)){
        if(!Object.prototype.hasOwnProperty.call(body,key))continue;
        const value=fields[key](body[key]);
        if(value===null||value===undefined)return sendError(res,400,"Valor inválido para "+key+".");
        values.push(value);updates.push(key+"=$"+values.length);
      }
      if(!updates.length)return sendError(res,400,"Nenhuma alteração válida foi enviada.");
      values.push(layerId);const idIndex=values.length;
      values.push(expectedRevision);const revisionIndex=values.length;
      const updated=await db.query(
        "UPDATE anitos_tabletop_layers SET "+updates.join(",")+",revision=revision+1 WHERE id=$"+idIndex+" AND revision=$"+revisionIndex+" RETURNING *",
        values
      );
      if(!updated.rows[0]){
        const current=await db.query("SELECT * FROM anitos_tabletop_layers WHERE id=$1 LIMIT 1",[layerId]);
        return res.status(409).json({error:"Esta camada foi alterada por outro participante. Os dados atuais foram carregados.",current_layer:current.rows[0]||null});
      }
      emitMapChange(layer.map_id,"layers");
      return res.json({layer:updated.rows[0]});
    }catch(error){
      console.error("[tabletop] Falha ao atualizar camada:",error.message);
      return sendError(res,500,"Não foi possível atualizar a camada.");
    }
  });

  app.patch("/api/tabletop/maps/:mapId", ...authenticated, async (req, res) => {
    try {
      const found = await mapAccess(String(req.params.mapId || ""), req.user.id);
      if (!found) return sendError(res, 404, "Mapa não encontrado ou sem permissão.");
      if (!ownerOnly(found.access, req.user.id)) return sendError(res, 403, "Somente o Mestre proprietário pode editar este mapa.");
      const fields = {
        name: value => normalizeName(value, found.map.name),
        width: value => boundedNumber(value,256,16384,null),
        height: value => boundedNumber(value,256,16384,null),
        grid_enabled: value => typeof value === "boolean" ? value : null,
        grid_size: value => boundedNumber(value,16,512,null),
        grid_color: value => /^#[0-9a-f]{6}$/i.test(String(value)) ? String(value) : null,
        background_color: value => /^#[0-9a-f]{6}$/i.test(String(value)) ? String(value) : null,
        rotation: value => [0,90,180,270].includes(Number(value)) ? Number(value) : null
      };
      const updates = [];
      const values = [];
      for (const key of Object.keys(fields)) {
        if (!Object.prototype.hasOwnProperty.call(req.body || {}, key)) continue;
        const value = fields[key](req.body[key]);
        if (value === null || value === undefined) return sendError(res, 400, "Valor inválido para " + key + ".");
        values.push(value);
        updates.push(key + "=$" + values.length);
      }
      if (Object.prototype.hasOwnProperty.call(req.body || {}, "background_asset_id")) {
        const backgroundAssetId = req.body.background_asset_id ? String(req.body.background_asset_id) : null;
        if (backgroundAssetId) {
          const backgroundAsset = await db.query(
            "SELECT id FROM anitos_tabletop_assets WHERE id=$1 AND campaign_id=$2 AND category='background' LIMIT 1",
            [backgroundAssetId, found.map.campaign_id]
          );
          if (!backgroundAsset.rows[0]) return sendError(res, 400, "Escolha um Background da biblioteca desta campanha.");
        }
        values.push(backgroundAssetId);
        updates.push("background_asset_id=$" + values.length);
      }
      if (!updates.length) return sendError(res, 400, "Nenhuma alteração válida foi enviada.");
      values.push(found.map.id);
      const result = await db.query("UPDATE anitos_tabletop_maps SET " + updates.join(",") + ",updated_at=now() WHERE id=$" + values.length + " RETURNING *", values);
      if (["grid_size","width","height"].some(key=>Object.prototype.hasOwnProperty.call(req.body||{},key))) {
        const updatedMap=result.rows[0],step=Math.max(1,Math.min(Number(updatedMap.grid_size)||64,Number(updatedMap.width),Number(updatedMap.height)));
        const half=step/2,doorWidth=Math.max(8,Math.round(half));
        await db.query(
          "UPDATE anitos_tabletop_map_objects AS o SET width=$2,height=$3,x=ROUND((o.x-$2/2.0)/$4)*$4+$2/2.0,y=ROUND((o.y-$3/2.0)/$5)*$5+$3/2.0,revision=o.revision+1 FROM anitos_tabletop_assets AS a WHERE o.asset_id=a.id AND o.map_id=$1 AND a.category='door'",
          [found.map.id,doorWidth,step,half,step]
        );
      }
      emitMapChange(found.map.id,"map");
      return res.json({map:result.rows[0]});
    } catch (error) {
      console.error("[tabletop] Falha ao atualizar mapa:", error.message);
      return sendError(res, 500, "Não foi possível atualizar o mapa.");
    }
  });

  app.delete("/api/tabletop/maps/:mapId", ...authenticated, async (req, res) => {
    try {
      const found = await mapAccess(String(req.params.mapId || ""), req.user.id);
      if (!found) return sendError(res, 404, "Mapa não encontrado ou sem permissão.");
      if (!ownerOnly(found.access, req.user.id)) return sendError(res, 403, "Somente o Mestre proprietário pode excluir este mapa.");
      await db.query("DELETE FROM anitos_tabletop_maps WHERE id=$1", [found.map.id]);
      emitMapChange(found.map.id,"deleted");
      emitCampaignChange(found.map.campaign_id,"maps");
      return res.json({success:true});
    } catch (error) {
      console.error("[tabletop] Falha ao excluir mapa:", error.message);
      return sendError(res, 500, "Não foi possível excluir o mapa.");
    }
  });

  app.post("/api/campaigns/:campaignId/tabletop/assets", ...authenticated, async (req, res) => {
    const campaignId = String(req.params.campaignId || "");
    if (!validId(campaignId)) return sendError(res, 400, "Campanha inválida.");
    let storagePath = "";
    try {
      const access = await campaignAccess(campaignId, req.user.id);
      if (!access) return sendError(res, 404, "Campanha não encontrada ou sem permissão.");
      if (!ownerOnly(access, req.user.id)) return sendError(res, 403, "Somente o Mestre proprietário pode importar tiles.");
      const mime = String(req.body?.mime_type || "").toLowerCase();
      if (!Object.prototype.hasOwnProperty.call(MIME_EXTENSIONS,mime)) return sendError(res, 400, "Formato não permitido. Use PNG, JPEG ou WebP.");
      const encoded = String(req.body?.base64 || "");
      if (!encoded || encoded.length > Math.ceil(MAX_ASSET_BYTES * 4 / 3) + 8 || !/^[a-zA-Z0-9+/]+={0,2}$/.test(encoded)) return sendError(res, 400, "Arquivo vazio, inválido ou acima de 10 MB.");
      const buffer = Buffer.from(encoded, "base64");
      if (!buffer.length || buffer.length > MAX_ASSET_BYTES) return sendError(res, 400, "O arquivo deve ter até 10 MB.");
      const dimensions = getImageDimensions(buffer,mime);
      if (dimensions.width < 16 || dimensions.height < 16 || dimensions.width > 4096 || dimensions.height > 4096) return sendError(res, 400, "As dimensões devem ficar entre 16×16 e 4096×4096 pixels.");
      const category = String(req.body?.category || "custom");
      const shape = String(req.body?.shape || "square");
      if (!CATEGORIES.has(category) || !SHAPES.has(shape)) return sendError(res, 400, "Categoria ou formato geométrico inválido.");
      const id = crypto.randomUUID();
      const extension = MIME_EXTENSIONS[mime];
      storagePath = campaignId + "/" + id + "." + extension;
      await storageUpload(storagePath,buffer,mime);
      const result = await db.query(
        "INSERT INTO anitos_tabletop_assets(id,campaign_id,name,category,mime_type,file_size,width,height,shape,storage_path,created_by,metadata) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb) RETURNING id,campaign_id,name,category,mime_type,file_size,width,height,shape,created_by,created_at,metadata",
        [id,campaignId,normalizeName(req.body?.name,"Tile importado"),category,mime,buffer.length,dimensions.width,dimensions.height,shape,storagePath,req.user.id,JSON.stringify({originalName:String(req.body?.original_name || "").slice(0,160)})]
      );
      emitCampaignChange(campaignId,"assets");
      return res.status(201).json({asset:Object.assign({},result.rows[0],{file_url:"/api/tabletop/assets/" + id + "/file"})});
    } catch (error) {
      if (storagePath) await storageDelete(storagePath).catch(() => {});
      console.error("[tabletop] Falha ao importar tile:", error.message);
      return sendError(res,error.status || 500,error.status ? error.message : "Não foi possível importar o tile.");
    }
  });

  app.get("/api/tabletop/assets/:assetId/file", ...authenticated, async (req, res) => {
    try {
      const found = await assetAccess(String(req.params.assetId || ""),req.user.id);
      if (!found) return sendError(res,404,"Arquivo não encontrado ou sem permissão.");
      const buffer = await storageDownload(found.asset.storage_path);
      res.setHeader("Content-Type",found.asset.mime_type);
      res.setHeader("Content-Length",String(buffer.length));
      res.setHeader("Cache-Control","private, max-age=3600");
      res.setHeader("X-Content-Type-Options","nosniff");
      return res.send(buffer);
    } catch (error) {
      return sendError(res,error.status || 500,error.status ? error.message : "Não foi possível carregar o tile.");
    }
  });

  app.patch("/api/tabletop/assets/:assetId", ...authenticated, async (req,res) => {
    try{
      const found=await assetAccess(String(req.params.assetId||""),req.user.id);
      if(!found)return sendError(res,404,"Tile não encontrado ou sem permissão.");
      if(!ownerOnly(found.access,req.user.id))return sendError(res,403,"Somente o Mestre proprietário pode alterar tiles.");
      const metadata=req.body?.metadata;
      if(!metadata||typeof metadata!=="object"||Array.isArray(metadata))return sendError(res,400,"Configurações do tile inválidas.");
      const width=boundedNumber(metadata.tile_width,16,4096,null),height=boundedNumber(metadata.tile_height,16,4096,null);
      if(width===null||height===null||!Number.isInteger(width)||!Number.isInteger(height))return sendError(res,400,"O tamanho padrão deve ficar entre 16 e 4096 pixels.");
      const safeMetadata=Object.assign({},found.asset.metadata||{},{tile_width:width,tile_height:height});
      const result=await db.query("UPDATE anitos_tabletop_assets SET metadata=$1::jsonb WHERE id=$2 RETURNING id,campaign_id,name,category,mime_type,file_size,width,height,shape,metadata,created_by,created_at",[JSON.stringify(safeMetadata),found.asset.id]);
      emitCampaignChange(found.asset.campaign_id,"assets");
      return res.json({asset:Object.assign({},result.rows[0],{file_url:"/api/tabletop/assets/"+found.asset.id+"/file"})});
    }catch(error){
      console.error("[tabletop] Falha ao atualizar configurações do tile:",error.message);
      return sendError(res,500,"Não foi possível atualizar o tamanho padrão do tile.");
    }
  });

  app.delete("/api/tabletop/assets/:assetId", ...authenticated, async (req, res) => {
    let client=null,transactionOpen=false;
    let storagePath="",campaignId="";
    const affectedMapIds=new Set();
    try {
      const found=await assetAccess(String(req.params.assetId||""),req.user.id);
      if(!found)return sendError(res,404,"Tile não encontrado ou sem permissão.");
      if(!ownerOnly(found.access,req.user.id))return sendError(res,403,"Somente o Mestre proprietário pode excluir tiles.");
      storagePath=found.asset.storage_path;
      campaignId=found.asset.campaign_id;
      client=await db.connect();
      await client.query("BEGIN");transactionOpen=true;
      const locked=await client.query("SELECT id,campaign_id,storage_path FROM anitos_tabletop_assets WHERE id=$1 AND campaign_id=$2 FOR UPDATE",[found.asset.id,campaignId]);
      if(!locked.rows[0]){
        await client.query("ROLLBACK");transactionOpen=false;
        return sendError(res,404,"Tile não encontrado.");
      }
      const spriteUsage=await client.query("SELECT 1 FROM anitos_tabletop_sprites WHERE asset_id=$1 LIMIT 1",[found.asset.id]);
      if(spriteUsage.rows.length){
        await client.query("ROLLBACK");transactionOpen=false;
        return sendError(res,409,"Esta imagem está cadastrada como sprite. Remova o sprite dos personagens antes de excluir o arquivo.");
      }
      const usage=await client.query("SELECT DISTINCT map_id FROM anitos_tabletop_map_objects WHERE asset_id=$1",[found.asset.id]);
      if(usage.rows.length&&!req.body?.remove_placements){
        await client.query("ROLLBACK");transactionOpen=false;
        return sendError(res,409,"Este tile possui objetos posicionados. Confirme a remoção dos usos no mapa para continuar.");
      }
      let removedPlacements=0;
      if(req.body?.remove_placements){
        const removed=await client.query("DELETE FROM anitos_tabletop_map_objects WHERE asset_id=$1 RETURNING map_id",[found.asset.id]);
        removedPlacements=removed.rows.length;
        for(const row of removed.rows)affectedMapIds.add(row.map_id);
      }
      const deleted=await client.query("DELETE FROM anitos_tabletop_assets WHERE id=$1 AND campaign_id=$2 RETURNING id",[found.asset.id,campaignId]);
      if(!deleted.rows[0]){
        await client.query("ROLLBACK");transactionOpen=false;
        return sendError(res,404,"Tile não encontrado.");
      }
      await client.query("COMMIT");transactionOpen=false;
      for(const mapId of affectedMapIds)emitMapChange(mapId,"objects");
      let storageCleanupPending=false;
      try{await storageDelete(storagePath);}
      catch(error){
        storageCleanupPending=true;
        console.error("[tabletop] Arquivo removido do banco, mas a limpeza do Storage ficou pendente:",error.message);
      }
      emitCampaignChange(campaignId,"assets");
      return res.json({success:true,removed_placements:removedPlacements,storage_cleanup_pending:storageCleanupPending});
    } catch(error) {
      if(transactionOpen&&client)await client.query("ROLLBACK").catch(()=>{});
      if(error.code==="23503")return sendError(res,409,"Este recurso recebeu uma nova referência durante a exclusão. Atualize a biblioteca e tente novamente.");
      console.error("[tabletop] Falha ao excluir tile:",error.message);
      return sendError(res,error.status||500,error.status?error.message:"Não foi possível excluir o tile.");
    } finally {
      if(client)client.release();
    }
  });

  app.post("/api/tabletop/maps/:mapId/objects", ...authenticated, async (req, res) => {
    try {
      const found = await mapAccess(String(req.params.mapId || ""),req.user.id);
      if (!found) return sendError(res,404,"Mapa não encontrado ou sem permissão.");
      if (!ownerOnly(found.access,req.user.id)) return sendError(res,403,"Somente o Mestre proprietário pode editar este mapa.");
      const assetId = req.body?.asset_id ? String(req.body.asset_id) : null;
      const layerId = String(req.body?.layer_id || "");
      const metadata = req.body?.metadata && typeof req.body.metadata==="object" && !Array.isArray(req.body.metadata) ? req.body.metadata : {};
      const isText = metadata.type==="text",isLight=metadata.type==="light";
      const validLight=Number.isFinite(Number(metadata.radius))&&Number(metadata.radius)>=16&&Number(metadata.radius)<=8192&&Number.isFinite(Number(metadata.intensity))&&Number(metadata.intensity)>=.05&&Number(metadata.intensity)<=1&&/^#[0-9a-f]{6}$/i.test(String(metadata.color||""));
      const asset = assetId ? await db.query("SELECT id,category FROM anitos_tabletop_assets WHERE id=$1 AND campaign_id=$2",[assetId,found.map.campaign_id]) : {rows:[]};
      const layer = await db.query("SELECT id,category,locked FROM anitos_tabletop_layers WHERE id=$1 AND map_id=$2",[layerId,found.map.id]);
      if ((!asset.rows[0]&&!isText&&!isLight) || !layer.rows[0]) return sendError(res,400,"Tile, texto, luz ou camada inválida para este mapa.");
      if(layer.rows[0].locked)return sendError(res,409,"Esta camada está bloqueada e não aceita novos objetos.");
      if(isLight&&(!validLight||layer.rows[0].category!=="ground"))return sendError(res,400,"Fonte de luz inválida: use uma camada Ground, alcance de 16–8192 px, intensidade de 0,05–1 e cor hexadecimal.");
      if(isLight){
        const count=await db.query("SELECT COUNT(*)::int AS count FROM anitos_tabletop_map_objects WHERE map_id=$1 AND metadata->>'type'='light'",[found.map.id]);
        if(Number(count.rows[0]?.count||0)>=16)return sendError(res,409,"Este mapa já possui o limite de 16 fontes de luz.");
      }
      if (asset.rows[0]?.category === "background") return sendError(res,400,"Backgrounds são configurações do mapa, não tiles posicionáveis.");
      if (asset.rows[0] && layer.rows[0].category !== asset.rows[0].category) return sendError(res,400,"A camada precisa corresponder à categoria do tile.");
      if(isText&&(typeof metadata.text!=="string"||!metadata.text.trim()||metadata.text.length>4000))return sendError(res,400,"O texto deve conter entre 1 e 4000 caracteres.");
      const minWidth = asset.rows[0]?.category === "door" ? 8 : 16;
      const width = boundedNumber(req.body?.width,minWidth,4096,null);
      const height = boundedNumber(req.body?.height,16,4096,null);
      const x = Number(req.body?.x), y = Number(req.body?.y);
      const rotation = boundedNumber(req.body?.rotation,0,359,0);
      if (width === null || height === null || !Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x)>100000 || Math.abs(y)>100000) return sendError(res,400,"Posição ou dimensão do tile inválida.");
      let objectX=x,objectY=y,objectWidth=width,objectHeight=height;
      if (asset.rows[0]?.category === "door") {
        const step=Math.max(1,Math.min(Number(found.map.grid_size)||64,Number(found.map.width),Number(found.map.height))),half=step/2;
        objectWidth=Math.max(8,Math.round(half));objectHeight=step;
        objectX=Math.round((x-objectWidth/2)/half)*half+objectWidth/2;
        objectY=Math.round((y-objectHeight/2)/step)*step+objectHeight/2;
      }
      const result = await db.query(
        "WITH replaced AS (DELETE FROM anitos_tabletop_map_objects WHERE map_id=$2 AND asset_id IS NOT NULL AND x-(abs(cos(radians(rotation))*width)+abs(sin(radians(rotation))*height))/2.0 < $4+(abs(cos(radians($9))*$6)+abs(sin(radians($9))*$7))/2.0 AND x+(abs(cos(radians(rotation))*width)+abs(sin(radians(rotation))*height))/2.0 > $4-(abs(cos(radians($9))*$6)+abs(sin(radians($9))*$7))/2.0 AND y-(abs(sin(radians(rotation))*width)+abs(cos(radians(rotation))*height))/2.0 < $5+(abs(sin(radians($9))*$6)+abs(cos(radians($9))*$7))/2.0 AND y+(abs(sin(radians(rotation))*width)+abs(cos(radians(rotation))*height))/2.0 > $5-(abs(sin(radians($9))*$6)+abs(cos(radians($9))*$7))/2.0 RETURNING id) INSERT INTO anitos_tabletop_map_objects(id,map_id,layer_id,asset_id,x,y,width,height,rotation,z_index,created_by,metadata) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,0,$10,$11::jsonb) RETURNING *",
        [req.body?.id && /^[0-9a-f-]{36}$/i.test(String(req.body.id)) ? String(req.body.id) : crypto.randomUUID(),found.map.id,layerId,assetId,objectX,objectY,objectWidth,objectHeight,rotation,req.user.id,JSON.stringify(metadata)]
      );
      emitMapChange(found.map.id,"objects");
      return res.status(201).json({object:result.rows[0]});
    } catch (error) {
      console.error("[tabletop] Falha ao posicionar tile:",error.message);
      return sendError(res,500,"Não foi possível posicionar o tile.");
    }
  });

  app.post("/api/tabletop/maps/:mapId/objects/batch", ...authenticated, async (req,res) => {
    try {
      const found=await mapAccess(String(req.params.mapId||""),req.user.id);
      if(!found)return sendError(res,404,"Mapa não encontrado ou sem permissão.");
      if(!ownerOnly(found.access,req.user.id))return sendError(res,403,"Somente o Mestre proprietário pode editar este mapa.");
      const assetId=String(req.body?.asset_id||"");
      const layerId=String(req.body?.layer_id||"");
      const placements=req.body?.placements;
      if(!Array.isArray(placements)||placements.length<1||placements.length>250)return sendError(res,400,"O pincel precisa enviar entre 1 e 250 posições por operação.");
      const [asset,layer]=await Promise.all([
        db.query("SELECT id,category FROM anitos_tabletop_assets WHERE id=$1 AND campaign_id=$2",[assetId,found.map.campaign_id]),
        db.query("SELECT id,category,locked FROM anitos_tabletop_layers WHERE id=$1 AND map_id=$2",[layerId,found.map.id])
      ]);
      if(!asset.rows[0]||!layer.rows[0])return sendError(res,400,"Tile ou camada inválida para este mapa.");
      if(layer.rows[0].locked)return sendError(res,409,"Esta camada está bloqueada e não aceita novos objetos.");
      if(asset.rows[0].category==="background")return sendError(res,400,"Backgrounds são configurações do mapa, não tiles posicionáveis.");
      if(layer.rows[0].category!==asset.rows[0].category)return sendError(res,400,"A camada precisa corresponder à categoria do tile.");
      const rows=[];
      for(const placement of placements){
        const minWidth=asset.rows[0].category==="door"?8:16;
        let width=boundedNumber(placement?.width,minWidth,4096,null);
        let height=boundedNumber(placement?.height,16,4096,null);
        let x=Number(placement?.x),y=Number(placement?.y);
        const rotation=boundedNumber(placement?.rotation,0,359,0);
        if(width===null||height===null||!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>100000||Math.abs(y)>100000)return sendError(res,400,"Uma das posições ou dimensões do pincel é inválida.");
        if(asset.rows[0].category==="door"){
          const step=Math.max(1,Math.min(Number(found.map.grid_size)||64,Number(found.map.width),Number(found.map.height))),half=step/2;
          width=Math.max(8,Math.round(half));height=step;
          x=Math.round((x-width/2)/half)*half+width/2;
          y=Math.round((y-height/2)/step)*step+height/2;
        }
        if(rows.some(row=>Math.abs(row[4]-x)*2<row[6]+width&&Math.abs(row[5]-y)*2<row[7]+height))return sendError(res,400,"O pincel não pode posicionar tiles sobrepostos.");
        rows.push([crypto.randomUUID(),found.map.id,layerId,assetId,x,y,width,height,rotation,0,req.user.id]);
      }
      const values=[];
      const tuples=rows.map(row=>{
        const placeholders=row.map(value=>{values.push(value);return "$"+values.length;});
        return "("+placeholders.join(",")+")";
      });
      const inserted=await db.query(
        "WITH incoming(id,map_id,layer_id,asset_id,x,y,width,height,rotation,z_index,created_by) AS (VALUES "+tuples.join(",")+"), replaced AS (DELETE FROM anitos_tabletop_map_objects AS old USING incoming AS next WHERE old.map_id=next.map_id AND old.asset_id IS NOT NULL AND old.x-(abs(cos(radians(old.rotation))*old.width)+abs(sin(radians(old.rotation))*old.height))/2.0 < next.x+(abs(cos(radians(next.rotation))*next.width)+abs(sin(radians(next.rotation))*next.height))/2.0 AND old.x+(abs(cos(radians(old.rotation))*old.width)+abs(sin(radians(old.rotation))*old.height))/2.0 > next.x-(abs(cos(radians(next.rotation))*next.width)+abs(sin(radians(next.rotation))*next.height))/2.0 AND old.y-(abs(sin(radians(old.rotation))*old.width)+abs(cos(radians(old.rotation))*old.height))/2.0 < next.y+(abs(sin(radians(next.rotation))*next.width)+abs(cos(radians(next.rotation))*next.height))/2.0 AND old.y+(abs(sin(radians(old.rotation))*old.width)+abs(cos(radians(old.rotation))*old.height))/2.0 > next.y-(abs(sin(radians(next.rotation))*next.width)+abs(cos(radians(next.rotation))*next.height))/2.0 RETURNING old.id) INSERT INTO anitos_tabletop_map_objects(id,map_id,layer_id,asset_id,x,y,width,height,rotation,z_index,created_by) SELECT id,map_id,layer_id,asset_id,x,y,width,height,rotation,z_index,created_by FROM incoming RETURNING *",
        values
      );
      emitMapChange(found.map.id,"objects");
      return res.status(201).json({objects:inserted.rows});
    }catch(error){
      console.error("[tabletop] Falha ao pintar tiles:",error.message);
      return sendError(res,500,"Não foi possível aplicar o pincel.");
    }
  });

  app.delete("/api/tabletop/maps/:mapId/objects/batch", ...authenticated, async (req,res) => {
    try {
      const found=await mapAccess(String(req.params.mapId||""),req.user.id);
      if(!found)return sendError(res,404,"Mapa não encontrado ou sem permissão.");
      if(!ownerOnly(found.access,req.user.id))return sendError(res,403,"Somente o Mestre proprietário pode editar este mapa.");
      const ids=req.body?.object_ids;
      if(!Array.isArray(ids)||ids.length<1||ids.length>250||ids.some(id=>typeof id!=="string"||!/^[0-9a-f-]{36}$/i.test(id)))return sendError(res,400,"A lista de tiles para desfazer é inválida.");
      const removed=await db.query("DELETE FROM anitos_tabletop_map_objects WHERE map_id=$1 AND id=ANY($2::text[]) RETURNING id",[found.map.id,ids]);
      emitMapChange(found.map.id,"objects");
      return res.json({success:true,deleted:removed.rows.length});
    }catch(error){
      console.error("[tabletop] Falha ao desfazer lote de tiles:",error.message);
      return sendError(res,500,"Não foi possível desfazer o lote de tiles.");
    }
  });

  app.patch("/api/tabletop/maps/:mapId/objects/movement", ...authenticated, async (req,res) => {
    try{
      const mapId=String(req.params.mapId||"");
      const operationId=String(req.body?.operation_id||"");
      const moves=req.body?.moves;
      if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(operationId))return sendError(res,400,"A movimentação precisa de um identificador único válido.");
      if(!Array.isArray(moves)||moves.length<1||moves.length>100)return sendError(res,400,"A movimentação precisa conter entre 1 e 100 objetos.");
      const ids=moves.map(move=>move?.id);
      if(ids.some(id=>!validId(id))||new Set(ids).size!==ids.length)return sendError(res,400,"A lista de objetos contém identificadores inválidos ou repetidos.");
      const normalizedMoves=[];
      for(const move of moves){
        if(!Number.isSafeInteger(Number(move.expected_revision))||Number(move.expected_revision)<1)return sendError(res,400,"Cada objeto precisa informar sua revisão esperada.");
        if(!Number.isFinite(Number(move.x))||!Number.isFinite(Number(move.y))||Math.abs(Number(move.x))>100000||Math.abs(Number(move.y))>100000)return sendError(res,400,"Uma das posições informadas é inválida.");
        normalizedMoves.push({id:move.id,expected_revision:Number(move.expected_revision),x:Math.round(Number(move.x)),y:Math.round(Number(move.y))});
      }
      const requestHash=crypto.createHash("sha256").update(JSON.stringify(normalizedMoves.slice().sort((a,b)=>a.id.localeCompare(b.id)))).digest("hex");
      const found=await mapAccess(mapId,req.user.id);
      if(!found)return sendError(res,404,"Mapa não encontrado ou sem permissão.");
      if(!ownerOnly(found.access,req.user.id))return sendError(res,403,"Somente o Mestre proprietário pode mover objetos neste mapa.");
      let client=null,transactionOpen=false;
      try{
        client=await db.connect();
        await client.query("BEGIN");transactionOpen=true;
        await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",[req.user.id+":"+operationId]);
        const previous=await client.query(
          "SELECT map_id,operation_type,request_hash,result FROM anitos_tabletop_map_operations WHERE actor_id=$1 AND operation_id=$2 FOR UPDATE",
          [req.user.id,operationId]
        );
        if(previous.rows[0]){
          const record=previous.rows[0];
          if(record.map_id!==mapId||record.operation_type!=="object-movement"||record.request_hash!==requestHash){
            await client.query("ROLLBACK");transactionOpen=false;
            return sendError(res,409,"Este identificador de operação já foi utilizado com outros dados.");
          }
          await client.query("COMMIT");transactionOpen=false;
          return res.json(Object.assign({},record.result,{replayed:true}));
        }
        const locked=await client.query(
          "SELECT o.id,o.map_id,o.layer_id,o.x,o.y,o.revision,l.locked,o.width,o.height,o.rotation,o.metadata FROM anitos_tabletop_map_objects o JOIN anitos_tabletop_layers l ON l.id=o.layer_id AND l.map_id=o.map_id WHERE o.map_id=$1 AND o.id=ANY($2::text[]) ORDER BY o.id FOR UPDATE OF o,l",
          [mapId,ids]
        );
        if(locked.rows.length!==normalizedMoves.length){
          await client.query("ROLLBACK");transactionOpen=false;
          return sendError(res,404,"Um ou mais objetos não pertencem a este mapa ou não estão mais disponíveis.");
        }
        const moveById=new Map(normalizedMoves.map(move=>[move.id,move]));
        const conflict=locked.rows.some(object=>object.locked||Number(object.revision)!==moveById.get(object.id).expected_revision);
        if(conflict){
          await client.query("ROLLBACK");transactionOpen=false;
          return res.status(409).json({error:"Um ou mais objetos foram alterados ou estão em uma camada bloqueada. O estado atual foi preservado.",current_objects:locked.rows});
        }
        const mapWidth=Number(found.map.width),mapHeight=Number(found.map.height);
        if(Number.isFinite(mapWidth)&&Number.isFinite(mapHeight)&&mapWidth>0&&mapHeight>0){
          const outside=locked.rows.some(object=>{
            if(object.metadata?.type==="light"||!Number.isFinite(Number(object.width))||!Number.isFinite(Number(object.height)))return false;
            const move=moveById.get(object.id),bounds=rotatedBounds(Object.assign({},object,{x:move.x,y:move.y}));
            return bounds.left<-.5||bounds.top<-.5||bounds.right>mapWidth+.5||bounds.bottom>mapHeight+.5;
          });
          if(outside){
            await client.query("ROLLBACK");transactionOpen=false;
            return sendError(res,400,"O tile precisa permanecer dentro dos limites do mapa.");
          }
        }
        const updated=[];
        for(const move of normalizedMoves){
          const saved=await client.query(
            "UPDATE anitos_tabletop_map_objects SET x=$1,y=$2,revision=revision+1,updated_at=now() WHERE id=$3 AND map_id=$4 AND revision=$5 RETURNING *",
            [move.x,move.y,move.id,mapId,move.expected_revision]
          );
          if(!saved.rows[0])throw new Error("A revisão do objeto mudou durante a movimentação.");
          updated.push(saved.rows[0]);
        }
        const result={objects:updated};
        await client.query(
          "INSERT INTO anitos_tabletop_map_operations(actor_id,operation_id,map_id,operation_type,request_hash,result) VALUES($1,$2,$3,$4,$5,$6::jsonb)",
          [req.user.id,operationId,mapId,"object-movement",requestHash,JSON.stringify(result)]
        );
        await client.query("COMMIT");transactionOpen=false;
        emitMapChange(mapId,"objects");
        return res.json(result);
      }catch(error){
        if(transactionOpen&&client)await client.query("ROLLBACK").catch(()=>{});
        console.error("[tabletop] Falha na movimentação idempotente de objetos:",error.message);
        return sendError(res,500,"Não foi possível concluir a movimentação dos objetos.");
      }finally{
        if(client)client.release();
      }
    }catch(error){
      console.error("[tabletop] Falha ao preparar movimentação de objetos:",error.message);
      return sendError(res,500,"Não foi possível preparar a movimentação dos objetos.");
    }
  });

  app.patch("/api/tabletop/objects/:objectId", ...authenticated, async (req, res) => {
    try {
      const objectQuery = "SELECT o.*,m.campaign_id,m.grid_size,m.width AS map_width,m.height AS map_height,c.owner_id,a.category AS asset_category,a.name AS asset_name,a.shape AS asset_shape FROM anitos_tabletop_map_objects o JOIN anitos_tabletop_maps m ON m.id=o.map_id JOIN anitos_campaigns c ON c.id=m.campaign_id LEFT JOIN anitos_tabletop_assets a ON a.id=o.asset_id WHERE o.id=$1 LIMIT 1";
      const result = await db.query(objectQuery,[String(req.params.objectId || "")]);
      const object = result.rows[0];
      if (!object) return sendError(res,404,"Objeto não encontrado.");
      const access = await campaignAccess(object.campaign_id,req.user.id);
      if (!access) return sendError(res,404,"Objeto não encontrado ou sem permissão.");
      if (!ownerOnly(access,req.user.id)) return sendError(res,403,"Somente o Mestre proprietário pode editar este mapa.");
      const expectedRevision=Number(req.body?.expected_revision);
      if(!Number.isSafeInteger(expectedRevision)||expectedRevision<1)return sendError(res,400,"A revisão esperada do objeto é obrigatória.");
      if(Object.prototype.hasOwnProperty.call(req.body||{},"layer_id")){
        const targetLayerId=String(req.body.layer_id||"");
        if(!validId(targetLayerId))return sendError(res,400,"A camada de destino é inválida.");
        let client=null,transactionOpen=false;
        try{
          client=await db.connect();
          await client.query("BEGIN");transactionOpen=true;
          const layerResult=await client.query(
            "SELECT id,category,locked FROM anitos_tabletop_layers WHERE map_id=$1 AND id=ANY($2::text[]) ORDER BY id FOR UPDATE",
            [object.map_id,[object.layer_id,targetLayerId]]
          );
          const sourceLayer=layerResult.rows.find(layer=>layer.id===object.layer_id);
          const targetLayer=layerResult.rows.find(layer=>layer.id===targetLayerId);
          if(!sourceLayer||!targetLayer){
            await client.query("ROLLBACK");transactionOpen=false;
            return sendError(res,400,"A camada de origem ou destino não pertence a este mapa.");
          }
          if(sourceLayer.locked){
            await client.query("ROLLBACK");transactionOpen=false;
            return sendError(res,409,"A camada atual está bloqueada. Desbloqueie-a antes de mover o objeto.");
          }
          if(targetLayer.locked){
            await client.query("ROLLBACK");transactionOpen=false;
            return sendError(res,409,"A camada de destino está bloqueada.");
          }
          if(object.asset_category&&targetLayer.category!==object.asset_category){
            await client.query("ROLLBACK");transactionOpen=false;
            return sendError(res,400,"A camada de destino precisa corresponder à categoria do tile.");
          }
          if(object.metadata?.type==="light"&&targetLayer.category!=="ground"){
            await client.query("ROLLBACK");transactionOpen=false;
            return sendError(res,400,"Fontes de luz só podem ficar em camadas Ground.");
          }
          if(targetLayerId===object.layer_id){
            await client.query("COMMIT");transactionOpen=false;
            return res.json({object});
          }
          const saved=await client.query(
            "UPDATE anitos_tabletop_map_objects SET layer_id=$1,revision=revision+1,updated_at=now() WHERE id=$2 AND revision=$3 RETURNING *",
            [targetLayerId,object.id,expectedRevision]
          );
          if(!saved.rows[0]){
            const currentResult=await client.query(objectQuery,[object.id]);
            const current=currentResult.rows[0];
            await client.query("ROLLBACK");transactionOpen=false;
            if(!current)return sendError(res,404,"Este objeto foi removido por outro participante.");
            return res.status(409).json({error:"Este objeto foi alterado por outro participante. A camada atual foi recarregada; tente novamente.",current_object:Object.assign({},current,{file_url:current.asset_id?"/api/tabletop/assets/"+current.asset_id+"/file":null})});
          }
          await client.query("COMMIT");transactionOpen=false;
          emitMapChange(object.map_id,"objects");
          return res.json({object:saved.rows[0]});
        }catch(error){
          if(transactionOpen&&client)await client.query("ROLLBACK").catch(()=>{});
          throw error;
        }finally{
          if(client)client.release();
        }
      }
      const fields = {
        x: value => Number.isFinite(Number(value)) && Math.abs(Number(value))<=100000 ? Number(value) : null,
        y: value => Number.isFinite(Number(value)) && Math.abs(Number(value))<=100000 ? Number(value) : null,
        width: value => boundedNumber(value,object.asset_category==="door"?8:16,4096,null),
        height: value => boundedNumber(value,16,4096,null),
        rotation: value => boundedNumber(value,0,359,null),
        z_index: value => boundedNumber(value,-10000,10000,null)
      };
      const updates = [], values = [];
      if(Object.prototype.hasOwnProperty.call(req.body||{},"metadata")){
        const metadata=req.body.metadata;
        const validLight=metadata&&metadata.type==="light"&&Number.isFinite(Number(metadata.radius))&&Number(metadata.radius)>=16&&Number(metadata.radius)<=8192&&Number.isFinite(Number(metadata.intensity))&&Number(metadata.intensity)>=.05&&Number(metadata.intensity)<=1&&/^#[0-9a-f]{6}$/i.test(String(metadata.color||""));
        if(!metadata||typeof metadata!=="object"||Array.isArray(metadata)||(metadata.type==="text"&&(typeof metadata.text!=="string"||metadata.text.length>4000))||(metadata.type==="light"&&!validLight))return sendError(res,400,"Metadados inválidos.");
        values.push(JSON.stringify(metadata));updates.push("metadata=$"+values.length+"::jsonb");
      }
      for (const key of Object.keys(fields)) {
        if (!Object.prototype.hasOwnProperty.call(req.body || {},key)) continue;
        // Door geometry is normalized below as one coherent rotation-aware update.
        if(object.asset_category==="door"&&["x","y","width","height"].includes(key))continue;
        const value = fields[key](req.body[key]);
        if (value === null) return sendError(res,400,"Valor inválido para " + key + ".");
        values.push(value); updates.push(key + "=$" + values.length);
      }
      if (object.asset_category === "door") {
        const step=Math.max(1,Math.min(Number(object.grid_size)||64,Number(object.map_width),Number(object.map_height)));
        const half=step/2,doorWidth=Math.max(8,Math.round(half));
        const rotation=Object.prototype.hasOwnProperty.call(req.body||{},"rotation")?Number(req.body.rotation):Number(object.rotation)||0;
        const quarterTurn=Math.abs(rotation%180)===90;
        const boundsWidth=quarterTurn?step:doorWidth,boundsHeight=quarterTurn?doorWidth:step;
        const snapX=quarterTurn?step:half,snapY=quarterTurn?half:step;
        values.push(doorWidth);updates.push("width=$"+values.length);
        values.push(step);updates.push("height=$"+values.length);
        if (Object.prototype.hasOwnProperty.call(req.body||{},"x")) {
          const x=Number(req.body.x),snapped=Math.round((x-boundsWidth/2)/snapX)*snapX+boundsWidth/2;
          values.push(snapped);updates.push("x=$"+values.length);
        }
        if (Object.prototype.hasOwnProperty.call(req.body||{},"y")) {
          const y=Number(req.body.y),snapped=Math.round((y-boundsHeight/2)/snapY)*snapY+boundsHeight/2;
          values.push(snapped);updates.push("y=$"+values.length);
        }
      }
      if (!updates.length) return sendError(res,400,"Nenhuma alteração válida foi enviada.");
      values.push(object.layer_id,object.map_id);
      const layerIdParameter=values.length-1,mapIdParameter=values.length;
      values.push(object.id);
      const idParameter=values.length;
      values.push(expectedRevision);
      const saved = await db.query("UPDATE anitos_tabletop_map_objects SET " + updates.join(",") + ",revision=revision+1,updated_at=now() WHERE id=$" + idParameter + " AND revision=$" + values.length + " AND EXISTS(SELECT 1 FROM anitos_tabletop_layers l WHERE l.id=$" + layerIdParameter + " AND l.map_id=$" + mapIdParameter + " AND l.locked=false) RETURNING *",values);
      if(!saved.rows[0]){
        const currentResult=await db.query(objectQuery,[object.id]);
        const current=currentResult.rows[0];
        if(!current)return sendError(res,404,"Este objeto foi removido por outro participante.");
        return res.status(409).json({error:"Este objeto foi alterado por outro participante. A versão atual foi carregada; revise sua alteração antes de tentar novamente.",current_object:Object.assign({},current,{file_url:current.asset_id?"/api/tabletop/assets/"+current.asset_id+"/file":null})});
      }
      emitMapChange(object.map_id,"objects");
      return res.json({object:saved.rows[0]});
    } catch (error) {
      console.error("[tabletop] Falha ao atualizar objeto:",error.message);
      return sendError(res,500,"Não foi possível atualizar o tile.");
    }
  });

  app.delete("/api/tabletop/objects/:objectId", ...authenticated, async (req, res) => {
    const objectId=String(req.params.objectId||"");
    const operationId=String(req.body?.operation_id||"");
    const expectedRevision=Number(req.body?.expected_revision);
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(operationId))return sendError(res,400,"O identificador único da exclusão é obrigatório.");
    if(!Number.isSafeInteger(expectedRevision)||expectedRevision<1)return sendError(res,400,"A revisão esperada do objeto é obrigatória.");
    let client=null,transaction=false,mapId=null;
    try {
      client=await db.connect();
      await client.query("BEGIN");transaction=true;
      const previous=await client.query("SELECT operation_id,object_id,map_id,expected_revision,result FROM anitos_tabletop_object_operations WHERE actor_id=$1 AND operation_id=$2 FOR UPDATE",[req.user.id,operationId]);
      if(previous.rows[0]){
        const saved=previous.rows[0];
        if(saved.object_id!==objectId||Number(saved.expected_revision)!==expectedRevision){await client.query("ROLLBACK");transaction=false;return sendError(res,409,"Este identificador de operação já foi usado com outros dados.");}
        await client.query("COMMIT");transaction=false;
        return res.json(Object.assign({},saved.result,{replayed:true}));
      }
      const found=await client.query("SELECT o.id,o.map_id,o.revision,m.campaign_id FROM anitos_tabletop_map_objects o JOIN anitos_tabletop_maps m ON m.id=o.map_id WHERE o.id=$1 FOR UPDATE",[objectId]);
      const object=found.rows[0];
      if(!object){
        const replay=await client.query("SELECT object_id,expected_revision,result FROM anitos_tabletop_object_operations WHERE actor_id=$1 AND operation_id=$2",[req.user.id,operationId]);
        if(replay.rows[0]&&replay.rows[0].object_id===objectId&&Number(replay.rows[0].expected_revision)===expectedRevision){
          await client.query("COMMIT");transaction=false;
          return res.json(Object.assign({},replay.rows[0].result,{replayed:true}));
        }
        await client.query("ROLLBACK");transaction=false;
        return sendError(res,404,"Objeto não encontrado.");
      }
      const access=await campaignAccess(object.campaign_id,req.user.id);
      if(!access){await client.query("ROLLBACK");transaction=false;return sendError(res,404,"Objeto não encontrado ou sem permissão.");}
      if(!ownerOnly(access,req.user.id)){await client.query("ROLLBACK");transaction=false;return sendError(res,403,"Somente o Mestre proprietário pode editar este mapa.");}
      if(Number(object.revision)!==expectedRevision){
        const current=await db.query("SELECT o.*,a.name AS asset_name,a.category AS asset_category,a.shape AS asset_shape FROM anitos_tabletop_map_objects o LEFT JOIN anitos_tabletop_assets a ON a.id=o.asset_id WHERE o.id=$1",[objectId]);
        await client.query("ROLLBACK");transaction=false;
        const snapshot=current.rows[0];
        return res.status(409).json({error:"Este objeto foi alterado por outro participante. A exclusão foi cancelada; a versão atual foi carregada.",current_object:snapshot?Object.assign({},snapshot,{file_url:snapshot.asset_id?"/api/tabletop/assets/"+snapshot.asset_id+"/file":null}):null});
      }
      const removed=await client.query("DELETE FROM anitos_tabletop_map_objects WHERE id=$1 AND revision=$2 RETURNING id",[objectId,expectedRevision]);
      if(!removed.rows[0]){
        const current=await db.query("SELECT o.*,a.name AS asset_name,a.category AS asset_category,a.shape AS asset_shape FROM anitos_tabletop_map_objects o LEFT JOIN anitos_tabletop_assets a ON a.id=o.asset_id WHERE o.id=$1",[objectId]);
        await client.query("ROLLBACK");transaction=false;
        const snapshot=current.rows[0];
        return res.status(409).json({error:"O objeto mudou durante a exclusão. A versão atual foi carregada.",current_object:snapshot?Object.assign({},snapshot,{file_url:snapshot.asset_id?"/api/tabletop/assets/"+snapshot.asset_id+"/file":null}):null});
      }
      mapId=object.map_id;
      const result={success:true,deleted:true,object_id:objectId,revision:expectedRevision};
      await client.query("INSERT INTO anitos_tabletop_object_operations(actor_id,operation_id,map_id,object_id,expected_revision,result) VALUES($1,$2,$3,$4,$5,$6::jsonb)",[req.user.id,operationId,mapId,objectId,expectedRevision,JSON.stringify(result)]);
      await client.query("COMMIT");transaction=false;
      emitMapChange(mapId,"objects");
      return res.json(result);
    } catch (error) {
      if(transaction&&client)await client.query("ROLLBACK").catch(()=>{});
      console.error("[tabletop] Falha ao remover tile:",error.message);
      return sendError(res,500,"Não foi possível remover o tile do mapa.");
    } finally {
      if(client)client.release();
    }
  });

  const tabletopRoom = mapId => "tabletop:map:" + mapId + ":all";
  const tabletopUserRoom = (mapId,userId) => "tabletop:map:" + mapId + ":user:" + userId;
  const emitToken = (event, token, ownerId) => {
    const io = app.get("io");
    if (!io || !token) return;
    const payload = Object.assign({},token,{file_url:"/api/tabletop/assets/"+token.asset_id+"/file"});
    if (token.visibility_mode === "everyone") io.to(tabletopRoom(token.map_id)).emit(event,payload);
    const recipients = new Set([ownerId]);
    if (token.visibility_mode === "controller" && token.assigned_player_id) recipients.add(token.assigned_player_id);
    if (token.visibility_mode === "selected" && Array.isArray(token.visible_to_user_ids)) token.visible_to_user_ids.forEach(id=>recipients.add(id));
    for (const userId of recipients) if (userId) io.to(tabletopUserRoom(token.map_id,userId)).emit(event,payload);
  };
  const readToken = async (tokenId,executor=db) => {
    const result = await executor.query(
      "SELECT t.*,s.name AS sprite_name,s.asset_id,a.shape AS sprite_shape,a.width AS asset_width,a.height AS asset_height,ch.name AS sheet_name,ch.assigned_player_id FROM anitos_tabletop_tokens t JOIN anitos_tabletop_sprites s ON s.id=t.sprite_id JOIN anitos_tabletop_assets a ON a.id=s.asset_id LEFT JOIN anitos_characters ch ON ch.id=t.character_id WHERE t.id=$1 LIMIT 1",
      [tokenId]
    );
    return result.rows[0] || null;
  };
  const validateVisibilityUsers = async (campaignId, ids) => {
    if (!Array.isArray(ids) || ids.length > 50 || ids.some(id=>typeof id!=="string" || id.length>100)) return false;
    if (!ids.length) return true;
    const result = await db.query(
      "SELECT u.id FROM anitos_users u WHERE u.id=ANY($1::text[]) AND u.account_status='active' AND (EXISTS(SELECT 1 FROM anitos_campaigns c WHERE c.id=$2 AND c.owner_id=u.id) OR EXISTS(SELECT 1 FROM anitos_campaign_members m WHERE m.campaign_id=$2 AND m.user_id=u.id))",
      [ids,campaignId]
    );
    return result.rows.length === new Set(ids).size;
  };
  const checkTokenPath = async (map, token, targetX, targetY, options={}) => {
    const startX = Number(token.x), startY = Number(token.y);
    const distance = Math.hypot(targetX-startX,targetY-startY);
    const steps = Math.max(1,Math.ceil(distance/Math.max(8,Math.min(Number(token.width),Number(token.height))/3)));
    if (steps > 600) return "Movimento muito longo. Divida o deslocamento em etapas menores.";
    const query=options.query||db;
    const obstaclesResult=await query.query(
      "SELECT o.x,o.y,o.width,o.height,o.rotation,a.category FROM anitos_tabletop_map_objects o JOIN anitos_tabletop_assets a ON a.id=o.asset_id WHERE o.map_id=$1 AND a.category IN ('wall','window')",
      [map.id]
    );
    const obstacles = obstaclesResult.rows;
    for (let index=1;index<=steps;index++) {
      const candidate = {
        x:startX+(targetX-startX)*index/steps,
        y:startY+(targetY-startY)*index/steps,
        width:Number(token.width),height:Number(token.height),rotation:Number(token.rotation||0)
      };
      const bounds=rotatedBounds(candidate);
      if (bounds.left<0 || bounds.top<0 || bounds.right>Number(map.width) || bounds.bottom>Number(map.height)) return "O personagem não pode sair dos limites do mapa.";
      if (!options.ignoreCollisions && obstacles.some(obstacle=>boxesOverlap(candidate,obstacle))) return "Movimento bloqueado por uma parede ou janela.";

    }
    return null;
  };

  app.get("/api/tabletop/maps/:mapId/characters", ...authenticated, async (req,res) => {
    try {
      const found = await mapAccess(String(req.params.mapId||""),req.user.id);
      if (!found) return sendError(res,404,"Mapa não encontrado ou sem permissão.");
      const owner = ownerOnly(found.access,req.user.id);
      const [spritesResult,tokensResult,charactersResult,playersResult,cameraResult] = await Promise.all([
        db.query("SELECT s.*,a.mime_type,a.width AS asset_width,a.height AS asset_height,a.shape,a.file_size,ch.name AS character_sheet_name,ch.assigned_player_id,COALESCE(NULLIF(trim(u.display_name),''),u.username) AS assigned_player_name FROM anitos_tabletop_sprites s JOIN anitos_tabletop_assets a ON a.id=s.asset_id LEFT JOIN anitos_characters ch ON ch.id=s.character_id LEFT JOIN anitos_users u ON u.id=ch.assigned_player_id WHERE s.campaign_id=$1 ORDER BY s.created_at DESC",[found.map.campaign_id]),
        db.query(
          "SELECT t.*,s.name AS sprite_name,s.asset_id,a.shape AS sprite_shape,a.width AS asset_width,a.height AS asset_height,ch.name AS sheet_name,ch.assigned_player_id FROM anitos_tabletop_tokens t JOIN anitos_tabletop_sprites s ON s.id=t.sprite_id JOIN anitos_tabletop_assets a ON a.id=s.asset_id LEFT JOIN anitos_characters ch ON ch.id=t.character_id WHERE t.map_id=$1 AND ($2::boolean OR t.visibility_mode='everyone' OR (t.visibility_mode='controller' AND ch.assigned_player_id=$3) OR (t.visibility_mode='selected' AND t.visible_to_user_ids ? $3)) ORDER BY t.z_index,t.created_at",
          [found.map.id,owner,req.user.id]
        ),
        db.query("SELECT ch.id,ch.name,ch.assigned_player_id,ch.data,ch.source_key,ch.source_chapter_id,COALESCE(NULLIF(trim(u.display_name),''),u.username) AS assigned_player_name FROM anitos_characters ch LEFT JOIN anitos_users u ON u.id=ch.assigned_player_id WHERE ch.campaign_id=$1 AND ($2::boolean OR ch.assigned_player_id=$3) ORDER BY ch.created_at",[found.map.campaign_id,owner,req.user.id]),
        owner ? db.query("SELECT u.id,u.username,COALESCE(NULLIF(trim(u.display_name),''),u.username) AS display_name FROM anitos_users u WHERE u.id=(SELECT owner_id FROM anitos_campaigns WHERE id=$1) OR EXISTS(SELECT 1 FROM anitos_campaign_members m WHERE m.campaign_id=$1 AND m.user_id=u.id) ORDER BY display_name",[found.map.campaign_id]) : Promise.resolve({rows:[]}),
        owner ? db.query("SELECT * FROM anitos_tabletop_cameras WHERE map_id=$1 ORDER BY updated_at DESC",[found.map.id]) : db.query("SELECT * FROM anitos_tabletop_cameras WHERE map_id=$1 AND user_id=$2 LIMIT 1",[found.map.id,req.user.id])
      ]);
      const tokens = tokensResult.rows.map(token=>Object.assign({},token,{
        can_control:owner || token.assigned_player_id===req.user.id,
        file_url:"/api/tabletop/assets/"+token.asset_id+"/file"
      }));
      const cameraPolicies=owner?cameraResult.rows:[];
      const camera=owner?cameraResult.rows.find(item=>item.user_id===req.user.id)||null:cameraResult.rows[0]||null;
      return res.json({
        map:{id:found.map.id,campaign_id:found.map.campaign_id,camera_mode:found.map.camera_mode||"individual",fixed_camera_x:found.map.fixed_camera_x,fixed_camera_y:found.map.fixed_camera_y,fixed_camera_zoom:found.map.fixed_camera_zoom},
        sprites:spritesResult.rows.map(sprite=>Object.assign({},sprite,{file_url:"/api/tabletop/assets/"+sprite.asset_id+"/file"})),
        tokens,characters:charactersResult.rows,players:playersResult.rows,camera,cameraPolicies,isOwner:owner,userId:req.user.id
      });
    } catch(error) {
      console.error("[tabletop] Falha ao carregar personagens:",error.message);
      return sendError(res,500,"Não foi possível carregar os personagens deste mapa.");
    }
  });

  app.post("/api/campaigns/:campaignId/tabletop/sprites", ...authenticated, async (req,res) => {
    try {
      const campaignId=String(req.params.campaignId||"");
      const access=await campaignAccess(campaignId,req.user.id);
      if (!access) return sendError(res,404,"Campanha não encontrada ou sem permissão.");
      if (!ownerOnly(access,req.user.id)) return sendError(res,403,"Somente o Mestre pode cadastrar sprites.");
      const assetId=String(req.body?.asset_id||"");
      const asset=await db.query("SELECT id,campaign_id FROM anitos_tabletop_assets WHERE id=$1 AND campaign_id=$2",[assetId,campaignId]);
      if (!asset.rows[0]) return sendError(res,400,"Imagem inválida para esta campanha.");
      const name=normalizeName(req.body?.name,"Sprite");
      const width=boundedNumber(req.body?.width,16,4096,64),height=boundedNumber(req.body?.height,16,4096,64);
      const created=await db.query("INSERT INTO anitos_tabletop_sprites(id,campaign_id,asset_id,name,default_width,default_height,created_by) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *",
        [crypto.randomUUID(),campaignId,assetId,name,width,height,req.user.id]);
      emitCampaignChange(campaignId,"sprite-created");
      return res.status(201).json({sprite:created.rows[0]});
    } catch(error) {
      if (error.code==="23505") return sendError(res,409,"Esta imagem já está cadastrada como sprite.");
      console.error("[tabletop] Falha ao cadastrar sprite:",error.message);
      return sendError(res,500,"Não foi possível cadastrar o sprite.");
    }
  });

  app.patch("/api/tabletop/sprites/:spriteId", ...authenticated, async (req,res) => {
    try {
      const found=await db.query("SELECT s.id,s.campaign_id,c.owner_id FROM anitos_tabletop_sprites s JOIN anitos_campaigns c ON c.id=s.campaign_id WHERE s.id=$1",[String(req.params.spriteId||"")]);
      const sprite=found.rows[0];
      if(!sprite)return sendError(res,404,"Sprite não encontrado.");
      const access=await campaignAccess(sprite.campaign_id,req.user.id);
      if(!access)return sendError(res,404,"Sprite não encontrado ou sem permissão.");
      if(!ownerOnly(access,req.user.id))return sendError(res,403,"Somente o Mestre pode organizar a biblioteca de personagens.");
      const name=normalizeName(req.body?.name,"Personagem");
      const characterId=String(req.body?.character_id||"")||null;
      if(characterId){
        const character=await db.query("SELECT id FROM anitos_characters WHERE id=$1 AND campaign_id=$2",[characterId,sprite.campaign_id]);
        if(!character.rows[0])return sendError(res,400,"A ficha selecionada não pertence a esta campanha.");
      }
      const saved=await db.query("UPDATE anitos_tabletop_sprites SET name=$1,character_id=$2,is_character=true WHERE id=$3 RETURNING *",[name,characterId,sprite.id]);
      emitCampaignChange(sprite.campaign_id,"sprite-updated");
      return res.json({sprite:saved.rows[0]});
    }catch(error){
      console.error("[tabletop] Falha ao atualizar biblioteca de personagens:",error.message);
      return sendError(res,500,"Não foi possível atualizar a biblioteca de personagens.");
    }
  });

  app.delete("/api/tabletop/sprites/:spriteId", ...authenticated, async (req,res) => {
    let client=null,transactionOpen=false,campaignId="";
    try {
      const result=await db.query("SELECT s.id,s.campaign_id,c.owner_id FROM anitos_tabletop_sprites s JOIN anitos_campaigns c ON c.id=s.campaign_id WHERE s.id=$1",[String(req.params.spriteId||"")]);
      const sprite=result.rows[0];
      if(!sprite)return sendError(res,404,"Sprite não encontrado.");
      const access=await campaignAccess(sprite.campaign_id,req.user.id);
      if(!access)return sendError(res,404,"Sprite não encontrado ou sem permissão.");
      if(!ownerOnly(access,req.user.id))return sendError(res,403,"Somente o Mestre pode excluir sprites.");
      campaignId=sprite.campaign_id;
      client=await db.connect();
      await client.query("BEGIN");transactionOpen=true;
      const locked=await client.query("SELECT id,campaign_id FROM anitos_tabletop_sprites WHERE id=$1 AND campaign_id=$2 FOR UPDATE",[sprite.id,campaignId]);
      if(!locked.rows[0]){
        await client.query("ROLLBACK");transactionOpen=false;
        return sendError(res,404,"Sprite não encontrado.");
      }
      const used=await client.query("SELECT 1 FROM anitos_tabletop_tokens WHERE sprite_id=$1 LIMIT 1",[sprite.id]);
      if(used.rows.length){
        await client.query("ROLLBACK");transactionOpen=false;
        return sendError(res,409,"Este sprite está sendo utilizado por personagens.");
      }
      const deleted=await client.query("DELETE FROM anitos_tabletop_sprites WHERE id=$1 AND campaign_id=$2 RETURNING id",[sprite.id,campaignId]);
      if(!deleted.rows[0]){
        await client.query("ROLLBACK");transactionOpen=false;
        return sendError(res,404,"Sprite não encontrado.");
      }
      await client.query("COMMIT");transactionOpen=false;
      emitCampaignChange(campaignId,"sprite-deleted");
      return res.json({success:true});
    }catch(error){
      if(transactionOpen&&client)await client.query("ROLLBACK").catch(()=>{});
      if(error.code==="23503")return sendError(res,409,"Este sprite recebeu uma nova referência durante a exclusão. Atualize a biblioteca e tente novamente.");
      console.error("[tabletop] Falha ao excluir sprite:",error.message);
      return sendError(res,500,"Não foi possível excluir o sprite.");
    }finally{
      if(client)client.release();
    }
  });

  app.post("/api/tabletop/maps/:mapId/tokens", ...authenticated, async (req,res) => {
    try {
      const found=await mapAccess(String(req.params.mapId||""),req.user.id);
      if(!found)return sendError(res,404,"Mapa não encontrado ou sem permissão.");
      if(!ownerOnly(found.access,req.user.id))return sendError(res,403,"Somente o Mestre pode adicionar personagens ao mapa.");
      const spriteId=String(req.body?.sprite_id||"");
      const spriteResult=await db.query("SELECT s.*,a.shape FROM anitos_tabletop_sprites s JOIN anitos_tabletop_assets a ON a.id=s.asset_id WHERE s.id=$1 AND s.campaign_id=$2",[spriteId,found.map.campaign_id]);
      const sprite=spriteResult.rows[0];
      if(!sprite)return sendError(res,400,"Sprite inválido para esta campanha.");
      const characterId=String(req.body?.character_id||"")||null;
      let character=null;
      if(characterId){
        const result=await db.query("SELECT id,name,assigned_player_id FROM anitos_characters WHERE id=$1 AND campaign_id=$2",[characterId,found.map.campaign_id]);
        character=result.rows[0];
        if(!character)return sendError(res,400,"A ficha selecionada não pertence a esta campanha.");
      }
      const x=Number(req.body?.x),y=Number(req.body?.y);
      const width=boundedNumber(req.body?.width,16,4096,Number(sprite.default_width)||64);
      const height=boundedNumber(req.body?.height,16,4096,Number(sprite.default_height)||64);
      if(!Number.isFinite(x)||!Number.isFinite(y)||x<width/2||y<height/2||x>Number(found.map.width)-width/2||y>Number(found.map.height)-height/2)return sendError(res,400,"A posição inicial precisa ficar dentro do mapa.");
      const displayName=normalizeName(req.body?.display_name,character?.name||sprite.name,100);
      const visibilityMode=String(req.body?.visibility_mode||"everyone");
      if(!["everyone","controller","selected"].includes(visibilityMode))return sendError(res,400,"Modo de visibilidade inválido.");
      const visibleUsers=Array.isArray(req.body?.visible_to_user_ids)?req.body.visible_to_user_ids:[];
      if(!await validateVisibilityUsers(found.map.campaign_id,visibleUsers))return sendError(res,400,"A lista de jogadores visíveis contém contas que não participam da campanha.");
      const candidate={x,y,width,height,collision_enabled:sprite.collision_enabled!==false};
      const placementCollision=await checkTokenPath(found.map,candidate,x,y,{ignoreCollisions:true});
      if(placementCollision)return sendError(res,409,placementCollision);
      // Cada ação de posicionamento recebe uma chave própria. Reenvios da mesma
      // ação reutilizam operation_id; ações intencionais recebem IDs diferentes.
      const operationId=String(req.body?.operation_id||"");
      if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(operationId))return sendError(res,400,"Identificador da operação inválido.");
      const inserted=await db.query(
        "INSERT INTO anitos_tabletop_tokens(id,campaign_id,map_id,sprite_id,character_id,display_name,x,y,width,height,collision_enabled,blocks_movement,visibility_mode,visible_to_user_ids,created_by,creation_operation_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb,$15,$16) ON CONFLICT (creation_operation_id) DO NOTHING RETURNING *",
        [crypto.randomUUID(),found.map.campaign_id,found.map.id,spriteId,characterId,displayName,x,y,width,height,sprite.collision_enabled!==false,req.body?.blocks_movement!==false,visibilityMode,JSON.stringify(visibleUsers),req.user.id,operationId]
      );
      if(!inserted.rows[0]){
        const previous=await db.query("SELECT id FROM anitos_tabletop_tokens WHERE creation_operation_id=$1 AND map_id=$2 AND created_by=$3",[operationId,found.map.id,req.user.id]);
        if(!previous.rows[0])return sendError(res,409,"Este identificador de operação já foi utilizado.");
        const existing=await readToken(previous.rows[0].id);
        return res.status(200).json({token:Object.assign({},existing,{can_control:true,file_url:"/api/tabletop/assets/"+existing.asset_id+"/file"}),duplicate:true});
      }
      const token=await readToken(inserted.rows[0].id);
      emitToken("tabletop:character:created",token,found.access.owner_id);
      return res.status(201).json({token:Object.assign({},token,{can_control:true,file_url:"/api/tabletop/assets/"+token.asset_id+"/file"})});
    } catch(error) {
      if(error.code==="23505")return sendError(res,409,"Esta ficha já possui um personagem neste mapa.");
      console.error("[tabletop] Falha ao adicionar personagem:",error.message);
      return sendError(res,500,"Não foi possível adicionar o personagem ao mapa.");
    }
  });

  app.patch("/api/tabletop/tokens/:tokenId", ...authenticated, async (req,res) => {
    let client=null,transactionOpen=false;
    try {
      const initialToken=await readToken(String(req.params.tokenId||""));
      if(!initialToken)return sendError(res,404,"Personagem não encontrado.");
      const found=await mapAccess(initialToken.map_id,req.user.id);
      if(!found)return sendError(res,404,"Personagem não encontrado ou sem permissão.");

      // Serialize every token mutation in this map. Collision checks and the
      // final UPDATE must use this same transaction/connection.
      client=await db.connect();
      await client.query("BEGIN");
      transactionOpen=true;
      await client.query("SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))",["anitos-tabletop-token-map",initialToken.map_id]);

      const token=await readToken(initialToken.id,client);
      if(!token)return sendError(res,404,"Personagem não encontrado.");
      if(token.map_id!==initialToken.map_id)return sendError(res,409,"O personagem mudou de mapa. Atualize a mesa.");

      const owner=ownerOnly(found.access,req.user.id);
      const controller=token.assigned_player_id===req.user.id&&Boolean(token.character_id);
      if(!owner&&!controller)return sendError(res,403,"Você não controla este personagem.");
      const allowed=owner?["x","y","width","height","rotation","display_name","sprite_id","collision_enabled","blocks_movement","visibility_mode","visible_to_user_ids","z_index","editor_mode","expected_x","expected_y"]:["x","y","expected_x","expected_y"];
      if(Object.keys(req.body||{}).some(key=>!allowed.includes(key)))return sendError(res,403,"Jogadores só podem movimentar seus próprios personagens.");
      const hasExpectedX=Object.prototype.hasOwnProperty.call(req.body||{},"expected_x");
      const hasExpectedY=Object.prototype.hasOwnProperty.call(req.body||{},"expected_y");
      if(hasExpectedX!==hasExpectedY)return sendError(res,400,"A posição de origem está incompleta.");
      const changesPosition=Object.prototype.hasOwnProperty.call(req.body||{},"x")||Object.prototype.hasOwnProperty.call(req.body||{},"y");
      if(changesPosition&&!hasExpectedX)return sendError(res,400,"Envie a posição de origem para validar este movimento.");
      if(hasExpectedX){
        const expectedX=Number(req.body.expected_x),expectedY=Number(req.body.expected_y);
        if(!Number.isFinite(expectedX)||!Number.isFinite(expectedY))return sendError(res,400,"A posição de origem é inválida.");
        if(Math.abs(expectedX-Number(token.x))>0.5||Math.abs(expectedY-Number(token.y))>0.5)return sendError(res,409,"A posição deste personagem foi alterada por outro jogador. A mesa será atualizada.");
      }
      const updates=[],values=[];
      const fields={
        x:value=>Number.isFinite(Number(value))&&Math.abs(Number(value))<=100000?Number(value):null,
        y:value=>Number.isFinite(Number(value))&&Math.abs(Number(value))<=100000?Number(value):null,
        width:value=>boundedNumber(value,16,4096,null),
        height:value=>boundedNumber(value,16,4096,null),
        rotation:value=>boundedNumber(value,0,359,null),
        display_name:value=>normalizeName(value,token.display_name,100),
        sprite_id:value=>String(value||""),
        collision_enabled:value=>typeof value==="boolean"?value:null,
        blocks_movement:value=>typeof value==="boolean"?value:null,
        visibility_mode:value=>["everyone","controller","selected"].includes(value)?value:null,
        visible_to_user_ids:value=>Array.isArray(value)&&value.length<=50?value:null,
        z_index:value=>boundedNumber(value,0,10000,null)
      };
      for(const key of Object.keys(fields)){
        if(!Object.prototype.hasOwnProperty.call(req.body||{},key))continue;
        const value=fields[key](req.body[key]);
        if(value===null||value===undefined||key==="sprite_id"&&!value)return sendError(res,400,"Valor inválido para "+key+".");
        values.push(key==="visible_to_user_ids"?JSON.stringify(value):value);
        updates.push(key+"=$"+values.length+(key==="visible_to_user_ids"?"::jsonb":""));
      }
      if(!updates.length)return sendError(res,400,"Nenhuma alteração válida foi enviada.");
      if(Object.prototype.hasOwnProperty.call(req.body||{},"sprite_id")){
        const sprite=await client.query("SELECT id FROM anitos_tabletop_sprites WHERE id=$1 AND campaign_id=$2",[String(req.body.sprite_id),token.campaign_id]);
        if(!sprite.rows[0])return sendError(res,400,"O sprite precisa pertencer à mesma campanha.");
      }
      if(Object.prototype.hasOwnProperty.call(req.body||{},"visible_to_user_ids")&&!await validateVisibilityUsers(token.campaign_id,req.body.visible_to_user_ids))return sendError(res,400,"A lista de jogadores visíveis contém contas que não participam da campanha.");
      if(Object.prototype.hasOwnProperty.call(req.body||{},"visibility_mode")&&!["everyone","controller","selected"].includes(req.body.visibility_mode))return sendError(res,400,"Modo de visibilidade inválido.");
      const targetX=Object.hasOwn(req.body||{},"x")?Number(req.body.x):Number(token.x);
      const targetY=Object.hasOwn(req.body||{},"y")?Number(req.body.y):Number(token.y);
      if(Object.hasOwn(req.body||{},"x")||Object.hasOwn(req.body||{},"y")||Object.hasOwn(req.body||{},"width")||Object.hasOwn(req.body||{},"height")||Object.hasOwn(req.body||{},"rotation")||Object.hasOwn(req.body||{},"collision_enabled")){
        const nextToken=Object.assign({},token,{width:Object.hasOwn(req.body||{},"width")?Number(req.body.width):Number(token.width),height:Object.hasOwn(req.body||{},"height")?Number(req.body.height):Number(token.height),rotation:Object.hasOwn(req.body||{},"rotation")?Number(req.body.rotation):Number(token.rotation),collision_enabled:Object.hasOwn(req.body||{},"collision_enabled")?req.body.collision_enabled:token.collision_enabled});
        const collision=await checkTokenPath(found.map,nextToken,targetX,targetY,{ignoreCollisions:owner&&req.body?.editor_mode===true,query:client});
        if(collision)return sendError(res,409,collision);
      }
      values.push(token.id);
      const visibilityChanged=Object.hasOwn(req.body||{},"visibility_mode")||Object.hasOwn(req.body||{},"visible_to_user_ids");
      const saved=await client.query("UPDATE anitos_tabletop_tokens SET "+updates.join(",")+",updated_at=now() WHERE id=$"+values.length+" RETURNING *",values);
      if(!saved.rows[0])return sendError(res,404,"Personagem não encontrado.");
      const updated=await readToken(saved.rows[0].id,client);
      await client.query("COMMIT");
      transactionOpen=false;
      const io=app.get("io");
      if(visibilityChanged&&io)io.to(tabletopRoom(updated.map_id)).emit("tabletop:character:visibility-check",{id:updated.id,map_id:updated.map_id});
      emitToken("tabletop:character:updated",updated,found.access.owner_id);
      return res.json({token:Object.assign({},updated,{can_control:owner||controller,file_url:"/api/tabletop/assets/"+updated.asset_id+"/file"})});
    } catch(error) {
      console.error("[tabletop] Falha ao atualizar personagem:",error.message);
      return sendError(res,500,"Não foi possível atualizar o personagem.");
    } finally {
      if(transactionOpen&&client)await client.query("ROLLBACK").catch(()=>{});
      if(client)client.release();
    }
  });
  app.delete("/api/tabletop/tokens/:tokenId", ...authenticated, async (req,res) => {
    try {
      const token=await readToken(String(req.params.tokenId||""));
      if(!token)return sendError(res,404,"Personagem não encontrado.");
      const found=await mapAccess(token.map_id,req.user.id);
      if(!found)return sendError(res,404,"Personagem não encontrado ou sem permissão.");
      if(!ownerOnly(found.access,req.user.id))return sendError(res,403,"Somente o Mestre pode remover personagens do mapa.");
      await db.query("DELETE FROM anitos_tabletop_tokens WHERE id=$1",[token.id]);
      const io=app.get("io");
      if(io&&token.visibility_mode==="everyone")io.to(tabletopRoom(token.map_id)).emit("tabletop:character:removed",{id:token.id,map_id:token.map_id});
      if(io&&token.visibility_mode!=="everyone"){
        const recipients=new Set([found.access.owner_id,token.assigned_player_id,...(token.visible_to_user_ids||[])]);
        for(const userId of recipients)if(userId)io.to(tabletopUserRoom(token.map_id,userId)).emit("tabletop:character:removed",{id:token.id,map_id:token.map_id});
      }
      return res.json({success:true});
    } catch(error) {
      console.error("[tabletop] Falha ao remover personagem:",error.message);
      return sendError(res,500,"Não foi possível remover o personagem.");
    }
  });

  app.patch("/api/tabletop/maps/:mapId/camera", ...authenticated, async (req,res) => {
    try {
      const found=await mapAccess(String(req.params.mapId||""),req.user.id);
      if(!found)return sendError(res,404,"Mapa não encontrado ou sem permissão.");
      const owner=ownerOnly(found.access,req.user.id);
      const mode=String(req.body?.mode||"");
      const targetUserId=String(req.body?.player_id||"");
      if(targetUserId==="all"){
        if(!owner)return sendError(res,403,"Somente o Mestre pode aplicar a câmera a todos os jogadores.");
        if(!["free","follow","fixed"].includes(mode))return sendError(res,400,"Modo de visão inválido.");
        const x=Number(req.body?.x),y=Number(req.body?.y),zoom=boundedNumber(req.body?.zoom,0.08,4,null);
        const targetTokenId=String(req.body?.target_token_id||"")||null;
        if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>Number(found.map.width)||y>Number(found.map.height)||zoom===null)return sendError(res,400,"Coordenadas X/Y devem ficar dentro dos limites do mapa.");
        const members=await db.query(
          "SELECT m.user_id FROM anitos_campaign_members m JOIN anitos_users u ON u.id=m.user_id WHERE m.campaign_id=$1 AND m.user_id<>$2 AND u.account_status='active' AND u.moderation_status='active' ORDER BY m.joined_at,m.user_id",
          [found.map.campaign_id,found.access.owner_id]
        );
        if(!members.rows.length)return sendError(res,400,"Não há jogadores ativos nesta campanha.");
        if(mode==="follow"){
          const token=targetTokenId?await readToken(targetTokenId):null;
          if(!token||token.map_id!==found.map.id||members.rows.some(member=>!tokenVisibleToUser(token,member.user_id,found.access.owner_id)))return sendError(res,400,"O personagem escolhido não está visível para todos os jogadores.");
        }
        const cameras=[],client=await db.connect();
        try{
          await client.query("BEGIN");
          for(const member of members.rows){
            const saved=await client.query(
              "INSERT INTO anitos_tabletop_cameras(id,map_id,user_id,x,y,zoom,target_token_id,camera_mode) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(map_id,user_id) DO UPDATE SET x=EXCLUDED.x,y=EXCLUDED.y,zoom=EXCLUDED.zoom,target_token_id=EXCLUDED.target_token_id,camera_mode=EXCLUDED.camera_mode,updated_at=now() RETURNING *",
              [crypto.randomUUID(),found.map.id,member.user_id,x,y,zoom,mode==="follow"?targetTokenId:null,mode]
            );
            cameras.push(saved.rows[0]);
          }
          await client.query("COMMIT");
        }catch(error){await client.query("ROLLBACK");throw error;}
        finally{client.release();}
        const io=app.get("io");if(io)for(const camera of cameras)io.to(tabletopRoom(found.map.id)).emit("tabletop:camera:policy",{user_id:camera.user_id,camera});
        return res.json({cameras,applied_count:cameras.length});
      }
      if(targetUserId){
        if(!owner)return sendError(res,403,"Somente o Mestre pode definir a visão dos jogadores.");
        if(!["free","follow","fixed"].includes(mode))return sendError(res,400,"Modo de visão inválido.");
        const member=await db.query("SELECT u.id FROM anitos_users u WHERE u.id=$1 AND (u.id=(SELECT owner_id FROM anitos_campaigns WHERE id=$2) OR EXISTS(SELECT 1 FROM anitos_campaign_members m WHERE m.campaign_id=$2 AND m.user_id=u.id))",[targetUserId,found.map.campaign_id]);
        if(!member.rows[0]||targetUserId===found.access.owner_id)return sendError(res,400,"Selecione um jogador da campanha.");
        let x=Number(req.body?.x),y=Number(req.body?.y),zoom=boundedNumber(req.body?.zoom,0.08,4,null);
        let targetTokenId=String(req.body?.target_token_id||"")||null;
        if(mode==="follow"){
          const token=targetTokenId?await readToken(targetTokenId):null;
          if(!token||token.map_id!==found.map.id||!tokenVisibleToUser(token,targetUserId,found.access.owner_id))return sendError(res,400,"O personagem escolhido não está visível para o jogador selecionado.");
          x=Number(token.x);y=Number(token.y);
        }else if(mode==="free")targetTokenId=null;
        if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>Number(found.map.width)||y>Number(found.map.height)||zoom===null)return sendError(res,400,"Posição X/Y deve ficar dentro dos limites do mapa.");
        const saved=await db.query(
          "INSERT INTO anitos_tabletop_cameras(id,map_id,user_id,x,y,zoom,target_token_id,camera_mode) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(map_id,user_id) DO UPDATE SET x=EXCLUDED.x,y=EXCLUDED.y,zoom=EXCLUDED.zoom,target_token_id=EXCLUDED.target_token_id,camera_mode=EXCLUDED.camera_mode,updated_at=now() RETURNING *",
          [crypto.randomUUID(),found.map.id,targetUserId,x,y,zoom,targetTokenId,mode]
        );
        const io=app.get("io");if(io)io.to(tabletopRoom(found.map.id)).emit("tabletop:camera:policy",{user_id:targetUserId,camera:saved.rows[0]});
        return res.json({camera:saved.rows[0]});
      }
      const current=await db.query("SELECT camera_mode FROM anitos_tabletop_cameras WHERE map_id=$1 AND user_id=$2 LIMIT 1",[found.map.id,req.user.id]);
      if(!owner&&current.rows[0]?.camera_mode&&current.rows[0].camera_mode!=="free")return sendError(res,403,"O Mestre controla a câmera deste jogador.");
      const x=Number(req.body?.x),y=Number(req.body?.y),zoom=boundedNumber(req.body?.zoom,0.08,4,null);
      if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>100000||Math.abs(y)>100000||zoom===null)return sendError(res,400,"Posição ou zoom da câmera inválido.");
      const saved=await db.query(
        "INSERT INTO anitos_tabletop_cameras(id,map_id,user_id,x,y,zoom,target_token_id,camera_mode) VALUES($1,$2,$3,$4,$5,$6,NULL,'free') ON CONFLICT(map_id,user_id) DO UPDATE SET x=EXCLUDED.x,y=EXCLUDED.y,zoom=EXCLUDED.zoom,target_token_id=NULL,camera_mode='free',updated_at=now() RETURNING *",
        [crypto.randomUUID(),found.map.id,req.user.id,x,y,zoom]
      );
      return res.json({camera:saved.rows[0]});
    }catch(error){
      console.error("[tabletop] Falha ao salvar câmera:",error.message);
      return sendError(res,500,"Não foi possível salvar as configurações da câmera.");
    }
  });

}

module.exports = {registerTabletopRoutes,getImageDimensions,ensureStorageBucket,rotatedBounds,boxesOverlap,tokenVisibleToUser,CATEGORIES,SHAPES,MAX_ASSET_BYTES};