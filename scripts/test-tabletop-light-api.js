const assert=require("node:assert/strict");
const express=require("express");
const {registerTabletopRoutes}=require("../tabletop-routes");

async function main(){
  const inserted=[];
  let forcedLightCount=null;
  const map={id:"map-1",campaign_id:"campaign-1",owner_id:"owner-1",width:2400,height:1600,grid_size:64};
  const db={
    async query(sql,params=[]){
      const query=String(sql).replace(/\s+/g," ").trim();
      if(query.startsWith("SELECT m.*,c.owner_id FROM anitos_tabletop_maps"))return {rows:[map]};
      if(query.startsWith("SELECT c.owner_id,c.title,EXISTS"))return {rows:[{owner_id:"owner-1",title:"Mesa teste",is_member:params[1]==="member-1"}]};
      if(query.startsWith("SELECT id,category,locked FROM anitos_tabletop_layers"))return {rows:[{id:params[0],category:params[0]==="ground-layer"?"ground":"wall",locked:false}]};
      if(query.startsWith("SELECT COUNT(*)::int AS count FROM anitos_tabletop_map_objects"))return {rows:[{count:forcedLightCount===null?inserted.filter(row=>row.metadata.type==="light").length:forcedLightCount}]};
      if(query.startsWith("WITH replaced AS (DELETE FROM anitos_tabletop_map_objects")||query.startsWith("INSERT INTO anitos_tabletop_map_objects")){
        const row={id:params[0],map_id:params[1],layer_id:params[2],asset_id:params[3],x:params[4],y:params[5],width:params[6],height:params[7],rotation:params[8],created_by:params[9],metadata:JSON.parse(params[10])};
        inserted.push(row);return {rows:[row]};
      }
      throw new Error("Unexpected query: "+query);
    }
  };
  const app=express();app.use(express.json());app.set("io",{to:()=>({emit(){}})});
  const requireAuth=(req,res,next)=>{const user=req.get("x-test-user");if(!user)return res.status(401).json({error:"Authentication required"});req.user={id:user};next();};
  registerTabletopRoutes(app,express,db,requireAuth);
  const server=await new Promise(resolve=>{const listener=app.listen(0,"127.0.0.1",()=>resolve(listener));});
  const base="http://127.0.0.1:"+server.address().port;
  async function create(user,metadata,layerId="ground-layer"){
    return fetch(base+"/api/tabletop/maps/map-1/objects",{
      method:"POST",headers:Object.assign({"content-type":"application/json"},user?{"x-test-user":user}:{}),
      body:JSON.stringify({asset_id:null,layer_id:layerId,x:320,y:320,width:24,height:24,rotation:0,metadata})
    });
  }
  try{
    const light={type:"light",radius:320,intensity:.85,color:"#fff2c2"};
    assert.equal((await create(null,light)).status,401,"light creation requires authentication");
    assert.equal((await create("member-1",light)).status,403,"only the campaign owner can place a light");
    assert.equal((await create("owner-1",Object.assign({},light,{radius:9000}))).status,400,"light radius is bounded");
    assert.equal((await create("owner-1",Object.assign({},light,{color:"yellow"}))).status,400,"light color must be hexadecimal");
    assert.equal((await create("owner-1",light,"wall-layer")).status,400,"light sources belong to the Ground layer");
    const response=await create("owner-1",light);
    assert.equal(response.status,201,"campaign owner can place a valid light source");
    const result=await response.json();
    assert.equal(result.object.asset_id,null,"a light is a native object, not a library image");
    assert.equal(result.object.metadata.type,"light","light metadata is persisted");
    assert.equal(inserted.length,1,"only the valid light is inserted");
    forcedLightCount=16;
    assert.equal((await create("owner-1",light)).status,409,"a map cannot exceed sixteen light sources");
    console.log("Tabletop light API tests passed.");
  }finally{
    await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
