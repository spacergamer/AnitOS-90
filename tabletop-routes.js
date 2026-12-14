const crypto = require("node:crypto");

const BUCKET = "anitos-tabletop-assets";
const MAX_ASSET_BYTES = 10 * 1024 * 1024;
const CATEGORIES = new Set(["background", "ground", "wall", "door", "window", "decoration", "custom"]);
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

function registerTabletopRoutes(app, express, db, requireAuth) {
  const authenticated = [requireAuth];
  const campaignAccess = async (campaignId, userId) => {
    const result = await db.query(
      "SELECT c.owner_id,c.title,EXISTS(SELECT 1 FROM anitos_campaign_members m WHERE m.campaign_id=c.id AND m.user_id=$2) AS is_member FROM anitos_campaigns c WHERE c.id=$1 LIMIT 1",
      [campaignId, userId]
    );
    const campaign = result.rows[0];
    return campaign && (campaign.owner_id === userId || campaign.is_member) ? campaign : null;
  };
  const mapAccess = async (mapId, userId) => {
    const result = await db.query(
      "SELECT m.id,m.campaign_id,c.owner_id FROM anitos_tabletop_maps m JOIN anitos_campaigns c ON c.id=m.campaign_id WHERE m.id=$1 LIMIT 1",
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
      const [mapsResult, assetsResult] = await Promise.all([
        db.query("SELECT * FROM anitos_tabletop_maps WHERE campaign_id=$1 ORDER BY sort_order,created_at", [campaignId]),
        db.query("SELECT id,campaign_id,name,category,mime_type,file_size,width,height,shape,metadata,created_by,created_at FROM anitos_tabletop_assets WHERE campaign_id=$1 ORDER BY created_at DESC", [campaignId])
      ]);
      const maps = mapsResult.rows;
      if (maps.length) {
        const ids = maps.map(map => map.id);
        const [layersResult, objectsResult] = await Promise.all([
          db.query("SELECT * FROM anitos_tabletop_layers WHERE map_id=ANY($1::text[]) ORDER BY sort_order", [ids]),
          db.query("SELECT o.*,a.name AS asset_name,a.category AS asset_category,a.shape AS asset_shape,a.width AS asset_width,a.height AS asset_height FROM anitos_tabletop_map_objects o JOIN anitos_tabletop_assets a ON a.id=o.asset_id WHERE o.map_id=ANY($1::text[]) ORDER BY o.z_index,o.created_at", [ids])
        ]);
        const layers = layersResult.rows;
        const objects = objectsResult.rows;
        for (const map of maps) {
          map.layers = layers.filter(layer => layer.map_id === map.id);
          map.objects = objects.filter(object => object.map_id === map.id).map(object => Object.assign({}, object, {file_url:"/api/tabletop/assets/" + object.asset_id + "/file"}));
        }
      }
      return res.json({campaignId,campaignTitle:access.title,canEdit:access.owner_id === req.user.id,maps,assets:assetsResult.rows.map(asset => Object.assign({}, asset, {file_url:"/api/tabletop/assets/" + asset.id + "/file"}))});
    } catch (error) {
      console.error("[tabletop] Falha ao carregar mapas:", error.message);
      return sendError(res, 500, "Não foi possível carregar os mapas desta campanha.");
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
      const client = await db.connect();
      let map;
      try {
        await client.query("BEGIN");
        const inserted = await client.query(
          "INSERT INTO anitos_tabletop_maps(id,campaign_id,name,width,height,grid_enabled,grid_size,grid_color,background_color,rotation,created_by) VALUES($1,$2,$3,$4,$5,true,64,'#9aa0a6','#ffffff',0,$6) RETURNING *",
          [id,campaignId,name,width,height,req.user.id]
        );
        map = inserted.rows[0];
        const defaults = [["Fundo","background",0],["Terreno","ground",1],["Paredes","wall",2],["Portas","door",3],["Janelas","window",4],["Decoração","decoration",5],["Personalizados","custom",6]];
        for (const layer of defaults) await client.query(
          "INSERT INTO anitos_tabletop_layers(id,map_id,name,category,sort_order) VALUES($1,$2,$3,$4,$5)",
          [crypto.randomUUID(),id,layer[0],layer[1],layer[2]]
        );
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
      map.layers = [];
      return res.status(201).json({map});
    } catch (error) {
      console.error("[tabletop] Falha ao criar mapa:", error.message);
      return sendError(res, 500, "Não foi possível criar o mapa.");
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
      if (!updates.length) return sendError(res, 400, "Nenhuma alteração válida foi enviada.");
      values.push(found.map.id);
      const result = await db.query("UPDATE anitos_tabletop_maps SET " + updates.join(",") + ",updated_at=now() WHERE id=$" + values.length + " RETURNING *", values);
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

  app.delete("/api/tabletop/assets/:assetId", ...authenticated, async (req, res) => {
    try {
      const found = await assetAccess(String(req.params.assetId || ""),req.user.id);
      if (!found) return sendError(res,404,"Tile não encontrado ou sem permissão.");
      if (!ownerOnly(found.access,req.user.id)) return sendError(res,403,"Somente o Mestre proprietário pode excluir tiles.");
      const usage = await db.query("SELECT 1 FROM anitos_tabletop_map_objects WHERE asset_id=$1 LIMIT 1",[found.asset.id]);
      if (usage.rows.length) return sendError(res,409,"Este tile está sendo utilizado em um ou mais mapas.");
      await storageDelete(found.asset.storage_path);
      await db.query("DELETE FROM anitos_tabletop_assets WHERE id=$1",[found.asset.id]);
      return res.json({success:true});
    } catch (error) {
      return sendError(res,error.status || 500,error.status ? error.message : "Não foi possível excluir o tile.");
    }
  });

  app.post("/api/tabletop/maps/:mapId/objects", ...authenticated, async (req, res) => {
    try {
      const found = await mapAccess(String(req.params.mapId || ""),req.user.id);
      if (!found) return sendError(res,404,"Mapa não encontrado ou sem permissão.");
      if (!ownerOnly(found.access,req.user.id)) return sendError(res,403,"Somente o Mestre proprietário pode editar este mapa.");
      const assetId = String(req.body?.asset_id || "");
      const layerId = String(req.body?.layer_id || "");
      const asset = await db.query("SELECT id FROM anitos_tabletop_assets WHERE id=$1 AND campaign_id=$2",[assetId,found.map.campaign_id]);
      const layer = await db.query("SELECT id FROM anitos_tabletop_layers WHERE id=$1 AND map_id=$2",[layerId,found.map.id]);
      if (!asset.rows[0] || !layer.rows[0]) return sendError(res,400,"Tile ou camada inválida para este mapa.");
      const width = boundedNumber(req.body?.width,16,4096,null);
      const height = boundedNumber(req.body?.height,16,4096,null);
      const x = Number(req.body?.x), y = Number(req.body?.y);
      const rotation = boundedNumber(req.body?.rotation,0,359,0);
      if (width === null || height === null || !Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x)>100000 || Math.abs(y)>100000) return sendError(res,400,"Posição ou dimensão do tile inválida.");
      const result = await db.query(
        "INSERT INTO anitos_tabletop_map_objects(id,map_id,layer_id,asset_id,x,y,width,height,rotation,z_index,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,0,$10) RETURNING *",
        [crypto.randomUUID(),found.map.id,layerId,assetId,x,y,width,height,rotation,req.user.id]
      );
      return res.status(201).json({object:result.rows[0]});
    } catch (error) {
      console.error("[tabletop] Falha ao posicionar tile:",error.message);
      return sendError(res,500,"Não foi possível posicionar o tile.");
    }
  });

  app.patch("/api/tabletop/objects/:objectId", ...authenticated, async (req, res) => {
    try {
      const result = await db.query(
        "SELECT o.*,m.campaign_id,c.owner_id FROM anitos_tabletop_map_objects o JOIN anitos_tabletop_maps m ON m.id=o.map_id JOIN anitos_campaigns c ON c.id=m.campaign_id WHERE o.id=$1 LIMIT 1",
        [String(req.params.objectId || "")]
      );
      const object = result.rows[0];
      if (!object) return sendError(res,404,"Objeto não encontrado.");
      const access = await campaignAccess(object.campaign_id,req.user.id);
      if (!access) return sendError(res,404,"Objeto não encontrado ou sem permissão.");
      if (!ownerOnly(access,req.user.id)) return sendError(res,403,"Somente o Mestre proprietário pode editar este mapa.");
      const fields = {
        x: value => Number.isFinite(Number(value)) && Math.abs(Number(value))<=100000 ? Number(value) : null,
        y: value => Number.isFinite(Number(value)) && Math.abs(Number(value))<=100000 ? Number(value) : null,
        width: value => boundedNumber(value,16,4096,null),
        height: value => boundedNumber(value,16,4096,null),
        rotation: value => boundedNumber(value,0,359,null),
        z_index: value => boundedNumber(value,-10000,10000,null)
      };
      const updates = [], values = [];
      for (const key of Object.keys(fields)) {
        if (!Object.prototype.hasOwnProperty.call(req.body || {},key)) continue;
        const value = fields[key](req.body[key]);
        if (value === null) return sendError(res,400,"Valor inválido para " + key + ".");
        values.push(value); updates.push(key + "=$" + values.length);
      }
      if (!updates.length) return sendError(res,400,"Nenhuma alteração válida foi enviada.");
      values.push(object.id);
      const saved = await db.query("UPDATE anitos_tabletop_map_objects SET " + updates.join(",") + ",updated_at=now() WHERE id=$" + values.length + " RETURNING *",values);
      return res.json({object:saved.rows[0]});
    } catch (error) {
      console.error("[tabletop] Falha ao atualizar objeto:",error.message);
      return sendError(res,500,"Não foi possível atualizar o tile.");
    }
  });

  app.delete("/api/tabletop/objects/:objectId", ...authenticated, async (req, res) => {
    try {
      const result = await db.query(
        "SELECT o.id,o.map_id,m.campaign_id FROM anitos_tabletop_map_objects o JOIN anitos_tabletop_maps m ON m.id=o.map_id WHERE o.id=$1 LIMIT 1",
        [String(req.params.objectId || "")]
      );
      const object = result.rows[0];
      if (!object) return sendError(res,404,"Objeto não encontrado.");
      const access = await campaignAccess(object.campaign_id,req.user.id);
      if (!access) return sendError(res,404,"Objeto não encontrado ou sem permissão.");
      if (!ownerOnly(access,req.user.id)) return sendError(res,403,"Somente o Mestre proprietário pode editar este mapa.");
      await db.query("DELETE FROM anitos_tabletop_map_objects WHERE id=$1",[object.id]);
      return res.json({success:true});
    } catch (error) {
      return sendError(res,500,"Não foi possível remover o tile do mapa.");
    }
  });
}

module.exports = {registerTabletopRoutes,getImageDimensions,ensureStorageBucket,CATEGORIES,SHAPES,MAX_ASSET_BYTES};