const assert=require("node:assert/strict");
const express=require("express");
const fs=require("node:fs");
const {registerTabletopInteractionRoutes,normalizeEventConfig,withinInteractionRange,publicEvent}=require("../tabletop-interaction-routes");

async function main(){
  assert.equal(normalizeEventConfig("door",{open:true,locked:true}),null,"a Door must have a destination map and arrival point");
  assert.equal(withinInteractionRange({x:0,y:0,width:64,height:64},{x:128,y:0,width:64,height:64},64),true,"adjacent tokens can interact within one grid cell");
  assert.equal(withinInteractionRange({x:0,y:0,width:64,height:64},{x:240,y:0,width:64,height:64},64),false,"distant tokens cannot interact remotely");
  const privateDoor=publicEvent({event_type:"door",config:{open:false,locked:true,destination_map_id:"secret-map",x:400,y:500}});
  assert.deepEqual(privateDoor.config,{open:false,has_destination:true},"players receive only the public door state");
  const privateTrigger=publicEvent({event_type:"trigger",config:{actions:[{type:"give_item",item_id:"secret-item",quantity:1}]}});
  assert.deepEqual(privateTrigger.config,{},"players cannot inspect trigger actions");
  const publicWindow=publicEvent({event_type:"window",config:{preview_map_id:"preview-map",preview_x:10,preview_y:20,preview_width:100,preview_height:80,preview_zoom:1.5,secret_action:"hidden"}});
  assert.deepEqual(publicWindow.config,{preview_map_id:"preview-map",preview_x:10,preview_y:20,preview_width:100,preview_height:80,preview_zoom:1.5},"window previews retain only the fields needed for rendering");
  const routeSource=fs.readFileSync("tabletop-interaction-routes.js","utf8");
  const containerTake=routeSource.slice(routeSource.indexOf('app.post("/api/tabletop/containers/:containerId/take"'),routeSource.indexOf('app.post("/api/tabletop/maps/:mapId/ground-items"'));
  assert.ok(containerTake.indexOf('await client.query("BEGIN")')<containerTake.indexOf("FOR UPDATE OF c"),"the chest lock must be acquired inside a transaction");
  assert.match(containerTake,/characterNearInteraction/,"chest withdrawals must enforce server-side interaction range");
  assert.match(routeSource,/characterNearInteraction\(client,characterId,ground\.map_id/,"ground pickups must enforce server-side interaction range");
  assert.match(routeSource,/withinInteractionRange\(token,/,"door activation must enforce server-side interaction range");
  assert.deepEqual(normalizeEventConfig("door",{open:false,locked:true,destination_map_id:"map-2",x:40,y:80}),{open:false,locked:true,destination_map_id:"map-2",x:40,y:80});
  assert.deepEqual(normalizeEventConfig("window",{preview_map_id:"map-2",preview_x:64,preview_y:96,preview_width:320,preview_height:240,preview_zoom:1.5}),{preview_map_id:"map-2",preview_x:64,preview_y:96,preview_width:320,preview_height:240,preview_zoom:1.5});
  assert.equal(normalizeEventConfig("window",{preview_map_id:"",preview_x:0,preview_y:0,preview_width:320,preview_height:240}),null,"a Window must have a preview map");
  assert.equal(normalizeEventConfig("window",{preview_map_id:"map-2",preview_x:0,preview_y:0,preview_width:0,preview_height:240}),null);
  assert.equal(normalizeEventConfig("teleport",{destination_map_id:"map-2",x:100,y:200}).x,100);
  assert.equal(normalizeEventConfig("teleport",{destination_map_id:"",x:100,y:200}),null);
  assert.equal(normalizeEventConfig("trigger",{actions:[{type:"run_code",code:"alert(1)"}]}),null);
  assert.equal(normalizeEventConfig("trigger",{actions:[{type:"message",message:" "}]}),null);
  assert.deepEqual(normalizeEventConfig("trigger",{actions:[{type:"message",message:"Porta aberta"},{type:"give_item",item_id:"item-1",quantity:2}]}),{
    actions:[{type:"message",message:"Porta aberta"},{type:"give_item",item_id:"item-1",quantity:2}]
  });

  const map={id:"map-1",campaign_id:"campaign-1",owner_id:"owner-1",width:2400,height:1600};
  const object={id:"door-object",map_id:"map-1",asset_id:"asset-1",category:"door",campaign_id:"campaign-1",owner_id:"owner-1"};
  const events=[];
  let transmissionEnabled=true;
  const interactionContainer={id:"container-1",map_id:"map-1",is_locked:true,name:"Baú secreto",x:100,y:100,width:64,height:64,rotation:0};
  const interactionEvent={id:"door-secret",campaign_id:"campaign-1",map_id:"map-1",object_id:"door-object",event_type:"door",config:{open:false,locked:true,destination_map_id:"secret-map",x:800,y:900}};
  let transferEvent={id:"teleport-1",campaign_id:"campaign-1",map_id:"map-1",event_type:"teleport",config:{destination_map_id:"map-2",x:300,y:300},object_x:100,object_y:100,object_width:64,object_height:64,object_rotation:0,grid_size:64};
  let transferToken={id:"token-1",campaign_id:"campaign-1",map_id:"map-1",sprite_id:"sprite-1",asset_id:"asset-1",assigned_player_id:"player-1",width:64,height:64,rotation:0,visibility_mode:"everyone",visible_to_user_ids:[],x:100,y:100};
  let destinationMap={id:"map-2",width:1000,height:800};
  let destinationObstacles=[],destinationBlockers=[];
  const socketEvents=[];
  const io={to(room){return {emit(name,payload){socketEvents.push({room,name,payload});}};}};
  const db={
    async query(sql,params=[]){
      const q=String(sql).replace(/\s+/g," ").trim();
      if(q.startsWith("SELECT c.*,o.x,o.y,o.width,o.height,o.rotation FROM anitos_tabletop_loot_containers"))return {rows:[interactionContainer]};
      if(q.startsWith("SELECT gi.*,o.x,o.y,o.width,o.height,o.rotation,i.name"))return {rows:[]};
      if(q.startsWith("SELECT * FROM anitos_tabletop_events WHERE map_id"))return {rows:[interactionEvent]};
      if(q.startsWith("SELECT id,name,description,item_type,stackable,max_stack FROM anitos_tabletop_items"))return {rows:[{id:"item-1",name:"Chave mestra",description:"Segredo",item_type:"key",stackable:false,max_stack:1}]};
      if(q.startsWith("SELECT id,name,assigned_player_id FROM anitos_characters"))return {rows:[{id:"character-1",name:"Personagem",assigned_player_id:"player-1"}]};
      if(q.startsWith("SELECT ci.container_id,ci.item_id,ci.quantity,i.name"))return {rows:params[1]?[{container_id:"container-1",item_id:"item-1",quantity:1,name:"Chave mestra",description:"Segredo",item_type:"key"}]:[]};
      if(q.startsWith("SELECT inv.character_id,ii.item_id,ii.quantity,i.name"))return {rows:[]};
      if(q.startsWith("SELECT e.*,m.width AS map_width"))return {rows:[transferEvent]};
      if(q.startsWith("SELECT t.*,s.asset_id,s.name AS sprite_name"))return {rows:params[0]===transferToken.id&&params[1]===transferToken.map_id?[transferToken]:[]};
      if(q.startsWith("SELECT id,width,height FROM anitos_tabletop_maps"))return {rows:destinationMap&&params[0]===destinationMap.id?[destinationMap]:[]};
      if(q.startsWith("SELECT o.x,o.y,o.width,o.height,o.rotation,a.category"))return {rows:destinationObstacles};
      if(q.startsWith("SELECT x,y,width,height,rotation FROM anitos_tabletop_tokens"))return {rows:destinationBlockers};
      if(q.startsWith("UPDATE anitos_tabletop_tokens SET map_id=$2")){transferToken={...transferToken,map_id:params[1],x:params[2],y:params[3]};return {rows:[transferToken]};}
      if(q.startsWith("SELECT m.*,c.owner_id"))return {rows:params[0]==="map-1"||params[0]==="map-2"?[Object.assign({},map,{id:params[0]})]:[]};
      if(q.startsWith("SELECT c.id,c.owner_id,EXISTS")) {
        const userId=params[1];
        if(userId==="owner-1")return {rows:[{id:"campaign-1",owner_id:"owner-1",tabletop_transmission_enabled:transmissionEnabled,is_member:false}]};
        if(userId==="player-1"||userId==="player-2")return {rows:[{id:"campaign-1",owner_id:"owner-1",tabletop_transmission_enabled:transmissionEnabled,is_member:true}]};
        return {rows:[]};
      }
      if(q.startsWith("SELECT o.id,o.map_id,o.asset_id"))return {rows:[object]};
      if(q.startsWith("SELECT id FROM anitos_tabletop_items"))return {rows:[{id:"item-1"}]};
      if(q.startsWith("SELECT id FROM anitos_tabletop_events"))return {rows:[{id:"door-event"}]};
      if(q.startsWith("INSERT INTO anitos_tabletop_events")){
        const row={id:"event-"+(events.length+1),campaign_id:"campaign-1",map_id:"map-1",object_id:params[3],event_type:params[4],config:JSON.parse(params[5])};
        events.push(row);return {rows:[row]};
      }
      throw new Error("Unexpected query: "+q);
    }
  };
  const app=express();app.use(express.json());
  const requireAuth=(req,_res,next)=>{req.user={id:req.get("x-user")||"owner-1"};next();};
  registerTabletopInteractionRoutes(app,express,db,requireAuth);
  app.set("io",io);
  const server=await new Promise(resolve=>{const listener=app.listen(0,"127.0.0.1",()=>resolve(listener));});
  const base="http://127.0.0.1:"+server.address().port;
  async function request(path,user,body){
    return fetch(base+path,{method:"POST",headers:{"x-user":user,"content-type":"application/json"},body:JSON.stringify(body)});
  }
  try{
    const owner=await request("/api/tabletop/maps/map-1/events","owner-1",{object_id:"door-object",event_type:"door",config:{open:false,locked:true,destination_map_id:"map-2",x:40,y:80}});
    assert.equal(owner.status,201,"campaign owner can configure a door");
    assert.equal((await owner.json()).event.config.locked,true);

    transmissionEnabled=false;
    const hiddenInteractions=await fetch(base+"/api/tabletop/maps/map-1/interactions",{headers:{"x-user":"player-1"}});
    assert.equal(hiddenInteractions.status,404,"participants cannot read tabletop interactions while transmission is off");
    transmissionEnabled=true;

    const playerInteractions=await fetch(base+"/api/tabletop/maps/map-1/interactions",{headers:{"x-user":"player-1"}});
    assert.equal(playerInteractions.status,200);
    const playerInteractionData=await playerInteractions.json();
    assert.deepEqual(playerInteractionData.events[0].config,{open:false,has_destination:true},"players must not receive door destination or lock configuration");
    assert.equal(playerInteractionData.containers[0].items.length,0,"locked chest contents stay hidden from players");
    assert.equal(playerInteractionData.items.length,0,"the full item catalog stays private to the Master");
    assert.equal(Object.keys(playerInteractionData).filter(key=>key==="groundItems").length,1,"the interactions response exposes groundItems only once");
    const ownerInteractions=await fetch(base+"/api/tabletop/maps/map-1/interactions",{headers:{"x-user":"owner-1"}});
    const ownerInteractionData=await ownerInteractions.json();
    assert.equal(ownerInteractionData.events[0].config.destination_map_id,"secret-map","the Master retains complete event configuration");
    assert.equal(ownerInteractionData.containers[0].items[0].name,"Chave mestra","the Master retains chest contents");
    assert.equal(ownerInteractionData.items.length,1,"the Master retains the item catalog");

    const player=await request("/api/tabletop/maps/map-1/events","player-1",{object_id:"door-object",event_type:"door",config:{open:true,destination_map_id:"map-2",x:40,y:80}});
    assert.equal(player.status,403,"campaign members cannot reconfigure map events");

    const unsafe=await request("/api/tabletop/maps/map-1/events","owner-1",{object_id:"door-object",event_type:"trigger",config:{actions:[{type:"run_code",code:"process.exit()"}]}});
    assert.equal(unsafe.status,400,"triggers reject arbitrary executable code");

    const trigger=await request("/api/tabletop/maps/map-1/events","owner-1",{object_id:"door-object",event_type:"trigger",config:{actions:[{type:"message",message:"Você encontrou uma passagem."},{type:"give_item",item_id:"item-1",quantity:1}]}});
    assert.equal(trigger.status,201,"safe declarative trigger actions can be configured");
    assert.equal(events.at(-1).config.actions.length,2);

    async function activate(user="player-1"){
      return fetch(base+"/api/tabletop/events/teleport-1/activate",{method:"POST",headers:{"x-user":user,"content-type":"application/json"},body:JSON.stringify({token_id:"token-1"})});
    }
    transferEvent={...transferEvent,event_type:"teleport",config:{destination_map_id:"map-2",x:300,y:300}};
    const unassigned=await activate("player-2");
    assert.equal(unassigned.status,403,"a campaign member cannot transfer a character assigned to another player");
    const outsider=await activate("outsider-1");
    assert.equal(outsider.status,404,"users outside the campaign cannot activate a character transfer");
    transferToken={...transferToken,x:900,y:700};
    const distant=await activate("player-1");
    assert.equal(distant.status,409,"an assigned player cannot activate a remote interaction from far away");
    transferToken={...transferToken,x:100,y:100};

    destinationMap=null;
    const missingDestination=await activate("owner-1");
    assert.equal(missingDestination.status,400,"transfer rejects a destination map outside or absent from the campaign");
    destinationMap={id:"map-2",width:1000,height:800};

    transferEvent={...transferEvent,config:{destination_map_id:"map-2",x:10,y:10}};
    const outOfBounds=await activate("owner-1");
    assert.equal(outOfBounds.status,400,"transfer rejects arrival coordinates that cannot contain the character");

    transferEvent={...transferEvent,config:{destination_map_id:"map-2",x:300,y:300}};
    destinationObstacles=[{x:300,y:300,width:100,height:100,rotation:0,category:"wall"}];
    const wallBlocked=await activate("owner-1");
    assert.equal(wallBlocked.status,409,"transfer rejects an arrival point overlapping a wall");
    destinationObstacles=[];

    destinationBlockers=[{x:300,y:300,width:64,height:64,rotation:0}];
    const tokenBlocked=await activate("owner-1");
    assert.equal(tokenBlocked.status,409,"transfer rejects an arrival point occupied by a blocking character");
    destinationBlockers=[];

    const transfer=await activate("player-1");
    assert.equal(transfer.status,200,"the assigned player can transfer their own character");
    const transferred=await transfer.json();
    assert.equal(transferred.map_id,"map-2");
    assert.equal(transferred.token.map_id,"map-2");
    assert.equal(transferred.token.x,300);
    assert.ok(socketEvents.some(entry=>entry.room==="tabletop:map:map-1:all"&&entry.name==="tabletop:character:removed"),"the source map receives the character removal event");
    assert.ok(socketEvents.some(entry=>entry.room==="tabletop:map:map-2:all"&&entry.name==="tabletop:character:created"),"the destination map receives the character creation event");

    socketEvents.length=0;
    transferToken={...transferToken,map_id:"map-1",visibility_mode:"controller"};
    const privateTransfer=await activate("owner-1");
    assert.equal(privateTransfer.status,200,"the Master can transfer a character with restricted visibility");
    assert.ok(socketEvents.every(entry=>entry.room.endsWith(":user:owner-1")||entry.room.endsWith(":user:player-1")),"restricted transfer events are sent only to the Master and assigned player");
    assert.ok(!socketEvents.some(entry=>entry.room==="tabletop:map:map-1:all"||entry.room==="tabletop:map:map-2:all"),"restricted transfer does not leak into public map rooms");

    console.log("Tabletop loot, event and cross-map character transfer tests passed.");
  }finally{
    await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
