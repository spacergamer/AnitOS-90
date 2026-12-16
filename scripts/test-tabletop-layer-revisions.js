"use strict";
const assert=require("node:assert/strict");
const express=require("express");
const {registerTabletopRoutes}=require("../tabletop-routes");

async function main(){
  let layer={id:"layer-1",map_id:"map-1",campaign_id:"campaign-1",owner_id:"owner-1",name:"Terreno",category:"ground",visible:true,locked:false,opacity:1,sort_order:0,revision:1};
  let second={id:"layer-2",map_id:"map-1",campaign_id:"campaign-1",owner_id:"owner-1",name:"Paredes",category:"wall",visible:true,locked:false,opacity:1,sort_order:1,revision:1};
  const events=[];
  const clientSource=require("node:fs").readFileSync("public/tabletop.js","utf8");
  assert.ok(clientSource.includes("tabletopLayerList"),"the layer controls must be mounted in the Tabletop inspector");
  assert.ok(clientSource.includes("globalAlpha*=Math.max(0,Math.min(1,Number(layer?.opacity??1)))"),"layer opacity must affect rendered map objects");
  assert.ok(clientSource.includes("currentMapUrl(\"/layers/order\")"),"layer order changes must use the atomic reorder endpoint");
  const db={
    async query(sql,params=[]){
      const q=String(sql).replace(/\s+/g," ").trim();
      if(q.startsWith("SELECT l.*,m.campaign_id,c.owner_id FROM anitos_tabletop_layers"))return {rows:layer?[Object.assign({},layer)]:[]};
      if(q.startsWith("SELECT c.owner_id,c.title,EXISTS"))return {rows:[{owner_id:"owner-1",title:"Campaign",is_member:false}]};
      if(q.startsWith("SELECT m.*,c.owner_id FROM anitos_tabletop_maps"))return {rows:[{id:"map-1",campaign_id:"campaign-1",owner_id:"owner-1"}]};
      if(q.startsWith("UPDATE anitos_tabletop_layers SET")){
        if(!layer||layer.id!==params[params.length-2]||layer.revision!==params[params.length-1])return {rows:[]};
        const keys=q.slice("UPDATE anitos_tabletop_layers SET ".length,q.indexOf(",revision=revision+1")).split(",");
        keys.forEach((assignment,index)=>{const key=assignment.split("=")[0];layer[key]=params[index];});
        layer.revision++;return {rows:[Object.assign({},layer)]};
      }
      if(q.startsWith("SELECT * FROM anitos_tabletop_layers WHERE id=$1"))return {rows:layer?[Object.assign({},layer)]:[]};
      throw new Error("Unexpected query: "+q);
    },
    async connect(){
      return {
        async query(sql,params=[]){
          const q=String(sql).replace(/\s+/g," ").trim();
          if(["BEGIN","COMMIT","ROLLBACK"].includes(q))return {rows:[]};
          if(q.startsWith("SELECT * FROM anitos_tabletop_layers WHERE map_id=$1"))return {rows:[Object.assign({},layer),Object.assign({},second)].sort((a,b)=>a.sort_order-b.sort_order)};
          if(q.startsWith("UPDATE anitos_tabletop_layers SET sort_order=$1")){
            const target=params[1]==="layer-1"?layer:second;
            if(target.revision!==params[3])return {rows:[]};
            target.sort_order=params[0];target.revision++;return {rows:[Object.assign({},target)]};
          }
          throw new Error("Unexpected transaction query: "+q);
        },
        release(){}
      };
    }
  };
  const app=express();app.use(express.json());
  app.set("io",{to(room){return {emit(event,payload){events.push({room,event,payload});}};}});
  const requireAuth=(req,_res,next)=>{req.user={id:"owner-1"};next();};
  registerTabletopRoutes(app,express,db,requireAuth);
  const server=await new Promise(resolve=>{const listener=app.listen(0,"127.0.0.1",()=>resolve(listener));});
  const base="http://127.0.0.1:"+server.address().port;
  async function patch(body){
    const response=await fetch(base+"/api/tabletop/layers/layer-1",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
    return {status:response.status,body:await response.json()};
  }
  try{
    const missing=await patch({visible:false});
    assert.equal(missing.status,400,"layer changes must require the revision known by the client");
    const changed=await patch({expected_revision:1,visible:false,opacity:0.5});
    assert.equal(changed.status,200);
    assert.equal(changed.body.layer.revision,2);
    assert.equal(changed.body.layer.visible,false);
    assert.equal(changed.body.layer.opacity,0.5);
    assert.equal(events.length,1,"successful layer changes must emit exactly one realtime update");
    assert.equal(events[0].room,"tabletop:map:map-1:all");
    assert.equal(events[0].payload.kind,"layers");
    const stale=await patch({expected_revision:1,locked:true});
    assert.equal(stale.status,409,"stale layer updates must be rejected");
    assert.equal(stale.body.current_layer.revision,2,"conflicts must return the authoritative layer");
    assert.equal(layer.locked,false,"a stale request must not overwrite current values");
    assert.equal(events.length,1,"rejected updates must not broadcast");
    const invalid=await patch({expected_revision:2,opacity:1.5});
    assert.equal(invalid.status,400,"opacity must stay between zero and one");
    assert.equal(layer.revision,2);
    const reorderedResponse=await fetch(base+"/api/tabletop/maps/map-1/layers/order",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({layers:[{id:"layer-2",expected_revision:1},{id:"layer-1",expected_revision:2}]})});
    assert.equal(reorderedResponse.status,200,"the complete layer order can be updated atomically");
    const reordered=await reorderedResponse.json();
    assert.deepEqual(reordered.layers.map(item=>item.id),["layer-2","layer-1"]);
    assert.equal(second.sort_order,0);
    assert.equal(layer.sort_order,1);
    assert.equal(events.at(-1).payload.kind,"layers");
    const staleOrder=await fetch(base+"/api/tabletop/maps/map-1/layers/order",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({layers:[{id:"layer-1",expected_revision:2},{id:"layer-2",expected_revision:2}]})});
    assert.equal(staleOrder.status,409,"stale reorder requests must not partially apply");
    assert.equal(layer.sort_order,1);
    console.log("Tabletop layer revision checks passed.");
  }finally{await new Promise(resolve=>server.close(resolve));}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
