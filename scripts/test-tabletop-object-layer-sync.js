"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const express=require("express");
const {registerTabletopRoutes}=require("../tabletop-routes");

async function main(){
  const clientSource=fs.readFileSync("public/tabletop.js","utf8");
  const html=fs.readFileSync("public/tabletop.html","utf8");
  assert.match(clientSource,/objectLayerSelect/,"the inspector exposes the selected object's layer");
  assert.match(clientSource,/moveSelectedObjectLayer/,"the client provides a layer reassignment action");
  assert.match(clientSource,/expected_revision:object\.revision,layer_id:targetLayer\.id/,"layer reassignment sends the current object revision");
  assert.match(clientSource,/live\.layer_id!==object\.layer_id/,"undo detects layer membership changes");
  assert.match(html,/id="moveObjectLayer"/,"the inspector contains a dedicated move-layer control");

  const live={
    id:"object-1",map_id:"map-1",campaign_id:"campaign-1",layer_id:"layer-ground-1",
    asset_id:"asset-1",asset_category:"ground",asset_name:"Ground",asset_shape:"square",
    x:100,y:100,width:64,height:64,rotation:0,z_index:0,metadata:{},revision:1
  };
  const layers=[
    {id:"layer-ground-1",category:"ground",locked:false},
    {id:"layer-ground-2",category:"ground",locked:false},
    {id:"layer-ground-locked",category:"ground",locked:true},
    {id:"layer-wall",category:"wall",locked:false}
  ];
  const events=[];
  const clone=value=>JSON.parse(JSON.stringify(value));
  const objectQueryPrefix="SELECT o.*,m.campaign_id,m.grid_size,m.width AS map_width,m.height AS map_height,c.owner_id,a.category AS asset_category,a.name AS asset_name,a.shape AS asset_shape";
  const db={
    async query(sql){
      const q=String(sql).replace(/\\s+/g," ").trim();
      if(q.startsWith(objectQueryPrefix))return {rows:[Object.assign(clone(live),{campaign_id:"campaign-1",grid_size:64,map_width:2400,map_height:1600,owner_id:"owner-1"})]};
      if(q.startsWith("SELECT c.owner_id,c.title,EXISTS"))return {rows:[{owner_id:"owner-1",title:"Campaign",is_member:false}]};
      throw new Error("Unexpected database query: "+q);
    },
    async connect(){
      return {
        async query(sql,params=[]){
          const q=String(sql).replace(/\\s+/g," ").trim();
          if(q==="BEGIN"||q==="COMMIT"||q==="ROLLBACK")return {rows:[]};
          if(q.startsWith("SELECT id,category,locked FROM anitos_tabletop_layers")){
            return {rows:layers.filter(layer=>params[1].includes(layer.id)).map(clone)};
          }
          if(q.startsWith("UPDATE anitos_tabletop_map_objects SET layer_id=")){
            const [layerId,objectId,revision]=params;
            if(objectId!==live.id||Number(revision)!==live.revision)return {rows:[]};
            live.layer_id=layerId;live.revision++;
            return {rows:[clone(live)]};
          }
          if(q.startsWith(objectQueryPrefix))return {rows:[Object.assign(clone(live),{campaign_id:"campaign-1",grid_size:64,map_width:2400,map_height:1600,owner_id:"owner-1"})]};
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
  async function move(layerId,revision){
    const response=await fetch(base+"/api/tabletop/objects/object-1",{
      method:"PATCH",headers:{"content-type":"application/json"},
      body:JSON.stringify({layer_id:layerId,expected_revision:revision})
    });
    return {status:response.status,body:await response.json()};
  }
  try{
    const success=await move("layer-ground-2",1);
    assert.equal(success.status,200,"a valid move to a compatible unlocked layer succeeds");
    assert.equal(success.body.object.layer_id,"layer-ground-2");
    assert.equal(success.body.object.revision,2,"moving layers increments the object revision");
    assert.equal(events.length,1,"a successful layer move emits one map synchronization event");

    const lockedTarget=await move("layer-ground-locked",2);
    assert.equal(lockedTarget.status,409,"a locked destination layer rejects object moves");
    assert.equal(live.layer_id,"layer-ground-2","a rejected move leaves the object's layer unchanged");
    assert.equal(live.revision,2,"a rejected move does not increment the revision");
    assert.equal(events.length,1,"rejected moves do not emit synchronization events");

    const wrongCategory=await move("layer-wall",2);
    assert.equal(wrongCategory.status,400,"an object cannot move to a layer of an incompatible category");

    layers.find(layer=>layer.id==="layer-ground-2").locked=true;
    const lockedSource=await move("layer-ground-1",2);
    assert.equal(lockedSource.status,409,"a locked source layer prevents moving its objects");
    layers.find(layer=>layer.id==="layer-ground-2").locked=false;

    const stale=await move("layer-ground-1",1);
    assert.equal(stale.status,409,"a stale object revision cannot overwrite a newer layer assignment");
    assert.equal(stale.body.current_object.layer_id,"layer-ground-2","the conflict returns the authoritative layer assignment");

    const missingLayer=await move("layer-not-on-this-map",2);
    assert.equal(missingLayer.status,400,"a layer from another map or an unknown layer is rejected");
    console.log("Tabletop object-layer synchronization tests passed.");
  }finally{
    await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
