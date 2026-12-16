"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const express=require("express");
const {registerTabletopRoutes}=require("../tabletop-routes");

async function main(){
  const client=fs.readFileSync("public/tabletop.js","utf8");
  const route=fs.readFileSync("tabletop-routes.js","utf8");
  const migration=fs.readFileSync("migrations/20261216000100_tabletop_map_operation_recovery.sql","utf8");
  assert.match(client,/pendingMovementStorageKey/,"pending movement journal is scoped to the campaign");
  assert.match(client,/window\.localStorage\.setItem/,"pending operations are persisted before network transmission");
  assert.match(client,/storePendingMovementOperation\(operation\)[\s\S]*?await api\(/,"the client records a movement before sending it");
  assert.match(client,/recoverPendingMapMovements\(mapId\)/,"reconnection replays pending operations after loading the authoritative map snapshot");
  assert.match(client,/operation\.actor_id!==state\.userId\|\|operation\.map_id!==mapId/,"pending operations are never replayed under another user or map");
  assert.match(client,/removePendingMovementOperation\(operation\.operation_id\)/,"confirmed or definitively rejected operations are removed from the journal");
  assert.match(route,/pg_advisory_xact_lock/,"concurrent retries of one operation are serialized");
  assert.match(route,/request_hash/,"the server binds an idempotency key to the exact movement payload");
  assert.match(route,/replayed:true/,"committed operations return their stored result on retry");
  assert.ok(migration.includes("PRIMARY KEY (actor_id, operation_id)"),"the durable operation journal has a unique actor-scoped key");

  const objects=[
    {id:"object-1",map_id:"map-1",layer_id:"layer-1",x:100,y:100,revision:1},
    {id:"object-2",map_id:"map-1",layer_id:"layer-1",x:200,y:200,revision:1}
  ];
  const layers=[{id:"layer-1",map_id:"map-1",locked:false}];
  const operations=new Map(),events=[];
  const clone=value=>JSON.parse(JSON.stringify(value));
  const db={
    async query(sql){
      const q=String(sql).replace(/\s+/g," ").trim();
      if(q.startsWith("SELECT m.*,c.owner_id FROM anitos_tabletop_maps"))return {rows:[{id:"map-1",campaign_id:"campaign-1",owner_id:"owner-1"}]};
      if(q.startsWith("SELECT c.owner_id,c.title,EXISTS"))return {rows:[{owner_id:"owner-1",title:"Campaign",is_member:false}]};
      throw new Error("Unexpected pool query: "+q);
    },
    async connect(){
      let inTransaction=false;
      return {
        async query(sql,params=[]){
          const q=String(sql).replace(/\s+/g," ").trim();
          if(q==="BEGIN"){inTransaction=true;return {rows:[]};}
          if(q==="COMMIT"){inTransaction=false;return {rows:[]};}
          if(q==="ROLLBACK"){inTransaction=false;return {rows:[]};}
          if(q.startsWith("SELECT pg_advisory_xact_lock"))return {rows:[{}]};
          if(q.startsWith("SELECT map_id,operation_type,request_hash,result FROM anitos_tabletop_map_operations")){
            const record=operations.get(params[0]+":"+params[1]);
            return {rows:record?[clone(record)]:[]};
          }
          if(q.startsWith("SELECT o.id,o.map_id,o.layer_id,o.x,o.y,o.revision,l.locked")){
            assert.equal(inTransaction,true,"movement reads happen inside a transaction");
            return {rows:objects.filter(object=>params[1].includes(object.id)).map(object=>Object.assign(clone(object),{locked:layers.find(layer=>layer.id===object.layer_id)?.locked??true}))};
          }
          if(q.startsWith("UPDATE anitos_tabletop_map_objects SET x=")){
            assert.equal(inTransaction,true,"movement writes happen inside the transaction");
            const [x,y,id,mapId,revision]=params;
            const object=objects.find(item=>item.id===id&&item.map_id===mapId&&item.revision===revision);
            if(!object)return {rows:[]};
            object.x=x;object.y=y;object.revision++;
            return {rows:[clone(object)]};
          }
          if(q.startsWith("INSERT INTO anitos_tabletop_map_operations")){
            operations.set(params[0]+":"+params[1],{map_id:params[2],operation_type:params[3],request_hash:params[4],result:JSON.parse(params[5])});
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
  const operationId="11111111-1111-4111-8111-111111111111";
  async function move(moves,id=operationId){
    const response=await fetch(base+"/api/tabletop/maps/map-1/objects/movement",{
      method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({operation_id:id,moves})
    });
    return {status:response.status,body:await response.json()};
  }
  try{
    const payload=[
      {id:"object-1",expected_revision:1,x:320,y:384},
      {id:"object-2",expected_revision:1,x:448,y:512}
    ];
    const first=await move(payload);
    assert.equal(first.status,200,"a valid batch movement succeeds");
    assert.equal(operations.size,1,"the committed operation is durably recorded");
    assert.deepEqual(objects.map(item=>item.revision),[2,2],"both object revisions advance once");
    assert.equal(events.length,1,"the initial operation emits one map event");

    const replay=await move(payload);
    assert.equal(replay.status,200,"retrying after a lost response returns success");
    assert.equal(replay.body.replayed,true,"the server identifies the replay");
    assert.deepEqual(objects.map(item=>item.revision),[2,2],"a replay never applies movement twice");
    assert.equal(events.length,1,"a replay never emits a duplicate map event");

    const mismatch=await move([{id:"object-1",expected_revision:1,x:999,y:999}]);
    assert.equal(mismatch.status,409,"an operation key cannot be reused for a different payload");
    assert.deepEqual(objects.map(item=>item.revision),[2,2],"mismatched replay cannot change the map");

    const missing=await move(payload,"");
    assert.equal(missing.status,400,"the server requires a valid idempotency key");

    const stale=await move([{id:"object-1",expected_revision:1,x:700,y:700}],"22222222-2222-4222-8222-222222222222");
    assert.equal(stale.status,409,"a new stale operation is rejected rather than overwriting authoritative state");
    assert.deepEqual(objects.map(item=>item.revision),[2,2],"stale recovery cannot change object revisions");
    console.log("Tabletop pending operation recovery tests passed.");
  }finally{
    await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
