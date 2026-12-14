const assert=require("node:assert/strict");
const express=require("express");
const {registerTabletopInteractionRoutes,normalizeEventConfig}=require("../tabletop-interaction-routes");

async function main(){
  assert.equal(normalizeEventConfig("door",{open:true,locked:true}),null,"a Door must have a destination map and arrival point");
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
  const db={
    async query(sql,params=[]){
      const q=String(sql).replace(/\s+/g," ").trim();
      if(q.startsWith("SELECT m.*,c.owner_id"))return {rows:params[0]==="map-1"||params[0]==="map-2"?[Object.assign({},map,{id:params[0]})]:[]};
      if(q.startsWith("SELECT c.id,c.owner_id,EXISTS")) {
        const userId=params[1];
        if(userId==="owner-1")return {rows:[{id:"campaign-1",owner_id:"owner-1",is_member:false}]};
        if(userId==="player-1")return {rows:[{id:"campaign-1",owner_id:"owner-1",is_member:true}]};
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
  const server=await new Promise(resolve=>{const listener=app.listen(0,"127.0.0.1",()=>resolve(listener));});
  const base="http://127.0.0.1:"+server.address().port;
  async function request(path,user,body){
    return fetch(base+path,{method:"POST",headers:{"x-user":user,"content-type":"application/json"},body:JSON.stringify(body)});
  }
  try{
    const owner=await request("/api/tabletop/maps/map-1/events","owner-1",{object_id:"door-object",event_type:"door",config:{open:false,locked:true,destination_map_id:"map-2",x:40,y:80}});
    assert.equal(owner.status,201,"campaign owner can configure a door");
    assert.equal((await owner.json()).event.config.locked,true);

    const player=await request("/api/tabletop/maps/map-1/events","player-1",{object_id:"door-object",event_type:"door",config:{open:true,destination_map_id:"map-2",x:40,y:80}});
    assert.equal(player.status,403,"campaign members cannot reconfigure map events");

    const unsafe=await request("/api/tabletop/maps/map-1/events","owner-1",{object_id:"door-object",event_type:"trigger",config:{actions:[{type:"run_code",code:"process.exit()"}]}});
    assert.equal(unsafe.status,400,"triggers reject arbitrary executable code");

    const trigger=await request("/api/tabletop/maps/map-1/events","owner-1",{object_id:"door-object",event_type:"trigger",config:{actions:[{type:"message",message:"Você encontrou uma passagem."},{type:"give_item",item_id:"item-1",quantity:1}]}});
    assert.equal(trigger.status,201,"safe declarative trigger actions can be configured");
    assert.equal(events.at(-1).config.actions.length,2);
    console.log("Tabletop loot and event validation tests passed.");
  }finally{
    await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
