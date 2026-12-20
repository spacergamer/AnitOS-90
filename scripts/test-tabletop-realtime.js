const assert=require("node:assert/strict");
const fs=require("node:fs");
const express=require("express");
const {registerTabletopRoutes}=require("../tabletop-routes");

async function main(){
  const events=[];
  const map={id:"map-1",campaign_id:"campaign-1",owner_id:"owner-1",name:"Mapa de teste",width:2400,height:1600,grid_size:64,camera_mode:"individual"};
  const object={id:"object-1",map_id:"map-1",campaign_id:"campaign-1",asset_id:"asset-1",layer_id:"layer-1",asset_category:"ground",grid_size:64,map_width:2400,map_height:1600,x:100,y:120,width:64,height:64,rotation:0,z_index:0,revision:1};
  const operations=[];
  const db={
    async query(sql,params=[]){
      const q=String(sql).replace(/\s+/g," ").trim();
      if(q.startsWith("SELECT c.owner_id,c.title,EXISTS"))return {rows:[{owner_id:"owner-1",title:"Campanha de teste",is_member:false}]};
      if(q.startsWith("SELECT m.*,c.owner_id FROM anitos_tabletop_maps"))return {rows:[map]};
      if(q.startsWith("SELECT id,category FROM anitos_tabletop_assets"))return {rows:[{id:"asset-1",category:"ground"}]};
      if(q.startsWith("SELECT id,category,locked FROM anitos_tabletop_layers"))return {rows:[{id:"layer-1",category:"ground",locked:false}]};
      if(q.startsWith("WITH replaced AS (DELETE FROM anitos_tabletop_map_objects")||q.startsWith("WITH incoming(id,map_id,layer_id,asset_id,x,y,width,height,rotation,z_index,created_by) AS (VALUES ")||q.startsWith("INSERT INTO anitos_tabletop_map_objects"))return {rows:[object]};
      if(q.startsWith("SELECT o.*,m.campaign_id,m.grid_size,m.width AS map_width,m.height AS map_height,c.owner_id,a.category AS asset_category"))return {rows:[Object.assign({},object,{revision:1,asset_name:"Ground",asset_shape:"square"})]};
      if(q.startsWith("UPDATE anitos_tabletop_map_objects SET")){object.x=150;object.revision=2;return {rows:[Object.assign({},object)]};}
      if(q.startsWith("SELECT o.id,o.map_id,m.campaign_id FROM anitos_tabletop_map_objects"))return {rows:[{id:object.id,map_id:object.map_id,campaign_id:object.campaign_id}]};

      if(q.startsWith("UPDATE anitos_tabletop_maps SET"))return {rows:[Object.assign({},map,{name:params[0]})]};
      if(q.startsWith("DELETE FROM anitos_tabletop_maps"))return {rows:[]};
      throw new Error("Unexpected query: "+q);
    },
    async connect(){
      return {
        async query(sql,params=[]){
          const q=String(sql).replace(/\s+/g," ").trim();
          if(["BEGIN","COMMIT","ROLLBACK"].includes(q))return {rows:[]};
          if(q.startsWith("SELECT operation_id,object_id,map_id,expected_revision,result FROM anitos_tabletop_object_operations"))return {rows:operations.filter(item=>item.actor_id===params[0]&&item.operation_id===params[1])};
          if(q.startsWith("SELECT o.id,o.map_id,o.revision,m.campaign_id FROM anitos_tabletop_map_objects"))return {rows:[object]};
          if(q.startsWith("DELETE FROM anitos_tabletop_map_objects WHERE id=$1 AND revision=$2 RETURNING id"))return {rows:[{id:object.id}]};
          if(q.startsWith("INSERT INTO anitos_tabletop_object_operations")){operations.push({actor_id:params[0],operation_id:params[1],map_id:params[2],object_id:params[3],expected_revision:params[4],result:JSON.parse(params[5])});return {rows:[]};}
          if(q.startsWith("INSERT INTO anitos_tabletop_maps"))return {rows:[map]};
          if(q.startsWith("INSERT INTO anitos_tabletop_layers"))return {rows:[]};
          throw new Error("Unexpected transaction query: "+q);
        },
        release(){}
      };
    }
  };
  const app=express();
  app.use(express.json());
  app.set("io",{to(room){return {emit(event,payload){events.push({room,event,payload});}};}});
  const requireAuth=(req,_res,next)=>{req.user={id:"owner-1"};next();};
  registerTabletopRoutes(app,express,db,requireAuth);
  const server=await new Promise(resolve=>{const listener=app.listen(0,"127.0.0.1",()=>resolve(listener));});
  const base="http://127.0.0.1:"+server.address().port;
  async function request(path,method="GET",body){
    return fetch(base+path,{method,headers:body===undefined?{}:{"content-type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});
  }
  try{
    const createdMap=await request("/api/campaigns/campaign-1/tabletop/maps","POST",{name:"Mapa de teste"});
    assert.equal(createdMap.status,201);
    assert.ok(events.some(x=>x.room==="tabletop:campaign:campaign-1"&&x.event==="tabletop:campaign:changed"&&x.payload.kind==="maps"),"new maps notify every authorized campaign participant");

    const updatedMap=await request("/api/tabletop/maps/map-1","PATCH",{name:"Mapa atualizado"});
    assert.equal(updatedMap.status,200);
    assert.ok(events.some(x=>x.room==="tabletop:map:map-1:all"&&x.event==="tabletop:map:changed"&&x.payload.kind==="map"),"map settings are broadcast to connected participants");

    const createdObject=await request("/api/tabletop/maps/map-1/objects","POST",{asset_id:"asset-1",layer_id:"layer-1",x:100,y:120,width:64,height:64});
    assert.equal(createdObject.status,201);
    assert.ok(events.some(x=>x.room==="tabletop:map:map-1:all"&&x.event==="tabletop:map:changed"&&x.payload.kind==="objects"),"new map objects are broadcast");

    const updatedObject=await request("/api/tabletop/objects/object-1","PATCH",{x:150,expected_revision:1});
    assert.equal(updatedObject.status,200);
    assert.equal(events.filter(x=>x.event==="tabletop:map:changed"&&x.payload.kind==="objects").length,2,"object movement broadcasts persisted changes");

    const deletedObject=await request("/api/tabletop/objects/object-1","DELETE",{expected_revision:2,operation_id:"11111111-1111-4111-8111-111111111111"});
    assert.equal(deletedObject.status,200);
    assert.equal(events.filter(x=>x.event==="tabletop:map:changed"&&x.payload.kind==="objects").length,3,"object deletion broadcasts persisted changes");
    assert.equal(operations.length,1,"the deletion operation is persisted exactly once");
    assert.equal(operations[0].expected_revision,2,"the deletion ledger records the removed revision");

    const deletedMap=await request("/api/tabletop/maps/map-1","DELETE");
    assert.equal(deletedMap.status,200);
    assert.ok(events.some(x=>x.event==="tabletop:map:changed"&&x.payload.kind==="deleted"),"map deletion notifies clients still connected to that map");
    assert.equal(events.filter(x=>x.room==="tabletop:campaign:campaign-1"&&x.event==="tabletop:campaign:changed"&&x.payload.kind==="maps").length,2,"map creation and deletion update the campaign map list");

    const socket=fs.readFileSync("server.js","utf8");
    const presenceSocket=fs.readFileSync("tabletop-presence-socket.js","utf8");
    const client=fs.readFileSync("public/tabletop.js","utf8");
    const interactions=fs.readFileSync("public/tabletop-interactions.js","utf8");
    const audio=fs.readFileSync("public/tabletop-audio.js","utf8");
    const roomClient=fs.readFileSync("public/room-client.js","utf8");
    assert.match(socket,/attachTabletopPresenceHandlers\(s/);
    assert.match(presenceSocket,/socket\.on\("tabletop:campaign:join"/);
    assert.match(presenceSocket,/canAccessCampaign\(socket\.data\.userId,\s*campaignId\)/);
    assert.match(client,/socket\.on\("tabletop:campaign:changed"/);
    assert.match(client,/socket\.on\("tabletop:map:changed"/);
    assert.match(client,/function scheduleCampaignRefreshRetry\(refreshCharacters=false,silent=false\)/,"transient HTTP failures have a retry path while Socket.IO remains connected");
    assert.match(client,/if\(socket\?\.connected\)void refreshCampaignData\(refreshCharacters,silent\)/,"the retry refreshes authoritative campaign/map state over HTTP while preserving silent fallback mode");
    assert.match(client,/socket\.on\("connect",[\s\S]*?recoverRealtimeSession\(\)/,"every new Socket.IO connection starts an explicit recovery cycle");
    assert.match(interactions,/anitope:tabletop:sync/,"interactions refresh after reconnect");
    assert.match(audio,/anitope:tabletop:sync/,"audio playback state refreshes after reconnect");
    assert.match(roomClient,/classList\.contains\("active"\)\)refreshCampaignSheet\(\)\},5000/,"campaign sheet polling is throttled and only runs while its tab is open");
    assert.doesNotMatch(roomClient,/refreshCampaignSheet\(\)\},100\)/,"the 100ms polling loop is removed");

    console.log("Tabletop realtime, reconnection and Dice Rooms polling tests passed.");
  }finally{
    await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
