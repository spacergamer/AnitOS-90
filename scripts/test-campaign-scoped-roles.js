const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const express = require("express");
const {registerAuthRoutes} = require("../auth");

async function main() {
  const masterToken = "a".repeat(64);
  const playerToken = "b".repeat(64);
  const salt = "campaign-test-salt";
  const password = "senha-campanha-123";
  const passwordHash = crypto.scryptSync(password, salt, 64).toString("hex");
  const users = new Map([
    [crypto.createHash("sha256").update(masterToken).digest("hex"), {id:"master-account",role:"master"}],
    [crypto.createHash("sha256").update(playerToken).digest("hex"), {id:"player-account",role:"player"}]
  ]);
  const memberships = [];
  const created = [];
  const db = {
    async query(sql, params = []) {
      if (sql.includes("FROM anitos_sessions s JOIN anitos_users")) {
        const user = users.get(params[0]);
        return {rows:user ? [user] : []};
      }
      if (sql.includes("INSERT INTO anitos_campaigns")) {
        created.push({ownerId:params[1],title:params[2]});
        return {rows:[{id:params[0],owner_id:params[1],title:params[2],join_code:params[3]}]};
      }
      if (sql.includes("SELECT id,join_password_salt,join_password_hash FROM anitos_campaigns")) {
        assert.equal(params[0],"A1B2C3D4");
        return {rows:[{id:"campaign-target",join_password_salt:salt,join_password_hash:passwordHash}]};
      }
      if (sql.includes("INSERT INTO anitos_campaign_members")) {
        memberships.push({campaignId:params[0],userId:params[1]});
        return {rows:[]};
      }
      throw new Error("Unexpected query: "+sql);
    }
  };
  const app=express();
  app.use(express.json());
  registerAuthRoutes(app,express,db);
  const server=await new Promise(resolve=>{const listener=app.listen(0,"127.0.0.1",()=>resolve(listener))});
  const base="http://127.0.0.1:"+server.address().port;
  async function request(path,token,body){
    return fetch(base+path,{method:"POST",headers:{"content-type":"application/json",cookie:"anitos_session="+token},body:JSON.stringify(body)});
  }
  try {
    for (const [token,accountId] of [[playerToken,"player-account"],[masterToken,"master-account"]]) {
      const response=await request("/api/campaigns",token,{title:"Campanha "+accountId,campaignPassword:password});
      assert.equal(response.status,201,"any authenticated account can create a campaign");
      assert.equal(created.at(-1).ownerId,accountId,"the creator becomes owner of that campaign");
    }
    for (const [token,accountId] of [[masterToken,"master-account"],[playerToken,"player-account"]]) {
      const response=await request("/api/campaigns/join",token,{joinCode:"A1B2C3D4",campaignPassword:password});
      assert.equal(response.status,200,"any authenticated account can join a campaign");
      assert.equal(memberships.at(-1).userId,accountId,"the account joins as a member of that campaign");
    }
    console.log("Campaign-scoped roles tests passed.");
  } finally {
    await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
  }
}
main().catch(error=>{console.error(error);process.exitCode=1});
