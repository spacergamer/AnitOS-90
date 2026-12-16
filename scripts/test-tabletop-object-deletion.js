"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const express=require("express");
const {registerTabletopRoutes}=require("../tabletop-routes");

async function main(){
  const clientSource=fs.readFileSync("public/tabletop.js","utf8");
  const deleteLines=clientSource.split("\n").filter(line=>line.includes('/api/tabletop/objects/')&&line.includes('method:"DELETE"'));
  assert.equal(deleteLines.length,2,"both ordinary object deletion flows must be covered");
  for(const line of deleteLines){
    assert.match(line,/expected_revision:\s*object\.revision/,"object deletion must carry the revision visible to the client");
    assert.match(line,/operation_id:\s*crypto\.randomUUID\(\)/,"object deletion must carry a unique operation ID");
  }

  let live={id:"object-1",map_id:"map-1",campaign_id:"campaign-1",revision:2,asset_id:"asset-1",x:100,y:120,width:64,height:64};
  const operations=[];
  const events=[];
  const db={
    async query(sql,params=[]){
      const q=String(sql).replace(/\s+/g," ").trim();
      if(q.startsWith("SELECT c.owner_id,c.title,EXISTS"))return {rows:[{owner_id:"owner-1",title:"Campaign",is_member:false}]};
      if(q.startsWith("SELECT o.*,a.name AS asset_name,a.category AS asset_category,a.shape AS asset_shape FROM anitos_tabletop_map_objects"))return {rows:live?[Object.assign({},live,{asset_name:"Ground",asset_category:"ground",asset_shape:"square"})]:[]};
      throw new Error("Unexpected database query: "+q);
    },
    async connect(){
      return {
        async query(sql,params=[]){
          const q=String(sql).replace(/\s+/g," ").trim();
          if(["BEGIN","COMMIT","ROLLBACK"].includes(q))return {rows:[]};
          if(q.startsWith("SELECT operation_id,object_id,map_id,expected_revision,result FROM anitos_tabletop_object_operations"))return {rows:operations.filter(item=>item.actor_id===params[0]&&item.operation_id===params[1]).map(item=>Object.assign({},item))};
          if(q.startsWith("SELECT object_id,expected_revision,result FROM anitos_tabletop_object_operations"))return {rows:operations.filter(item=>item.actor_id===params[0]&&item.operation_id===params[1])};
          if(q.startsWith("SELECT o.id,o.map_id,o.revision,m.campaign_id FROM anitos_tabletop_map_objects"))return {rows:live?[Object.assign({},live)]:[]};
          if(q.startsWith("DELETE FROM anitos_tabletop_map_objects WHERE id=$1 AND revision=$2 RETURNING id")){
            if(!live||live.id!==params[0]||live.revision!==params[1])return {rows:[]};
            live=null;return {rows:[{id:params[0]}]};
          }
          if(q.startsWith("INSERT INTO anitos_tabletop_object_operations")){
            operations.push({actor_id:params[0],operation_id:params[1],map_id:params[2],object_id:params[3],expected_revision:params[4],result:JSON.parse(params[5])});
            return {rows:[]};
          }
          throw new Error("Unexpected transaction query: "+q);
        },
        release(){}
      };
    }
  };
  const app=express();app.use(express.json());
  app.set("io",{to(room){return {emit(event,payload){events.push({room,event,payload});}};}});
  const requireAuth=(req,res,next)=>{req.user={id:"owner-1"};next();};
  registerTabletopRoutes(app,express,db,requireAuth);
  const server=await new Promise(resolve=>{const listener=app.listen(0,"127.0.0.1",()=>resolve(listener));});
  const base="http://127.0.0.1:"+server.address().port;
  const op="11111111-1111-4111-8111-111111111111";
  async function remove(objectId,expectedRevision,operationId=op){
    const response=await fetch(base+"/api/tabletop/objects/"+objectId,{method:"DELETE",headers:{"content-type":"application/json"},body:JSON.stringify({expected_revision:expectedRevision,operation_id:operationId})});
    return {status:response.status,body:await response.json()};
  }
  try{
    const missing=await remove("object-1",undefined,"");
    assert.equal(missing.status,400,"deletion must require a unique operation ID");
    const stale=await remove("object-1",1);
    assert.equal(stale.status,409,"a stale deletion must not remove a newer object revision");
    assert.equal(stale.body.current_object.revision,2,"the conflict must return the authoritative object revision");
    assert.ok(live,"stale deletion must leave the object intact");
    assert.equal(events.length,0,"rejected deletion must not broadcast a change");

    const deleted=await remove("object-1",2);
    assert.equal(deleted.status,200,"the current revision can be deleted");
    assert.equal(deleted.body.deleted,true);
    assert.equal(live,null,"successful deletion removes the object");
    assert.equal(operations.length,1,"successful deletion stores one durable idempotency record");

    const replay=await remove("object-1",2);
    assert.equal(replay.status,200,"retrying the same operation must be accepted");
    assert.equal(replay.body.replayed,true,"the retry must be identified as a replay");
    const mismatchedReplay=await remove("object-1",1);
    assert.equal(mismatchedReplay.status,409,"an idempotency key cannot be replayed with a different expected revision");
    assert.equal(operations.length,1,"replay must not create another operation record");
    assert.equal(events.length,1,"replay must not emit a duplicate map-change event");

    const reused=await remove("different-object",2);
    assert.equal(reused.status,409,"an operation ID cannot be reused for a different object");
    const unknown=await remove("object-1",2,"22222222-2222-4222-8222-222222222222");
    assert.equal(unknown.status,404,"a new operation cannot pretend an already-deleted object was deleted");
    console.log("Tabletop revision-safe and idempotent object deletion tests passed.");
  }finally{
    await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
