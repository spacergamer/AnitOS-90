const assert = require("node:assert/strict");
const express = require("express");
const {registerTabletopRoutes} = require("../tabletop-routes");

async function main() {
  const inserted = [];
  const deletedIds = [];
  const map = {id:"map-1",campaign_id:"campaign-1",owner_id:"owner-1",width:2400,height:1600,grid_size:64};
  const db = {
    async query(sql,params=[]) {
      const query=String(sql).replace(/\s+/g," ").trim();
      if(query.startsWith("SELECT m.*,c.owner_id FROM anitos_tabletop_maps")) return {rows:[map]};
      if(query.startsWith("SELECT c.owner_id,c.title,EXISTS")) {
        return {rows:[{owner_id:"owner-1",title:"Mesa teste",is_member:params[1]==="member-1"}]};
      }
      if(query.startsWith("SELECT id,category FROM anitos_tabletop_assets")) return {rows:params[0]==="asset-1"&&params[1]==="campaign-1"?[{id:"asset-1",category:"ground"}]:[]};
      if(query.startsWith("SELECT id,category,locked FROM anitos_tabletop_layers")) return {rows:params[0]==="layer-1"&&params[1]==="map-1"?[{id:"layer-1",category:"ground",locked:false}]:[]};
      if(query.startsWith("DELETE FROM anitos_tabletop_map_objects")) { deletedIds.push(...params[1]); return {rows:params[1].map(id=>({id}))}; }
      if(query.startsWith("WITH incoming(id,map_id,layer_id,asset_id,x,y,width,height,rotation,z_index,created_by) AS (VALUES ")) {
        const rows=[];
        for(let i=0;i<params.length;i+=11) {
          const row={id:params[i],map_id:params[i+1],layer_id:params[i+2],asset_id:params[i+3],x:params[i+4],y:params[i+5],width:params[i+6],height:params[i+7],rotation:params[i+8],z_index:params[i+9],created_by:params[i+10]};
          rows.push(row);inserted.push(row);
        }
        return {rows};
      }
      if(query.startsWith("INSERT INTO anitos_tabletop_map_objects")) {
        const rows=[];
        for(let i=0;i<params.length;i+=11) {
          const row={id:params[i],map_id:params[i+1],layer_id:params[i+2],asset_id:params[i+3],x:params[i+4],y:params[i+5],width:params[i+6],height:params[i+7],rotation:params[i+8],z_index:params[i+9],created_by:params[i+10]};
          rows.push(row);inserted.push(row);
        }
        return {rows};
      }
      throw new Error("Unexpected query: "+query);
    }
  };
  const app=express();
  app.use(express.json());
  app.set("io",{to:()=>({emit(){}})});
  const requireAuth=(req,res,next)=>{
    const user=req.get("x-test-user");
    if(!user)return res.status(401).json({error:"Authentication required"});
    req.user={id:user};next();
  };
  registerTabletopRoutes(app,express,db,requireAuth);
  const server=await new Promise(resolve=>{const listener=app.listen(0,"127.0.0.1",()=>resolve(listener));});
  const base="http://127.0.0.1:"+server.address().port;
  async function request(user,body,method="POST") {
    return fetch(base+"/api/tabletop/maps/map-1/objects/batch",{
      method,headers:Object.assign({"content-type":"application/json"},user?{"x-test-user":user}:{}),body:JSON.stringify(body)
    });
  }
  try {
    const payload={asset_id:"asset-1",layer_id:"layer-1",placements:[
      {x:100,y:100,width:64,height:64,rotation:0},
      {x:164,y:100,width:64,height:64,rotation:90}
    ]};
    assert.equal((await request(null,payload)).status,401,"batch painting requires authentication");
    assert.equal((await request("member-1",payload)).status,403,"campaign membership does not grant map editing");
    const response=await request("owner-1",payload);
    assert.equal(response.status,201,"campaign owner can create a brush stroke");
    const result=await response.json();
    assert.equal(result.objects.length,2,"all objects are returned");
    assert.equal(inserted.length,2,"all objects are inserted by one SQL statement");
    assert.equal(new Set(inserted.map(row=>row.id)).size,2,"every object receives a unique id");
    assert.equal((await request("owner-1",{asset_id:"asset-1",layer_id:"layer-1",placements:Array.from({length:251},(_,i)=>({x:i,y:i,width:64,height:64}))})).status,400,"batch size is capped at 250");
    assert.equal((await request("owner-1",{asset_id:"asset-1",layer_id:"layer-1",placements:[{x:"invalid",y:10,width:64,height:64}]})).status,400,"invalid placements reject the complete batch");
    assert.equal((await request("owner-1",{asset_id:"missing",layer_id:"layer-1",placements:[{x:10,y:10,width:64,height:64}]})).status,400,"assets must belong to the campaign");
    assert.equal(inserted.length,2,"rejected batches do not persist partial objects");
    const ids=["123e4567-e89b-42d3-a456-426614174000","123e4567-e89b-42d3-a456-426614174001"];
    assert.equal((await request(null,{object_ids:ids},"DELETE")).status,401,"batch undo requires authentication");
    assert.equal((await request("member-1",{object_ids:ids},"DELETE")).status,403,"campaign members cannot batch-delete map objects");
    const undo=await request("owner-1",{object_ids:ids},"DELETE");
    assert.equal(undo.status,200,"campaign owner can undo a brush stroke in one request");
    assert.equal((await undo.json()).deleted,2,"batch undo reports the number of removed tiles");
    assert.deepEqual(deletedIds,ids,"batch undo deletes only the requested objects from the map");
    assert.equal((await request("owner-1",{object_ids:Array.from({length:251},(_,i)=>"123e4567-e89b-42d3-a456-"+String(i).padStart(12,"0"))},"DELETE")).status,400,"batch undo is capped at 250 objects");
    console.log("Tabletop batch object API tests passed.");
  } finally {
    await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
