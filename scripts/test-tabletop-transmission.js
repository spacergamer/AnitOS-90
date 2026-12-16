const assert=require("node:assert/strict");
const express=require("express");
const {registerTabletopRoutes}=require("../tabletop-routes");
const fs=require("node:fs");

async function main(){
  let transmission=true;
  const events=[];
  const db={
    async query(sql,params=[]){
      const query=String(sql).replace(/\s+/g," ").trim();
      if(query.startsWith("SELECT c.owner_id,c.title,c.tabletop_transmission_enabled")){
        return {rows:[{owner_id:"owner-1",title:"Campaign",tabletop_transmission_enabled:transmission,is_member:userId!=="owner-1"}]};
      }
      if(query.startsWith("UPDATE anitos_campaigns SET tabletop_transmission_enabled=")){
        const [enabled,campaignId,userId]=params;
        if(campaignId!=="campaign-1"||userId!=="owner-1")return {rows:[]};
        transmission=enabled;
        return {rows:[{tabletop_transmission_enabled:transmission}]};
      }
      return {rows:[]};
    }
  };
  const app=express();
  app.use(express.json());
  app.set("io",{to(room){return {emit(event,payload){events.push({room,event,payload});}};}});
  let userId="owner-1";
  const requireAuth=(req,_res,next)=>{req.user={id:userId};next();};
  registerTabletopRoutes(app,express,db,requireAuth);
  const server=await new Promise(resolve=>{const listener=app.listen(0,"127.0.0.1",()=>resolve(listener));});
  const request=async(body)=>fetch("http://127.0.0.1:"+server.address().port+"/api/campaigns/campaign-1/tabletop/transmission",{
    method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify(body)
  });
  try{
    const disabled=await request({enabled:false});
    assert.equal(disabled.status,200);
    assert.deepEqual(await disabled.json(),{success:true,enabled:false});
    assert.equal(transmission,false);
    userId="player-1";
    const playerSnapshot=await fetch("http://127.0.0.1:"+server.address().port+"/api/campaigns/campaign-1/tabletop");
    assert.equal(playerSnapshot.status,404,"participants cannot read the campaign Tabletop snapshot while transmission is off");
    userId="owner-1";
    assert.deepEqual(events.at(-1),{room:"tabletop:campaign:campaign-1",event:"tabletop:transmission:changed",payload:{campaign_id:"campaign-1",enabled:false}});

    const enabled=await request({enabled:true});
    assert.equal(enabled.status,200);
    assert.deepEqual(await enabled.json(),{success:true,enabled:true});
    assert.equal(transmission,true);

    const invalid=await request({enabled:"false"});
    assert.equal(invalid.status,400);
    const extra=await request({enabled:false,force:true});
    assert.equal(extra.status,400);

    userId="player-1";
    const forbidden=await request({enabled:false});
    assert.equal(forbidden.status,404,"only the campaign owner can change transmission");
    assert.equal(transmission,true);
    assert.equal(events.length,2,"rejected changes must not broadcast");
    const tabletopRoutes=fs.readFileSync(require.resolve("../tabletop-routes"),"utf8");
    const interactionRoutes=fs.readFileSync(require.resolve("../tabletop-interaction-routes"),"utf8");
    const audioRoutes=fs.readFileSync(require.resolve("../tabletop-audio-routes"),"utf8");
    for(const source of [tabletopRoutes,interactionRoutes,audioRoutes]){
      assert.match(source,/tabletop_transmission_enabled!==false|tabletop_transmission_enabled !== false/,"all Tabletop API modules gate participant access while transmission is off");
    }
    console.log("Tabletop transmission permission, API access and broadcast tests passed.");
  }finally{
    await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
