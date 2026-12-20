const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const express = require("express");
const {registerAuthRoutes} = require("../auth");
const {getImageDimensions,ensureStorageBucket} = require("../tabletop-routes");

async function main() {
  const ownerToken = "a".repeat(64);
  const playerToken = "b".repeat(64);
  const outsiderToken = "c".repeat(64);
  const ownerHash = crypto.createHash("sha256").update(ownerToken).digest("hex");
  const playerHash = crypto.createHash("sha256").update(playerToken).digest("hex");
  const outsiderHash = crypto.createHash("sha256").update(outsiderToken).digest("hex");
  const createdLayers = [];
  const batchObjects = [];
  const queries = [];
  const mapRecord = {id:"map-1",campaign_id:"campaign-1",name:"Mapa de Teste",width:2400,height:1600,grid_enabled:true,grid_size:64,grid_color:"#9aa0a6",background_color:"#ffffff",rotation:0};
  const db = {
    async query(sql,params=[]) {
      const normalized=String(sql).replace(/\s+/g," ").trim();
      queries.push({sql:normalized,params});
      if(normalized.includes("anitos_rate_limits")) throw new Error("Unexpected query: rate limiter fallback");
      if(normalized.includes("FROM anitos_sessions s JOIN anitos_users")) {
        const id=params[0]===ownerHash?"owner-1":params[0]===playerHash?"player-1":params[0]===outsiderHash?"outsider-1":null;
        return {rows:id?[{id,display_name:id,employee_name:id,role:"player",profile_details:{},profile_fields:[],profile_complete:true}]:[]};
      }
      if(normalized.startsWith("SELECT c.owner_id,c.title")) {
        if(params[0]!=="campaign-1") return {rows:[]};
        if(params[1]==="owner-1") return {rows:[{owner_id:"owner-1",title:"Campanha de Teste",is_member:false}]};
        if(params[1]==="player-1") return {rows:[{owner_id:"owner-1",title:"Campanha de Teste",is_member:true}]};
        return {rows:[]};
      }
      if(normalized.startsWith("SELECT m.*,c.owner_id FROM anitos_tabletop_maps")) return {rows:params[0]==="map-1"?[Object.assign({},mapRecord,{owner_id:"owner-1"})]:[]};
      if(normalized.startsWith("SELECT id,category FROM anitos_tabletop_assets")) return {rows:params[0]==="asset-1"&&params[1]==="campaign-1"?[{id:"asset-1",category:"ground"}]:[]};
      if(normalized.startsWith("SELECT id,category,locked FROM anitos_tabletop_layers")) return {rows:params[0]==="layer-ground"&&params[1]==="map-1"?[{id:"layer-ground",category:"ground",locked:false}]:[]};
      if(normalized.startsWith("WITH incoming(id,map_id,layer_id,asset_id,x,y,width,height,rotation,z_index,created_by) AS (VALUES ")||normalized.startsWith("INSERT INTO anitos_tabletop_map_objects")) {
        const inserted=[];
        for(let i=0;i<params.length;i+=11){
          const row={id:params[i],map_id:params[i+1],layer_id:params[i+2],asset_id:params[i+3],x:params[i+4],y:params[i+5],width:params[i+6],height:params[i+7],rotation:params[i+8],z_index:params[i+9],created_by:params[i+10]};
          batchObjects.push(row);inserted.push(row);
        }
        return {rows:inserted};
      }
      if(normalized.startsWith("SELECT * FROM anitos_tabletop_maps")) return {rows:[]};
      if(normalized.startsWith("SELECT id,campaign_id,name,category,mime_type")) return {rows:[]};
      if(normalized.startsWith("SELECT s.*,a.name AS asset_name,a.category AS asset_category")) return {rows:[]};
      if(normalized.startsWith("SELECT payload,updated_at FROM anitos_tabletop_snapshots")) return {rows:[]};
      throw new Error("Unexpected pool query: "+normalized);
    },
    async connect() {
      return {
        async query(sql,params=[]) {
          const normalized=String(sql).replace(/\s+/g," ").trim();
          queries.push({sql:normalized,params});
          if(["BEGIN","COMMIT","ROLLBACK"].includes(normalized)) return {rows:[]};
          if(normalized.startsWith("INSERT INTO anitos_tabletop_maps")) return {rows:[mapRecord]};
          if(normalized.startsWith("INSERT INTO anitos_tabletop_layers")) {createdLayers.push(params);return {rows:[]};}
          throw new Error("Unexpected client query: "+normalized);
        },
        release() {}
      };
    }
  };
  const app=express();
  registerAuthRoutes(app,express,db);
  const server=await new Promise(resolve=>{const listener=app.listen(0,"127.0.0.1",()=>resolve(listener));});
  const base="http://127.0.0.1:"+server.address().port;
  async function request(path,token,method="GET",body) {
    const headers={cookie:"anitos_session="+token};
    if(body!==undefined)headers["content-type"]="application/json";
    return fetch(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
  }
  try {
    const noAuth=await request("/api/campaigns/campaign-1/tabletop","");
    assert.equal(noAuth.status,401,"map data must require an authenticated AnitOS session");

    const ownerRead=await request("/api/campaigns/campaign-1/tabletop",ownerToken);
    assert.equal(ownerRead.status,200,"campaign owner can load tabletop maps");
    const ownerPayload=await ownerRead.json();
    assert.equal(ownerPayload.canEdit,true);
    assert.equal(ownerPayload.campaignTitle,"Campanha de Teste");
    assert.deepEqual(ownerPayload.maps,[]);

    const playerRead=await request("/api/campaigns/campaign-1/tabletop",playerToken);
    assert.equal(playerRead.status,200,"campaign member can view tabletop maps");
    assert.equal((await playerRead.json()).canEdit,false,"campaign membership does not grant map editing");

    const outsiderRead=await request("/api/campaigns/campaign-1/tabletop",outsiderToken);
    assert.equal(outsiderRead.status,404,"users outside the campaign cannot read its maps");

    const playerCreate=await request("/api/campaigns/campaign-1/tabletop/maps",playerToken,"POST",{name:"Mapa indevido"});
    assert.equal(playerCreate.status,403,"campaign members cannot create maps in the owner-only editor");

    const ownerCreate=await request("/api/campaigns/campaign-1/tabletop/maps",ownerToken,"POST",{name:"Mapa de Teste",width:2400,height:1600});
    assert.equal(ownerCreate.status,201,"campaign owner can create a map");
    assert.equal((await ownerCreate.json()).map.id,"map-1");
    assert.equal(createdLayers.length,6,"a new map receives the six playable tile layers; Background is a map property");
    assert.ok(queries.some(entry=>entry.sql==="COMMIT"),"map and default layers are committed together");

    const ownerBatch=await request("/api/tabletop/maps/map-1/objects/batch",ownerToken,"POST",{asset_id:"asset-1",layer_id:"layer-ground",placements:[{x:100,y:100,width:64,height:64},{x:164,y:100,width:64,height:64}]});
    assert.equal(ownerBatch.status,201,"campaign owner can submit a batched brush stroke");
    assert.equal((await ownerBatch.json()).objects.length,2,"the batch endpoint returns all inserted map objects");
    assert.equal(batchObjects.length,2,"the brush stroke is persisted as one SQL insert");
    const invalidBatch=await request("/api/tabletop/maps/map-1/objects/batch",ownerToken,"POST",{asset_id:"asset-1",layer_id:"layer-ground",placements:[{x:"bad",y:100,width:64,height:64}]});
    assert.equal(invalidBatch.status,400,"invalid placement data rejects the complete batch");
    const playerBatch=await request("/api/tabletop/maps/map-1/objects/batch",playerToken,"POST",{asset_id:"asset-1",layer_id:"layer-ground",placements:[{x:100,y:100,width:64,height:64}]});
    assert.equal(playerBatch.status,403,"campaign members cannot paint or add map objects");
    const tooMany=await request("/api/tabletop/maps/map-1/objects/batch",ownerToken,"POST",{asset_id:"asset-1",layer_id:"layer-ground",placements:Array.from({length:251},(_,i)=>({x:i,y:i,width:64,height:64}))});
    assert.equal(tooMany.status,400,"brush batch size is capped at 250 placements");
    const outsiderCreate=await request("/api/campaigns/campaign-x/tabletop/maps",ownerToken,"POST",{name:"Mapa"});
    assert.equal(outsiderCreate.status,404,"unknown campaigns are rejected");

    const png=Buffer.alloc(24);
    Buffer.from("89504e470d0a1a0a","hex").copy(png,0);
    png.writeUInt32BE(16,16);png.writeUInt32BE(24,20);
    assert.deepEqual(getImageDimensions(png,"image/png"),{width:16,height:24},"PNG dimensions are read from the file header");
    assert.throws(()=>getImageDimensions(Buffer.from("not an image"),"image/png"),/PNG é inválido/);

    const originalUrl=process.env.SUPABASE_URL,originalKey=process.env.SUPABASE_SERVICE_ROLE_KEY,originalSecret=process.env.SUPABASE_SECRET_KEY;
    delete process.env.SUPABASE_URL;delete process.env.SUPABASE_SERVICE_ROLE_KEY;delete process.env.SUPABASE_SECRET_KEY;
    try {
      const upload=await request("/api/campaigns/campaign-1/tabletop/assets",ownerToken,"POST",{name:"PNG",category:"ground",shape:"square",mime_type:"image/png",base64:png.toString("base64")});
      assert.equal(upload.status,503,"asset upload reports missing private Storage credentials without persisting metadata");
      assert.match((await upload.json()).error,/SUPABASE_URL/);
    } finally {
      if(originalUrl===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=originalUrl;
      if(originalKey===undefined)delete process.env.SUPABASE_SERVICE_ROLE_KEY;else process.env.SUPABASE_SERVICE_ROLE_KEY=originalKey;
      if(originalSecret===undefined)delete process.env.SUPABASE_SECRET_KEY;else process.env.SUPABASE_SECRET_KEY=originalSecret;
    }

    const originalFetch=global.fetch;
    const storageCalls=[];
    global.fetch=async(url,options={})=>{
      storageCalls.push({url:String(url),method:options.method||"GET"});
      if(options.method==="POST")return new Response("Bucket already exists",{status:409});
      return new Response(JSON.stringify({public:false,file_size_limit:10485760}),{status:200,headers:{"content-type":"application/json"}});
    };
    try {
      await ensureStorageBucket({url:"https://storage.example.test",key:"test-secret"});
      assert.deepEqual(storageCalls.map(call=>call.method),["POST","GET"],"the private asset bucket is provisioned and checked through the Storage API");
      assert.ok(storageCalls[0].url.endsWith("/storage/v1/bucket"));
      storageCalls.length=0;
      global.fetch=async(url,options={})=>options.method==="POST"?new Response("already exists",{status:409}):new Response(JSON.stringify({public:true,file_size_limit:10485760}),{status:200,headers:{"content-type":"application/json"}});
      await assert.rejects(()=>ensureStorageBucket({url:"https://storage.example.test",key:"test-secret"}),error=>error.status===409,"a public bucket must never be accepted for campaign assets");
    } finally {
      global.fetch=originalFetch;
    }

    console.log("Tabletop map and tile API tests passed.");
  } finally {
    await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});