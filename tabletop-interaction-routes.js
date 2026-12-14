const crypto = require("node:crypto");

const ID_PATTERN = /^[a-zA-Z0-9_-]{1,100}$/;
const ITEM_TYPES = new Set(["misc","weapon","armor","consumable","key","quest"]);
const EVENT_TYPES = new Set(["door","window","teleport","trigger"]);

function fail(res,status,error){return res.status(status).json({error});}
function id(value){return typeof value==="string"&&ID_PATTERN.test(value);}
function bounded(value,min,max,fallback=null){const n=Number(value);return Number.isFinite(n)&&n>=min&&n<=max?n:fallback;}
function cleanText(value,max=250){return String(value??"").replace(/\s+/g," ").trim().slice(0,max);}
function campaignRoom(mapId){return "tabletop:map:"+mapId+":all";}

function rotatedBounds(object){
  const angle=Number(object.rotation||0)*Math.PI/180;
  const cosine=Math.abs(Math.cos(angle)),sine=Math.abs(Math.sin(angle));
  const halfWidth=Number(object.width)/2,halfHeight=Number(object.height)/2;
  return {
    left:Number(object.x)-cosine*halfWidth-sine*halfHeight,
    right:Number(object.x)+cosine*halfWidth+sine*halfHeight,
    top:Number(object.y)-sine*halfWidth-cosine*halfHeight,
    bottom:Number(object.y)+sine*halfWidth+cosine*halfHeight
  };
}
function boxesOverlap(a,b){
  const aa=a.left===undefined?rotatedBounds(a):a;
  const bb=b.left===undefined?rotatedBounds(b):b;
  return aa.left<bb.right&&aa.right>bb.left&&aa.top<bb.bottom&&aa.bottom>bb.top;
}

function normalizeEventConfig(type,input){
  const config=input&&typeof input==="object"&&!Array.isArray(input)?input:{};
  if(type==="door"){
    const base={open:Boolean(config.open),locked:Boolean(config.locked)};
    if(config.destination_map_id===undefined||config.destination_map_id==="")return base;
    const destination_map_id=String(config.destination_map_id||"");
    const x=bounded(config.x,0,16384,null),y=bounded(config.y,0,16384,null);
    if(!id(destination_map_id)||x===null||y===null)return null;
    return {...base,destination_map_id,x,y};
  }
  if(type==="window"){
    const base={open:Boolean(config.open),locked:Boolean(config.locked)};
    if(config.preview_map_id===undefined||config.preview_map_id==="")return base;
    const preview_map_id=String(config.preview_map_id||"");
    const preview_x=bounded(config.preview_x,0,16384,null),preview_y=bounded(config.preview_y,0,16384,null);
    const preview_width=bounded(config.preview_width,1,16384,null),preview_height=bounded(config.preview_height,1,16384,null);
    const preview_zoom=bounded(config.preview_zoom,0.25,4,1);
    if(!id(preview_map_id)||preview_x===null||preview_y===null||preview_width===null||preview_height===null)return null;
    return {...base,preview_map_id,preview_x,preview_y,preview_width,preview_height,preview_zoom};
  }
  if(type==="teleport"){
    const destination_map_id=String(config.destination_map_id||"");
    const x=bounded(config.x,0,16384,null),y=bounded(config.y,0,16384,null);
    if(!id(destination_map_id)||x===null||y===null)return null;
    return {destination_map_id,x,y};
  }
  if(type==="trigger"){
    if(!Array.isArray(config.actions)||config.actions.length<1||config.actions.length>8)return null;
    const actions=[];
    for(const raw of config.actions){
      if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
      if(raw.type==="message"){
        const message=cleanText(raw.message,250);
        if(!message)return null;
        actions.push({type:"message",message});
      }else if(raw.type==="door_toggle"){
        if(!id(raw.event_id))return null;
        actions.push({type:"door_toggle",event_id:raw.event_id});
      }else if(raw.type==="give_item"){
        if(!id(raw.item_id))return null;
        const quantity=bounded(raw.quantity,1,99,null);
        if(quantity===null)return null;
        actions.push({type:"give_item",item_id:raw.item_id,quantity});
      }else return null;
    }
    return {actions};
  }
  return null;
}

