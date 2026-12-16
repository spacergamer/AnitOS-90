"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const express=require("express");
const {registerTabletopRoutes}=require("../tabletop-routes");

async function main(){
  const client=fs.readFileSync("public/tabletop.js","utf8");
  const route=fs.readFileSync("tabletop-routes.js","utf8");
  assert.match(client,/async function persistObjectMovement\(moves\)/,"object movements use one shared persistence path");
  assert.match(client,/objects\/movement/,"the client calls the atomic movement endpoint");
  assert.match(client,/persistObjectMovement\(updates\)/,"multi-selection movement is submitted as one batch");
  assert.match(client,/moves:moves\.map\(/,"the shared movement helper sends revisions and target coordinates");
  assert.match(route,/AND EXISTS\(SELECT 1 FROM anitos_tabletop_layers l WHERE l\.id=\$" \+ layerIdParameter/,"ordinary object edits also reject locked layers");
  assert.match(client,/if\(error\.status===409\)await loadMapAgain\(\)/,"stale movement conflicts reload authoritative map state");
  assert.match(client,/pointercancel[\s\S]*?drag\.object\.x=drag\.originX/,"cancelled drags restore their preview position");
  assert.match(route,/rotatedBounds\(Object\.assign\(\{\},object,\{x:move\.x,y:move\.y\}\)\)/,"the server validates rotated tile bounds before persisting movement");
  assert.match(route,/O tile precisa permanecer dentro dos limites do mapa/,"out-of-map movement is rejected");

  const objects=[
    {id:"object-1",map_id:"map-1",layer_id:"layer-1",x:100,y:100,width:64,height:64,rotation:0,revision:1},
    {id:"object-2",map_id:"map-1",layer_id:"layer-1",x:200,y:200,width:64,height:64,rotation:0,revision:1}
  ];
  const layers=[{id:"layer-1",map_id:"map-1",locked:false}];
  const events=[];
  const operations=new Map();
  const clone=value=>JSON.parse(JSON.stringify(value));
  const db={
    async query(sql){
      const q=String(sql).replace(/\s+/g," ").trim();
      if(q.startsWith("SELECT m.*,c.owner_id FROM anitos_tabletop_maps"))return {rows:[{id:"map-1",campaign_id:"campaign-1",owner_id:"owner-1",width:1024,height:768}]};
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
          if(q.startsWith("SELECT map_id,operation_type,request_hash,result FROM anitos_tabletop_map_operations")){const record=operations.get(params[0]+":"+params[1]);return {rows:record?[clone(record)]:[]};}
          if(q.startsWith("INSERT INTO anitos_tabletop_map_operations")){operations.set(params[0]+":"+params[1],{map_id:params[2],operation_type:params[3],request_hash:params[4],result:JSON.parse(params[5])});return {rows:[]};}
          if(q.startsWith("SELECT o.id,o.map_id,o.layer_id,o.x,o.y,o.revision,l.locked")){
            assert.equal(inTransaction,true,"movement reads happen inside a transaction");
            return {rows:objects.filter(object=>params[1].includes(object.id)).map(object=>Object.assign(clone(object),{locked:layers.find(layer=>layer.id===object.layer_id)?.locked??true}))};
          }
          if(q.startsWith("UPDATE anitos_tabletop_map_objects SET x=")){
            assert.equal(inTransaction,true,"movement writes happen inside the same transaction");
            const [x,y,id,mapId,revision]=params;
            const object=objects.find(item=>item.id===id&&item.map_id===mapId&&item.revision===revision);
            if(!object)return {rows:[]};
            object.x=x;object.y=y;object.revision++;
            return {rows:[clone(object)]};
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
  const operationIds=["11111111-1111-4111-8111-111111111111","22222222-2222-4222-8222-222222222222","33333333-3333-4333-8333-333333333333","44444444-4444-4444-8444-444444444444","55555555-5555-4555-8555-555555555555"];
  async function move(moves,operationId=operationIds.shift()){
    const response=await fetch(base+"/api/tabletop/maps/map-1/objects/movement",{
      method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({operation_id:operationId,moves})
    });
    return {status:response.status,body:await response.json()};
  }
  try{
    const success=await move([
      {id:"object-1",expected_revision:1,x:320,y:384},
      {id:"object-2",expected_revision:1,x:448,y:512}
    ]);
    assert.equal(success.status,200,"a valid multi-object movement succeeds");
    assert.equal(success.body.objects.length,2,"the response returns every moved object");
    assert.deepEqual(objects.map(object=>[object.x,object.y,object.revision]),[[320,384,2],[448,512,2]],"all objects move and increment their revisions");
    assert.equal(events.length,1,"an atomic batch emits exactly one map change");

    const stale=await move([
      {id:"object-1",expected_revision:2,x:640,y:640},
      {id:"object-2",expected_revision:1,x:768,y:768}
    ]);
    assert.equal(stale.status,409,"a stale revision rejects the complete batch");
    assert.equal(objects[0].x,320,"a stale batch does not partially move the first object");
    assert.equal(objects[1].x,448,"a stale batch does not partially move the second object");
    assert.equal(events.length,1,"a rejected batch emits no map event");

    const outside=await move([{id:"object-1",expected_revision:2,x:2000,y:384}]);
    assert.equal(outside.status,400,"a tile whose rotated bounds leave the map is rejected");
    assert.equal(objects[0].x,320,"an out-of-map movement preserves the authoritative position");
    assert.equal(events.length,1,"an out-of-map movement emits no map event");

    layers[0].locked=true;
    const locked=await move([{id:"object-1",expected_revision:2,x:900,y:900}]);
    assert.equal(locked.status,409,"objects in locked layers cannot be moved through the API");
    assert.equal(objects[0].x,320,"a locked-layer rejection preserves the object position");
    assert.equal(events.length,1,"a locked-layer rejection emits no map event");
    layers[0].locked=false;

    const duplicate=await move([
      {id:"object-1",expected_revision:2,x:10,y:10},
      {id:"object-1",expected_revision:2,x:20,y:20}
    ]);
    assert.equal(duplicate.status,400,"duplicate object identifiers are rejected");
    console.log("Tabletop atomic object movement tests passed.");
  }finally{
    await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});