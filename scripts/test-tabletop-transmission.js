const assert=require("node:assert/strict");
const express=require("express");
const {registerTabletopRoutes}=require("../tabletop-routes");

async function main(){
  let transmission=true;
  const events=[];
  const db={
    async query(sql,params=[]){
      const query=String(sql).replace(/\\s+/g," ").trim();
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
    console.log("Tabletop transmission permission and broadcast tests passed.");
  }finally{
    await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
