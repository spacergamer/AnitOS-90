const assert = require("node:assert/strict");
const express = require("express");
const {registerTabletopRoutes} = require("../tabletop-routes");

async function main() {
  const map={id:"map-1",campaign_id:"campaign-1",owner_id:"owner-1",width:2400,height:1600,camera_mode:"individual",fixed_camera_x:1200,fixed_camera_y:800,fixed_camera_zoom:1};
  const sprite={id:"sprite-1",campaign_id:"campaign-1",asset_id:"asset-1",name:"Herói",default_width:64,default_height:64,collision_enabled:true,shape:"square"};
  let token={id:"token-1",campaign_id:"campaign-1",map_id:"map-1",sprite_id:"sprite-1",asset_id:"asset-1",sprite_name:"Herói",character_id:"character-1",sheet_name:"Herói",assigned_player_id:"player-1",display_name:"Herói",x:1200,y:800,width:64,height:64,rotation:0,collision_enabled:true,blocks_movement:true,visibility_mode:"everyone",visible_to_user_ids:[]};
  let obstacles=[];
  const queries=[];
  const db={
    async query(sql,params=[]) {
      const q=String(sql).replace(/\s+/g," ").trim();queries.push({q,params});
      if(q.startsWith("SELECT m.*,c.owner_id"))return {rows:[map]};
      if(q.startsWith("SELECT c.owner_id,c.title,EXISTS")) {
        const userId=params[1];
        if(userId==="owner-1")return {rows:[{owner_id:"owner-1",title:"Campanha",is_member:false}]};
        if(userId==="player-1")return {rows:[{owner_id:"owner-1",title:"Campanha",is_member:true}]};
        return {rows:[]};
      }
      if(q.startsWith("SELECT s.*,a.shape"))return {rows:[sprite]};
      if(q.startsWith("SELECT id,name,assigned_player_id FROM anitos_characters"))return {rows:[{id:"character-1",name:"Herói",assigned_player_id:"player-1"}]};
      if(q.startsWith("SELECT o.x,o.y"))return {rows:obstacles};
      if(q.startsWith("SELECT t.id,t.x,t.y"))return {rows:[]};
      if(q.startsWith("SELECT id FROM anitos_tabletop_tokens WHERE map_id=$1 AND sprite_id=$2"))return {rows:[]};
      if(q.startsWith("INSERT INTO anitos_tabletop_tokens"))return {rows:[{id:"token-1"}]};
      if(q.startsWith("SELECT t.*,s.name AS sprite_name"))return {rows:[token]};
      if(q.startsWith("SELECT u.id FROM anitos_users"))return {rows:params[0]==="player-1"?[{id:"player-1"}]:[]};
      if(q.startsWith("SELECT camera_mode FROM anitos_tabletop_cameras"))return {rows:[]};
      if(q.startsWith("INSERT INTO anitos_tabletop_cameras"))return {rows:[{id:"camera-1",map_id:"map-1",user_id:params[2],x:params[3],y:params[4],zoom:params[5],target_token_id:params[6],camera_mode:params[7]}]};
      if(q.startsWith("UPDATE anitos_tabletop_tokens SET")) {
        const set=q.slice(q.indexOf(" SET ")+5,q.indexOf(" WHERE "));
        const keys=set.split(",").filter(x=>!x.endsWith("updated_at=now()")).map(x=>x.split("=")[0]);
        keys.forEach((key,index)=>{if(key!=="updated_at")token[key]=params[index];});
        return {rows:[token]};
      }
      throw new Error("Unexpected query: "+q);
    },
    async connect(){
      return {
        async query(sql,params=[]){
          const q=String(sql).replace(/\\s+/g," ").trim();
          if(["BEGIN","COMMIT","ROLLBACK"].includes(q)||q.startsWith("SELECT pg_advisory_xact_lock"))return {rows:[]};
          return db.query(sql,params);
        },
        release(){}
      };
    }
  };
  const app=express();app.use(express.json());
  const requireAuth=(req,_res,next)=>{req.user={id:req.get("x-user")||"owner-1"};next();};
  registerTabletopRoutes(app,express,db,requireAuth);
  const server=await new Promise(resolve=>{const listener=app.listen(0,"127.0.0.1",()=>resolve(listener));});
  const base="http://127.0.0.1:"+server.address().port;
  async function request(path,user,method="GET",body) {
    const headers={"x-user":user};
    if(body!==undefined)headers["content-type"]="application/json";
    return fetch(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
  }
  try {
    const ownerCreate=await request("/api/tabletop/maps/map-1/tokens","owner-1","POST",{operation_id:"00000000-0000-4000-8000-000000000001",sprite_id:"sprite-1",character_id:"character-1",x:1000,y:700});
    assert.equal(ownerCreate.status,201,"campaign owner can place a sprite linked to a campaign sheet");
    assert.equal((await ownerCreate.json()).token.id,"token-1");

    const playerCreate=await request("/api/tabletop/maps/map-1/tokens","player-1","POST",{sprite_id:"sprite-1",x:1000,y:700});
    assert.equal(playerCreate.status,403,"players cannot create or reassign map tokens");

    obstacles=[{x:1300,y:800,width:40,height:180,rotation:0,category:"wall"}];
    const blocked=await request("/api/tabletop/tokens/token-1","player-1","PATCH",{x:1400,y:800,expected_x:1200,expected_y:800});
    assert.equal(blocked.status,409,"server rejects movement through wall collision geometry");
    assert.match((await blocked.json()).error,/parede/);

    obstacles=[];
    const missingOrigin=await request("/api/tabletop/tokens/token-1","player-1","PATCH",{x:1100,y:800});
    assert.equal(missingOrigin.status,400,"movement without an expected origin is rejected");
    const moved=await request("/api/tabletop/tokens/token-1","player-1","PATCH",{x:1100,y:800,expected_x:1200,expected_y:800});
    assert.equal(moved.status,200,"the assigned player can move their own character");
    assert.equal((await moved.json()).token.x,1100);
    assert.ok(!queries.some(entry=>entry.q.startsWith("SELECT t.id,t.x,t.y")), "character movement does not query or block against other character tokens");

    const staleMove=await request("/api/tabletop/tokens/token-1","player-1","PATCH",{x:1000,y:800,expected_x:1200,expected_y:800});
    assert.equal(staleMove.status,409,"server rejects a movement based on a position another player already changed");
    assert.match((await staleMove.json()).error,/alterada por outro jogador/);

    const freshMove=await request("/api/tabletop/tokens/token-1","player-1","PATCH",{x:1050,y:800,expected_x:1100,expected_y:800});
    assert.equal(freshMove.status,200,"a movement based on the latest persisted position is accepted");
    assert.equal((await freshMove.json()).token.x,1050);

    const forbiddenEdit=await request("/api/tabletop/tokens/token-1","player-1","PATCH",{visibility_mode:"selected"});
    assert.equal(forbiddenEdit.status,403,"players cannot change token visibility or other master settings");

    const outsider=await request("/api/tabletop/tokens/token-1","outsider-1","PATCH",{x:900,y:800});
    assert.equal(outsider.status,404,"users outside the campaign cannot inspect or move its tokens");
    const playerCameraPolicy=await request("/api/tabletop/maps/map-1/camera","player-1","PATCH",{player_id:"player-1",mode:"fixed",x:900,y:700,zoom:1});
    assert.equal(playerCameraPolicy.status,403,"players cannot assign camera modes to themselves or others");

    const masterCameraPolicy=await request("/api/tabletop/maps/map-1/camera","owner-1","PATCH",{player_id:"player-1",mode:"follow",target_token_id:"token-1",x:900,y:700,zoom:1});
    assert.equal(masterCameraPolicy.status,200,"the Master can assign a visible character as a player's camera target");
    assert.equal((await masterCameraPolicy.json()).camera.camera_mode,"follow");
    assert.ok(queries.some(entry=>entry.q.startsWith("INSERT INTO anitos_tabletop_cameras")),"per-player camera policy persists through PostgreSQL");

    assert.ok(queries.some(entry=>entry.q.startsWith("INSERT INTO anitos_tabletop_tokens")),"token placement persists through PostgreSQL");
    console.log("Tabletop character API and collision tests passed.");
  } finally {
    await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});