function registerTabletopInteractionRoutes(app,express,db,requireAuth){
  const auth=[requireAuth];
  async function campaignAccess(campaignId,userId){
    const r=await db.query(
      "SELECT c.id,c.owner_id,EXISTS(SELECT 1 FROM anitos_campaign_members m WHERE m.campaign_id=c.id AND m.user_id=$2) AS is_member FROM anitos_campaigns c WHERE c.id=$1 LIMIT 1",
      [campaignId,userId]
    );
    const c=r.rows[0];
    return c&&(c.owner_id===userId||c.is_member)?c:null;
  }
  async function mapAccess(mapId,userId){
    const r=await db.query("SELECT m.*,c.owner_id FROM anitos_tabletop_maps m JOIN anitos_campaigns c ON c.id=m.campaign_id WHERE m.id=$1 LIMIT 1",[mapId]);
    const map=r.rows[0];
    if(!map)return null;
    const access=await campaignAccess(map.campaign_id,userId);
    return access?{map,access}:null;
  }
  const isOwner=(found,userId)=>found?.access?.owner_id===userId;
  async function objectAccess(objectId,userId){
    const r=await db.query(
      "SELECT o.id,o.map_id,o.asset_id,a.category,m.campaign_id,c.owner_id FROM anitos_tabletop_map_objects o JOIN anitos_tabletop_assets a ON a.id=o.asset_id JOIN anitos_tabletop_maps m ON m.id=o.map_id JOIN anitos_campaigns c ON c.id=m.campaign_id WHERE o.id=$1 LIMIT 1",
      [objectId]
    );
    const object=r.rows[0];
    if(!object)return null;
    const access=await campaignAccess(object.campaign_id,userId);
    return access?{object,access}:null;
  }
  async function ensureInventory(client,campaignId,characterId,userId){
    const inventoryId=crypto.randomUUID();
    if(characterId){
      await client.query(
        "INSERT INTO anitos_tabletop_inventories(id,campaign_id,character_id) VALUES($1,$2,$3) ON CONFLICT (campaign_id,character_id) WHERE character_id IS NOT NULL DO NOTHING",
        [inventoryId,campaignId,characterId]
      );
      const r=await client.query("SELECT * FROM anitos_tabletop_inventories WHERE campaign_id=$1 AND character_id=$2 LIMIT 1",[campaignId,characterId]);
      return r.rows[0];
    }
    await client.query(
      "INSERT INTO anitos_tabletop_inventories(id,campaign_id,user_id) VALUES($1,$2,$3) ON CONFLICT (campaign_id,user_id) WHERE user_id IS NOT NULL DO NOTHING",
      [inventoryId,campaignId,userId]
    );
    const r=await client.query("SELECT * FROM anitos_tabletop_inventories WHERE campaign_id=$1 AND user_id=$2 LIMIT 1",[campaignId,userId]);
    return r.rows[0];
  }
  async function canUseCharacter(campaignId,characterId,userId,owner){
    if(!characterId)return null;
    const r=await db.query("SELECT id,name,assigned_player_id FROM anitos_characters WHERE id=$1 AND campaign_id=$2 LIMIT 1",[characterId,campaignId]);
    const character=r.rows[0];
    return character&&(owner||character.assigned_player_id===userId)?character:null;
  }
  async function grantItem(client,campaignId,characterId,userId,itemId,quantity){
    const itemResult=await client.query("SELECT * FROM anitos_tabletop_items WHERE id=$1 AND campaign_id=$2 FOR UPDATE",[itemId,campaignId]);
    const item=itemResult.rows[0];
    if(!item)throw Object.assign(new Error("Item não pertence a esta campanha."),{status:400});
    const inventory=await ensureInventory(client,campaignId,characterId,userId);
    const currentResult=await client.query("SELECT quantity FROM anitos_tabletop_inventory_items WHERE inventory_id=$1 AND item_id=$2 FOR UPDATE",[inventory.id,itemId]);
    const current=Number(currentResult.rows[0]?.quantity||0);
    const maxStack=item.stackable?Number(item.max_stack):1;
    if(current+quantity>maxStack)throw Object.assign(new Error("O inventário não comporta essa quantidade deste item."),{status:409});
    await client.query(
      "INSERT INTO anitos_tabletop_inventory_items(inventory_id,item_id,quantity) VALUES($1,$2,$3) ON CONFLICT(inventory_id,item_id) DO UPDATE SET quantity=EXCLUDED.quantity,updated_at=now()",
      [inventory.id,itemId,current+quantity]
    );
    return inventory;
  }
  async function emitEvent(mapId,event){
    const io=app.get("io");
    if(io)io.to(campaignRoom(mapId)).emit("tabletop:interaction:updated",event);
  }

  app.get("/api/tabletop/maps/:mapId/interactions",...auth,async(req,res)=>{
    try{
      const found=await mapAccess(String(req.params.mapId||""),req.user.id);
      if(!found)return fail(res,404,"Mapa não encontrado ou sem permissão.");
      const owner=isOwner(found,req.user.id);
      const [containers,groundItems,events,items,characters]=await Promise.all([
        db.query("SELECT c.*,o.x,o.y,o.width,o.height,o.rotation FROM anitos_tabletop_loot_containers c JOIN anitos_tabletop_map_objects o ON o.id=c.object_id WHERE c.map_id=$1 ORDER BY c.created_at",[found.map.id]),
        db.query("SELECT gi.*,o.x,o.y,o.width,o.height,o.rotation,i.name,i.description,i.item_type,i.stackable,i.max_stack FROM anitos_tabletop_ground_items gi JOIN anitos_tabletop_map_objects o ON o.id=gi.object_id JOIN anitos_tabletop_items i ON i.id=gi.item_id WHERE gi.map_id=$1 ORDER BY gi.created_at",[found.map.id]),
        db.query("SELECT * FROM anitos_tabletop_events WHERE map_id=$1 ORDER BY created_at",[found.map.id]),
        db.query("SELECT id,name,description,item_type,stackable,max_stack FROM anitos_tabletop_items WHERE campaign_id=$1 ORDER BY name",[found.map.campaign_id]),
        db.query("SELECT id,name,assigned_player_id FROM anitos_characters WHERE campaign_id=$1 AND ($2::boolean OR assigned_player_id=$3) ORDER BY name",[found.map.campaign_id,owner,req.user.id])
      ]);
      const containerIds=containers.rows.map(x=>x.id);
      const stock=containerIds.length?await db.query(
        "SELECT ci.container_id,ci.item_id,ci.quantity,i.name,i.description,i.item_type FROM anitos_tabletop_container_items ci JOIN anitos_tabletop_items i ON i.id=ci.item_id WHERE ci.container_id=ANY($1::text[]) ORDER BY i.name",
        [containerIds]
      ): {rows:[]};
      const charIds=characters.rows.map(x=>x.id);
      const inventory=charIds.length?await db.query(
        "SELECT inv.character_id,ii.item_id,ii.quantity,i.name,i.description,i.item_type FROM anitos_tabletop_inventories inv JOIN anitos_tabletop_inventory_items ii ON ii.inventory_id=inv.id JOIN anitos_tabletop_items i ON i.id=ii.item_id WHERE inv.campaign_id=$1 AND (inv.user_id=$2 OR inv.character_id=ANY($3::text[])) ORDER BY i.name",
        [found.map.campaign_id,req.user.id,charIds]
      ): {rows:[]};
      return res.json({containers:containers.rows.map(c=>({...c,items:stock.rows.filter(x=>x.container_id===c.id)})),groundItems:groundItems.rows,events:events.rows,items:items.rows,characters:characters.rows,inventory:inventory.rows,groundItems:groundItems.rows,isOwner:owner,userId:req.user.id});
    }catch(error){
      console.error("[tabletop] Falha ao carregar loots e eventos:",error.message);
      return fail(res,500,"Não foi possível carregar os loots e eventos deste mapa.");
    }
  });

  app.post("/api/campaigns/:campaignId/tabletop/items",...auth,async(req,res)=>{
    try{
      const campaignId=String(req.params.campaignId||"");
      if(!id(campaignId))return fail(res,400,"Campanha inválida.");
      const access=await campaignAccess(campaignId,req.user.id);
      if(!access)return fail(res,404,"Campanha não encontrada ou sem permissão.");
      if(access.owner_id!==req.user.id)return fail(res,403,"Somente o Mestre pode cadastrar itens.");
      const name=cleanText(req.body?.name,80),description=String(req.body?.description||"").trim().slice(0,500);
      const itemType=String(req.body?.item_type||"misc"),stackable=req.body?.stackable!==false;
      const maxStack=bounded(req.body?.max_stack,1,999,stackable?99:1);
      if(!name||!ITEM_TYPES.has(itemType))return fail(res,400,"Nome ou tipo de item inválido.");
      const created=await db.query(
        "INSERT INTO anitos_tabletop_items(id,campaign_id,name,description,item_type,stackable,max_stack,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id,campaign_id,name,description,item_type,stackable,max_stack",
        [crypto.randomUUID(),campaignId,name,description,itemType,stackable,stackable?maxStack:1,req.user.id]
      );
      return res.status(201).json({item:created.rows[0]});
    }catch(error){
      console.error("[tabletop] Falha ao cadastrar item:",error.message);
      return fail(res,500,"Não foi possível cadastrar o item.");
    }
  });

  app.post("/api/tabletop/maps/:mapId/containers",...auth,async(req,res)=>{
    try{
      const found=await mapAccess(String(req.params.mapId||""),req.user.id);
      if(!found)return fail(res,404,"Mapa não encontrado ou sem permissão.");
      if(!isOwner(found,req.user.id))return fail(res,403,"Somente o Mestre pode configurar baús.");
      const objectId=String(req.body?.object_id||"");
      const target=await objectAccess(objectId,req.user.id);
      if(!target||target.object.map_id!==found.map.id)return fail(res,400,"Selecione um objeto deste mapa para associar ao baú.");
      const name=cleanText(req.body?.name,80)||"Baú";
      const created=await db.query(
        "INSERT INTO anitos_tabletop_loot_containers(id,campaign_id,map_id,object_id,name,is_locked,created_by) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *",
        [crypto.randomUUID(),found.map.campaign_id,found.map.id,objectId,name,Boolean(req.body?.is_locked),req.user.id]
      );
      return res.status(201).json({container:created.rows[0]});
    }catch(error){
      if(error.code==="23505")return fail(res,409,"Este objeto já está configurado como baú.");
      console.error("[tabletop] Falha ao criar baú:",error.message);
      return fail(res,500,"Não foi possível criar o baú.");
    }
  });

  app.patch("/api/tabletop/containers/:containerId",...auth,async(req,res)=>{
    try{
      const result=await db.query(
        "SELECT c.*,m.campaign_id FROM anitos_tabletop_loot_containers c JOIN anitos_tabletop_maps m ON m.id=c.map_id WHERE c.id=$1 LIMIT 1",
        [String(req.params.containerId||"")]
      );
      const container=result.rows[0];
      if(!container)return fail(res,404,"Baú não encontrado.");
      const access=await campaignAccess(container.campaign_id,req.user.id);
      if(!access)return fail(res,404,"Baú não encontrado ou sem permissão.");
      if(access.owner_id!==req.user.id)return fail(res,403,"Somente o Mestre pode configurar este baú.");
      const name=Object.prototype.hasOwnProperty.call(req.body||{},"name")?cleanText(req.body.name,80):container.name;
      if(!name)return fail(res,400,"O baú precisa ter um nome.");
      const locked=Object.prototype.hasOwnProperty.call(req.body||{},"is_locked")?Boolean(req.body.is_locked):container.is_locked;
      const saved=await db.query("UPDATE anitos_tabletop_loot_containers SET name=$2,is_locked=$3,updated_at=now() WHERE id=$1 RETURNING *",[container.id,name,locked]);
      const io=app.get("io");if(io)io.to(campaignRoom(container.map_id)).emit("tabletop:loot:updated",{container_id:container.id});
      return res.json({container:saved.rows[0]});
    }catch(error){
      console.error("[tabletop] Falha ao atualizar baú:",error.message);
      return fail(res,500,"Não foi possível atualizar o baú.");
    }
  });

  app.put("/api/tabletop/containers/:containerId/items",...auth,async(req,res)=>{
    const client=await db.connect();
    try{
      const result=await client.query(
        "SELECT c.*,m.campaign_id,camp.owner_id FROM anitos_tabletop_loot_containers c JOIN anitos_tabletop_maps m ON m.id=c.map_id JOIN anitos_campaigns camp ON camp.id=m.campaign_id WHERE c.id=$1 LIMIT 1",
        [String(req.params.containerId||"")]
      );
      const container=result.rows[0];
      if(!container)return fail(res,404,"Baú não encontrado.");
      const access=await campaignAccess(container.campaign_id,req.user.id);
      if(!access)return fail(res,404,"Baú não encontrado ou sem permissão.");
      if(access.owner_id!==req.user.id)return fail(res,403,"Somente o Mestre pode organizar o conteúdo dos baús.");
      if(!Array.isArray(req.body?.items)||req.body.items.length>50)return fail(res,400,"Lista de itens inválida.");
      const normalized=new Map();
      for(const entry of req.body.items){
        const itemId=String(entry?.item_id||""),quantity=bounded(entry?.quantity,1,999,null);
        if(!id(itemId)||quantity===null)return fail(res,400,"Item ou quantidade inválida.");
        normalized.set(itemId,(normalized.get(itemId)||0)+quantity);
      }
      if([...normalized.values()].some(q=>q>999))return fail(res,400,"A quantidade máxima por item é 999.");
      await client.query("BEGIN");
      const itemIds=[...normalized.keys()];
      if(itemIds.length){
        const valid=await client.query("SELECT id FROM anitos_tabletop_items WHERE campaign_id=$1 AND id=ANY($2::text[])",[container.campaign_id,itemIds]);
        if(valid.rows.length!==itemIds.length)throw Object.assign(new Error("Todos os itens precisam pertencer à campanha."),{status:400});
      }
      await client.query("DELETE FROM anitos_tabletop_container_items WHERE container_id=$1",[container.id]);
      for(const [itemId,quantity] of normalized)await client.query(
        "INSERT INTO anitos_tabletop_container_items(container_id,item_id,quantity) VALUES($1,$2,$3)",
        [container.id,itemId,quantity]
      );
      await client.query("COMMIT");
      const stock=await db.query("SELECT ci.item_id,ci.quantity,i.name FROM anitos_tabletop_container_items ci JOIN anitos_tabletop_items i ON i.id=ci.item_id WHERE ci.container_id=$1 ORDER BY i.name",[container.id]);
      return res.json({items:stock.rows});
    }catch(error){
      await client.query("ROLLBACK").catch(()=>{});
      if(error.status)return fail(res,error.status,error.message);
      console.error("[tabletop] Falha ao organizar baú:",error.message);
      return fail(res,500,"Não foi possível atualizar o conteúdo do baú.");
    }finally{client.release();}
  });

  app.post("/api/tabletop/containers/:containerId/take",...auth,async(req,res)=>{
    const client=await db.connect();
    try{
      const result=await client.query(
        "SELECT c.*,m.campaign_id,camp.owner_id FROM anitos_tabletop_loot_containers c JOIN anitos_tabletop_maps m ON m.id=c.map_id JOIN anitos_campaigns camp ON camp.id=m.campaign_id WHERE c.id=$1 FOR UPDATE",
        [String(req.params.containerId||"")]
      );
      const container=result.rows[0];
      if(!container)return fail(res,404,"Baú não encontrado.");
      const access=await campaignAccess(container.campaign_id,req.user.id);
      if(!access)return fail(res,404,"Baú não encontrado ou sem permissão.");
      if(container.is_locked)return fail(res,423,"Este baú está trancado.");
      const characterId=String(req.body?.character_id||"");
      const character=await canUseCharacter(container.campaign_id,characterId,req.user.id,access.owner_id===req.user.id);
      if(!character)return fail(res,403,"Escolha uma ficha vinculada à sua conta para receber o item.");
      const itemId=String(req.body?.item_id||""),quantity=bounded(req.body?.quantity,1,99,1);
      if(!id(itemId))return fail(res,400,"Item inválido.");
      await client.query("BEGIN");
      const stockResult=await client.query(
        "SELECT ci.quantity,i.name FROM anitos_tabletop_container_items ci JOIN anitos_tabletop_items i ON i.id=ci.item_id WHERE ci.container_id=$1 AND ci.item_id=$2 FOR UPDATE",
        [container.id,itemId]
      );
      const stock=stockResult.rows[0];
      if(!stock||Number(stock.quantity)<quantity)throw Object.assign(new Error("O baú não possui essa quantidade disponível."),{status:409});
      await grantItem(client,container.campaign_id,characterId,null,itemId,quantity);
      const remaining=Number(stock.quantity)-quantity;
      if(remaining)await client.query("UPDATE anitos_tabletop_container_items SET quantity=$3 WHERE container_id=$1 AND item_id=$2",[container.id,itemId,remaining]);
      else await client.query("DELETE FROM anitos_tabletop_container_items WHERE container_id=$1 AND item_id=$2",[container.id,itemId]);
      await client.query("COMMIT");
      const io=app.get("io");
      if(io)io.to(campaignRoom(container.map_id)).emit("tabletop:loot:updated",{container_id:container.id});
      return res.json({success:true,item_id:itemId,quantity,remaining});
    }catch(error){
      await client.query("ROLLBACK").catch(()=>{});
      if(error.status)return fail(res,error.status,error.message);
      console.error("[tabletop] Falha ao retirar item:",error.message);
      return fail(res,500,"Não foi possível retirar o item do baú.");
    }finally{client.release();}
  });

  app.post("/api/tabletop/maps/:mapId/ground-items",...auth,async(req,res)=>{
    try{
      const found=await mapAccess(String(req.params.mapId||""),req.user.id);
      if(!found)return fail(res,404,"Mapa não encontrado ou sem permissão.");
      if(!isOwner(found,req.user.id))return fail(res,403,"Somente o Mestre pode posicionar itens no chão.");
      const objectId=String(req.body?.object_id||""),itemId=String(req.body?.item_id||"");
      const quantity=bounded(req.body?.quantity,1,999,null);
      if(!id(objectId)||!id(itemId)||quantity===null)return fail(res,400,"Objeto, item ou quantidade inválida.");
      const target=await objectAccess(objectId,req.user.id);
      if(!target||target.object.map_id!==found.map.id)return fail(res,400,"Selecione um objeto deste mapa.");
      const occupied=await db.query("SELECT EXISTS(SELECT 1 FROM anitos_tabletop_loot_containers WHERE object_id=$1) OR EXISTS(SELECT 1 FROM anitos_tabletop_events WHERE object_id=$1) OR EXISTS(SELECT 1 FROM anitos_tabletop_ground_items WHERE object_id=$1) AS occupied",[objectId]);
      if(occupied.rows[0]?.occupied)return fail(res,409,"Este tile já está associado a uma interação.");
      const item=await db.query("SELECT id,stackable,max_stack FROM anitos_tabletop_items WHERE id=$1 AND campaign_id=$2 LIMIT 1",[itemId,found.map.campaign_id]);
      if(!item.rows[0])return fail(res,400,"O item não pertence a esta campanha.");
      if(quantity>(item.rows[0].stackable?Number(item.rows[0].max_stack):1))return fail(res,400,"A quantidade excede o limite deste item.");
      const saved=await db.query("INSERT INTO anitos_tabletop_ground_items(id,campaign_id,map_id,object_id,item_id,quantity,created_by) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *",[crypto.randomUUID(),found.map.campaign_id,found.map.id,objectId,itemId,quantity,req.user.id]);
      const io=app.get("io");if(io)io.to(campaignRoom(found.map.id)).emit("tabletop:loot:updated",{ground_item_id:saved.rows[0].id});
      return res.status(201).json({groundItem:saved.rows[0]});
    }catch(error){
      if(error.code==="23505")return fail(res,409,"Este tile já está associado a outro tipo de interação.");
      console.error("[tabletop] Falha ao posicionar item no chão:",error.message);
      return fail(res,500,"Não foi possível posicionar o item no chão.");
    }
  });

  app.post("/api/tabletop/ground-items/:groundItemId/take",...auth,async(req,res)=>{
    const client=await db.connect();
    try{
      await client.query("BEGIN");
      const result=await client.query("SELECT gi.*,c.owner_id FROM anitos_tabletop_ground_items gi JOIN anitos_campaigns c ON c.id=gi.campaign_id WHERE gi.id=$1 FOR UPDATE OF gi",[String(req.params.groundItemId||"")]);
      const ground=result.rows[0];
      if(!ground){await client.query("ROLLBACK");return fail(res,404,"Item não encontrado no chão.");}
      const access=await campaignAccess(ground.campaign_id,req.user.id);
      if(!access){await client.query("ROLLBACK");return fail(res,404,"Item não encontrado ou sem permissão.");}
      const characterId=String(req.body?.character_id||"");
      const character=await canUseCharacter(ground.campaign_id,characterId,req.user.id,access.owner_id===req.user.id);
      if(!character){await client.query("ROLLBACK");return fail(res,403,"Escolha uma ficha vinculada à sua conta para receber o item.");}
      const requested=req.body?.quantity===undefined?1:req.body.quantity;
      const quantity=bounded(requested,1,Number(ground.quantity),null);
      if(quantity===null){await client.query("ROLLBACK");return fail(res,400,"Quantidade inválida.");}
      await grantItem(client,ground.campaign_id,characterId,null,ground.item_id,quantity);
      const remaining=Number(ground.quantity)-quantity;
      if(remaining)await client.query("UPDATE anitos_tabletop_ground_items SET quantity=$2,updated_at=now() WHERE id=$1",[ground.id,remaining]);
      else await client.query("DELETE FROM anitos_tabletop_ground_items WHERE id=$1",[ground.id]);
      await client.query("COMMIT");
      const io=app.get("io");if(io)io.to(campaignRoom(ground.map_id)).emit("tabletop:loot:updated",{ground_item_id:ground.id});
      return res.json({success:true,item_id:ground.item_id,quantity,remaining});
    }catch(error){
      await client.query("ROLLBACK").catch(()=>{});
      if(error.status)return fail(res,error.status,error.message);
      console.error("[tabletop] Falha ao recolher item do chão:",error.message);
      return fail(res,500,"Não foi possível recolher o item.");
    }finally{client.release();}
  });

  app.post("/api/tabletop/maps/:mapId/ground-items",...auth,async(req,res)=>{
    try{
      const found=await mapAccess(String(req.params.mapId||""),req.user.id);
      if(!found)return fail(res,404,"Mapa não encontrado ou sem permissão.");
      if(!isOwner(found,req.user.id))return fail(res,403,"Somente o Mestre pode posicionar itens no chão.");
      const objectId=String(req.body?.object_id||""),itemId=String(req.body?.item_id||""),quantity=bounded(req.body?.quantity,1,999,null);
      const target=await objectAccess(objectId,req.user.id);
      if(!target||target.object.map_id!==found.map.id)return fail(res,400,"Selecione um objeto deste mapa.");
      if(!id(itemId)||quantity===null)return fail(res,400,"Item ou quantidade inválida.");
      const valid=await db.query("SELECT id FROM anitos_tabletop_items WHERE id=$1 AND campaign_id=$2",[itemId,found.map.campaign_id]);
      if(!valid.rows[0])return fail(res,400,"Item de outra campanha.");
      const saved=await db.query("INSERT INTO anitos_tabletop_ground_items(id,campaign_id,map_id,object_id,item_id,quantity,created_by) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(object_id) DO UPDATE SET item_id=EXCLUDED.item_id,quantity=EXCLUDED.quantity,updated_at=now() RETURNING *",[crypto.randomUUID(),found.map.campaign_id,found.map.id,objectId,itemId,quantity,req.user.id]);
      const io=app.get("io");if(io)io.to(campaignRoom(found.map.id)).emit("tabletop:ground-item:updated",{map_id:found.map.id});
      return res.status(201).json({groundItem:saved.rows[0]});
    }catch(error){console.error("[tabletop] Falha ao posicionar item no chão:",error.message);return fail(res,500,"Não foi possível posicionar o item.");}
  });

  app.post("/api/tabletop/ground-items/:groundItemId/take",...auth,async(req,res)=>{
    const client=await db.connect();
    try{
      await client.query("BEGIN");
      const r=await client.query("SELECT g.*,m.campaign_id FROM anitos_tabletop_ground_items g JOIN anitos_tabletop_maps m ON m.id=g.map_id WHERE g.id=$1 FOR UPDATE OF g",[String(req.params.groundItemId||"")]);
      const ground=r.rows[0];
      if(!ground){await client.query("ROLLBACK");return fail(res,404,"Item não encontrado.");}
      const access=await campaignAccess(ground.campaign_id,req.user.id);
      if(!access){await client.query("ROLLBACK");return fail(res,404,"Item não encontrado ou sem permissão.");}
      const characterId=String(req.body?.character_id||""),character=await canUseCharacter(ground.campaign_id,characterId,req.user.id,access.owner_id===req.user.id);
      if(!character){await client.query("ROLLBACK");return fail(res,403,"Escolha uma ficha vinculada à sua conta.");}
      const quantity=bounded(req.body?.quantity,1,99,1);
      if(quantity===null||quantity>Number(ground.quantity)){await client.query("ROLLBACK");return fail(res,409,"Quantidade indisponível no chão.");}
      await grantItem(client,ground.campaign_id,characterId,null,ground.item_id,quantity);
      const remaining=Number(ground.quantity)-quantity;
      if(remaining)await client.query("UPDATE anitos_tabletop_ground_items SET quantity=$2,updated_at=now() WHERE id=$1",[ground.id,remaining]);
      else await client.query("DELETE FROM anitos_tabletop_ground_items WHERE id=$1",[ground.id]);
      await client.query("COMMIT");
      const io=app.get("io");if(io)io.to(campaignRoom(ground.map_id)).emit("tabletop:ground-item:updated",{map_id:ground.map_id});
      return res.json({success:true,quantity,remaining});
    }catch(error){await client.query("ROLLBACK").catch(()=>{});if(error.status)return fail(res,error.status,error.message);console.error("[tabletop] Falha ao recolher item:",error.message);return fail(res,500,"Não foi possível recolher o item.");}
    finally{client.release();}
  });

  app.post("/api/tabletop/maps/:mapId/events",...auth,async(req,res)=>{
    try{
      const found=await mapAccess(String(req.params.mapId||""),req.user.id);
      if(!found)return fail(res,404,"Mapa não encontrado ou sem permissão.");
      if(!isOwner(found,req.user.id))return fail(res,403,"Somente o Mestre pode configurar eventos.");
      const objectId=String(req.body?.object_id||""),eventType=String(req.body?.event_type||"");
      if(!EVENT_TYPES.has(eventType))return fail(res,400,"Tipo de evento inválido.");
      const target=await objectAccess(objectId,req.user.id);
      if(!target||target.object.map_id!==found.map.id)return fail(res,400,"Selecione um objeto deste mapa.");
      if(eventType==="door"&&target.object.category!=="door")return fail(res,400,"Use um tile da categoria Door para configurar uma porta.");
      if(eventType==="window"&&target.object.category!=="window")return fail(res,400,"Use um tile da categoria Window para configurar uma janela.");
      const config=normalizeEventConfig(eventType,req.body?.config);
      if(!config)return fail(res,400,"Configuração inválida para este evento.");
      if(eventType==="teleport"||(eventType==="door"&&config.destination_map_id)){
        const dest=await mapAccess(config.destination_map_id,req.user.id);
        if(!dest||dest.map.campaign_id!==found.map.campaign_id||(eventType==="door"&&dest.map.id===found.map.id))return fail(res,400,"O destino precisa ser outro mapa da mesma campanha.");
        if(config.x>Number(dest.map.width)||config.y>Number(dest.map.height))return fail(res,400,"O destino está fora dos limites do mapa.");
      }
      if(eventType==="window"&&config.preview_map_id){
        const preview=await mapAccess(config.preview_map_id,req.user.id);
        if(!preview||preview.map.campaign_id!==found.map.campaign_id||preview.map.id===found.map.id)return fail(res,400,"A prévia precisa usar outro mapa da mesma campanha.");
        if(config.preview_x+config.preview_width>Number(preview.map.width)||config.preview_y+config.preview_height>Number(preview.map.height))return fail(res,400,"A região da prévia está fora dos limites do mapa.");
      }
      if(eventType==="trigger"){
        const itemIds=config.actions.filter(a=>a.type==="give_item").map(a=>a.item_id);
        if(itemIds.length){
          const valid=await db.query("SELECT id FROM anitos_tabletop_items WHERE campaign_id=$1 AND id=ANY($2::text[])",[found.map.campaign_id,itemIds]);
          if(valid.rows.length!==new Set(itemIds).size)return fail(res,400,"O trigger contém um item de outra campanha.");
        }
        const doorIds=config.actions.filter(a=>a.type==="door_toggle").map(a=>a.event_id);
        if(doorIds.length){
          const valid=await db.query("SELECT id FROM anitos_tabletop_events WHERE campaign_id=$1 AND id=ANY($2::text[]) AND event_type IN ('door','window')",[found.map.campaign_id,doorIds]);
          if(valid.rows.length!==new Set(doorIds).size)return fail(res,400,"O trigger referencia uma porta ou janela inválida.");
        }
      }
      const saved=await db.query(
        "INSERT INTO anitos_tabletop_events(id,campaign_id,map_id,object_id,event_type,config,created_by) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7) ON CONFLICT(object_id) DO UPDATE SET event_type=EXCLUDED.event_type,config=EXCLUDED.config,updated_at=now() RETURNING *",
        [crypto.randomUUID(),found.map.campaign_id,found.map.id,objectId,eventType,JSON.stringify(config),req.user.id]
      );
      await emitEvent(found.map.id,saved.rows[0]);
      return res.status(201).json({event:saved.rows[0]});
    }catch(error){
      console.error("[tabletop] Falha ao configurar evento:",error.message);
      return fail(res,500,"Não foi possível configurar o evento.");
    }
  });

  app.post("/api/tabletop/events/:eventId/activate",...auth,async(req,res)=>{
    try{
      const found=await db.query(
        "SELECT e.*,m.width AS map_width,m.height AS map_height,c.owner_id FROM anitos_tabletop_events e JOIN anitos_tabletop_maps m ON m.id=e.map_id JOIN anitos_campaigns c ON c.id=e.campaign_id WHERE e.id=$1 LIMIT 1",
        [String(req.params.eventId||"")]
      );
      const event=found.rows[0];
      if(!event)return fail(res,404,"Evento não encontrado.");
      const access=await campaignAccess(event.campaign_id,req.user.id);
      if(!access)return fail(res,404,"Evento não encontrado ou sem permissão.");
      const owner=access.owner_id===req.user.id;
      const config=event.config||{};
      if(event.event_type==="door"&&config.destination_map_id){
        if(config.locked&&!owner)return fail(res,423,"Esta porta está trancada.");
      }else if(event.event_type==="door"||event.event_type==="window"){
        if(config.locked&&!owner)return fail(res,423,"Este acesso está trancado.");
        const updated=await db.query("UPDATE anitos_tabletop_events SET config=jsonb_set(config,'{open}',to_jsonb(NOT COALESCE((config->>'open')::boolean,false))),updated_at=now() WHERE id=$1 RETURNING *",[event.id]);
        await emitEvent(event.map_id,updated.rows[0]);
        return res.json({event:updated.rows[0]});
      }
      if(event.event_type==="teleport"||(event.event_type==="door"&&config.destination_map_id)){
        const tokenId=String(req.body?.token_id||"");
        const tokenResult=await db.query(
          "SELECT t.*,s.asset_id,s.name AS sprite_name,ch.assigned_player_id FROM anitos_tabletop_tokens t JOIN anitos_tabletop_sprites s ON s.id=t.sprite_id LEFT JOIN anitos_characters ch ON ch.id=t.character_id WHERE t.id=$1 AND t.map_id=$2 LIMIT 1",
          [tokenId,event.map_id]
        );
        const token=tokenResult.rows[0];
        if(!token)return fail(res,404,"Personagem não encontrado neste mapa.");
        if(!owner&&token.assigned_player_id!==req.user.id)return fail(res,403,"Você só pode teletransportar o personagem atribuído à sua conta.");
        const dest=await db.query("SELECT id,width,height FROM anitos_tabletop_maps WHERE id=$1 AND campaign_id=$2 LIMIT 1",[config.destination_map_id,event.campaign_id]);
        const target=dest.rows[0];
        if(!target)return fail(res,400,"O mapa de destino não está disponível.");
        const box={x:config.x,y:config.y,width:token.width,height:token.height,rotation:token.rotation};
        const bounds=rotatedBounds(box);
        if(bounds.left<0||bounds.top<0||bounds.right>Number(target.width)||bounds.bottom>Number(target.height))return fail(res,400,"O destino não comporta este personagem.");
        const [obstacles,blockers]=await Promise.all([
          db.query("SELECT o.x,o.y,o.width,o.height,o.rotation,a.category FROM anitos_tabletop_map_objects o JOIN anitos_tabletop_assets a ON a.id=o.asset_id LEFT JOIN anitos_tabletop_events e ON e.object_id=o.id WHERE o.map_id=$1 AND a.category IN ('wall','door','window') AND NOT (e.event_type='door' AND COALESCE((e.config->>'open')::boolean,false))",[target.id]),
          db.query("SELECT x,y,width,height,rotation FROM anitos_tabletop_tokens WHERE map_id=$1 AND collision_enabled=true AND blocks_movement=true",[target.id])
        ]);
        if(obstacles.rows.some(other=>boxesOverlap(box,other))||blockers.rows.some(other=>boxesOverlap(box,other)))return fail(res,409,"O ponto de chegada está bloqueado.");
        const moved=await db.query("UPDATE anitos_tabletop_tokens SET map_id=$2,x=$3,y=$4,updated_at=now() WHERE id=$1 RETURNING *",[token.id,target.id,config.x,config.y]);
        const io=app.get("io");
        if(io){
          const recipients=new Set([access.owner_id]);
          if(token.visibility_mode==="controller"&&token.assigned_player_id)recipients.add(token.assigned_player_id);
          if(token.visibility_mode==="selected"&&Array.isArray(token.visible_to_user_ids))token.visible_to_user_ids.forEach(userId=>recipients.add(userId));
          if(token.visibility_mode==="everyone")io.to(campaignRoom(event.map_id)).emit("tabletop:character:removed",{id:token.id,map_id:event.map_id});
          else for(const userId of recipients)if(userId)io.to("tabletop:map:"+event.map_id+":user:"+userId).emit("tabletop:character:removed",{id:token.id,map_id:event.map_id});
          const payload={...token,...moved.rows[0],map_id:target.id,asset_id:token.asset_id,sprite_name:token.sprite_name,file_url:"/api/tabletop/assets/"+token.asset_id+"/file"};
          if(token.visibility_mode==="everyone")io.to(campaignRoom(target.id)).emit("tabletop:character:created",payload);
          else for(const userId of recipients)if(userId)io.to("tabletop:map:"+target.id+":user:"+userId).emit("tabletop:character:created",payload);
        }
        return res.json({success:true,map_id:target.id,token:moved.rows[0]});
      }
      if(event.event_type==="trigger"){
        const characterId=String(req.body?.character_id||"");
        const requiresCharacter=(config.actions||[]).some(action=>action.type==="give_item");
        if(requiresCharacter&&!characterId)return fail(res,400,"Selecione uma ficha para receber o item do trigger.");
        const character=characterId?await canUseCharacter(event.campaign_id,characterId,req.user.id,owner):null;
        if(characterId&&!character)return fail(res,403,"A ficha escolhida não pertence à sua conta.");
        const client=await db.connect();
        try{
          await client.query("BEGIN");
          for(const action of config.actions||[]){
            if(action.type==="message"){
              const io=app.get("io");
              if(io)io.to(campaignRoom(event.map_id)).emit("tabletop:trigger:message",{text:action.message,by:req.user.id});
            }else if(action.type==="door_toggle"){
              const target=await client.query("SELECT * FROM anitos_tabletop_events WHERE id=$1 AND campaign_id=$2 AND event_type IN ('door','window') FOR UPDATE",[action.event_id,event.campaign_id]);
              const door=target.rows[0];
              if(!door)continue;
              if(!(door.config||{}).locked){
                const changed=await client.query("UPDATE anitos_tabletop_events SET config=jsonb_set(config,'{open}',to_jsonb(NOT COALESCE((config->>'open')::boolean,false))),updated_at=now() WHERE id=$1 RETURNING *",[door.id]);
                await emitEvent(door.map_id,changed.rows[0]);
              }
            }else if(action.type==="give_item"&&character){
              await grantItem(client,event.campaign_id,character.id,null,action.item_id,action.quantity);
            }
          }
          await client.query("COMMIT");
        }catch(error){await client.query("ROLLBACK").catch(()=>{});if(error.status)return fail(res,error.status,error.message);throw error;}
        finally{client.release();}
        return res.json({success:true});
      }
      return fail(res,400,"Este evento não possui uma ação executável.");
    }catch(error){
      console.error("[tabletop] Falha ao ativar evento:",error.message);
      return fail(res,500,"Não foi possível executar este evento.");
    }
  });
}

module.exports={registerTabletopInteractionRoutes,normalizeEventConfig,EVENT_TYPES,ITEM_TYPES};
