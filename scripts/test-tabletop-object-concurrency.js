"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const express=require("express");
const {registerTabletopRoutes}=require("../tabletop-routes");

async function main(){
  const client=fs.readFileSync("public/tabletop.js","utf8");
  const objectPatchLines=client.split("\n").filter(line=>line.includes("/api/tabletop/objects/")&&line.includes('method:"PATCH"'));
  assert.ok(objectPatchLines.length>=6,"all object update flows must remain covered by revision checks");
  assert.ok(objectPatchLines.every(line=>line.includes("expected_revision:")),"every object PATCH request must send its known revision");
  assert.match(client,/expected_revision:Number\(move\.object\.revision\)/,"the atomic movement batch sends each object's known revision as a numeric revision");
  assert.match(client,/payload\.current_object[\s\S]*?Object\.assign\(existing,current\)/,"the client must apply the authoritative object returned by a conflict");
  assert.match(client,/await loadMapAgain\(\);\s*toast\("Não foi possível mover a seleção/,"partial multi-object moves must reconcile from the server instead of replaying an old snapshot");
  assert.match(client,/if\(error\.status===409\)await loadMapAgain\(\);[\s\S]*?else\{drag\.object\.x=drag\.originX/,"drag conflicts reload authoritative state instead of overwriting it with stale coordinates");
  const map={id:"map-1",campaign_id:"campaign-1",owner_id:"owner-1",grid_size:64,width:2400,height:1600};
  const live={id:"object-1",map_id:"map-1",campaign_id:"campaign-1",asset_id:"asset-1",layer_id:"layer-1",asset_category:"ground",asset_name:"Ground",asset_shape:"square",x:100,y:100,width:64,height:64,rotation:0,z_index:0,metadata:{},revision:1};
  const events=[];
  const db={
    async query(sql,params=[]){
      const q=String(sql).replace(/\s+/g," ").trim();
      if(q.startsWith("SELECT o.*,m.campaign_id,m.grid_size,m.width AS map_width"))return {rows:[Object.assign({},live,{metadata:Object.assign({},live.metadata),owner_id:"owner-1"})]};
      if(q.startsWith("SELECT c.owner_id,c.title,EXISTS"))return {rows:[{owner_id:"owner-1",title:"Campaign",is_member:false}]};
      if(q.startsWith("UPDATE anitos_tabletop_map_objects SET")){
        const expected=Number(params[params.length-1]);
        if(live.revision!==expected)return {rows:[]};
        const set=q.slice(q.indexOf(" SET ")+5,q.indexOf(" WHERE "));
        const match=set.match(/x=\$(\d+)/);
        if(match)live.x=Number(params[Number(match[1])-1]);
        live.revision++;
        return {rows:[Object.assign({},live)]};
      }
      throw new Error("Unexpected query: "+q);
    }
  };
  const app=express();app.use(express.json());
  app.set("io",{to(room){return {emit(event,payload){events.push({room,event,payload});}};}});
  const requireAuth=(req,res,next)=>{req.user={id:"owner-1"};next();};
  registerTabletopRoutes(app,express,db,requireAuth);
  const server=await new Promise(resolve=>{const listener=app.listen(0,"127.0.0.1",()=>resolve(listener));});
  const base="http://127.0.0.1:"+server.address().port;
  async function update(x,revision=1){
    const response=await fetch(base+"/api/tabletop/objects/object-1",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({expected_revision:revision,x})});
    return {status:response.status,body:await response.json()};
  }
  try{
    const missing=await fetch(base+"/api/tabletop/objects/object-1",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({x:120})});
    assert.equal(missing.status,400,"object updates require an explicit expected revision");
    const outcomes=await Promise.all([update(140),update(180)]);
    assert.equal(outcomes.filter(item=>item.status===200).length,1,"only one concurrent write based on revision 1 can commit");
    assert.equal(outcomes.filter(item=>item.status===409).length,1,"the competing stale write receives a conflict");
    const conflict=outcomes.find(item=>item.status===409);
    assert.equal(conflict.body.current_object.revision,2,"the conflict returns the authoritative object revision");
    assert.equal(conflict.body.current_object.x,live.x,"the conflict returns the persisted object state");
    assert.equal(live.revision,2,"a successful update increments the revision exactly once");
    assert.equal(events.filter(item=>item.event==="tabletop:map:changed"&&item.payload.kind==="objects").length,1,"only committed changes emit map notifications");
    const stale=await update(220,1);
    assert.equal(stale.status,409,"a later stale retry cannot overwrite the current object");
    assert.equal(live.revision,2,"rejected stale updates do not increment the revision");
    console.log("Tabletop object revision and concurrent update tests passed.");
  }finally{
    await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});