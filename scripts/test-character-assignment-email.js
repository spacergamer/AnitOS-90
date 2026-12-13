const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const express = require("express");
const {registerAuthRoutes} = require("../auth");

async function main() {
  const masterToken = "a".repeat(64);
  const playerToken = "b".repeat(64);
  const hashes = new Map([
    [crypto.createHash("sha256").update(masterToken).digest("hex"), {id:"master-1",username:"mestre",employee_name:"Mestre",display_name:"Nome de Exibição Mestre",role:"master"}],
    [crypto.createHash("sha256").update(playerToken).digest("hex"), {id:"player-1",username:"jogador",employee_name:"Jogador",display_name:"Nome de Exibição Jogador",role:"player"}]
  ]);
  const calls = [];
  const db = {
    async query(sql, params = []) {
      calls.push({sql:sql.replace(/\\s+/g," ").trim(),params});
      if (/^(BEGIN|COMMIT|ROLLBACK)$/.test(sql.trim())) return {rows:[]};
      if (sql.includes("FROM anitos_sessions s JOIN anitos_users")) {
        const user=hashes.get(params[0]);
        return {rows:user?[user]:[]};
      }
      if (sql.includes("SELECT id,campaign_id FROM anitos_characters WHERE id=$1 AND owner_id=$2")) {
        assert.ok(["character-1","character-2"].includes(params[0]));
        return params[1] === "master-1" ? {rows:[{id:params[0],campaign_id:"campaign-1"}]} : {rows:[]};
      }
      if (sql.includes("SELECT u.id,u.display_name,u.username FROM anitos_users u") && sql.includes("lower(u.username)=$2")) {
        assert.equal(params[0],"campaign-1");
        if (params[1] === "mestre") return {rows:[{id:"master-1",display_name:"Nome de Exibição Mestre",username:"mestre"}]};
        assert.equal(params[1],"jogador");
        return {rows:[{id:"player-1",display_name:"Nome de Exibição Jogador",username:"jogador"}]};
      }
      if (sql.includes("SELECT u.id,u.display_name,u.username FROM anitos_users u") && sql.includes("u.id=$2")) {
        if (params[1] === "master-1") return {rows:[{id:"master-1",display_name:"Nome de Exibição Mestre",username:"mestre"}]};
        if (params[1] === "player-1") return {rows:[{id:"player-1",display_name:"Nome de Exibição Jogador",username:"jogador"}]};
      }
      if (sql.includes("UPDATE anitos_characters SET assigned_player_id=NULL")) return {rows:[]};
      if (sql.includes("UPDATE anitos_characters SET assigned_player_id=$1")) {
        return params[2] === "master-1" ? {rows:[{id:params[1],campaign_id:"campaign-1",name:params[1]==="character-2"?"Outro personagem":"Personagem",assigned_player_id:params[0]}]} : {rows:[]};
      }
      if (sql.includes("UPDATE anitos_characters SET name=COALESCE")) return params[3] === "master-1" ? {rows:[{id:params[2]}]} : {rows:[]};
      throw new Error("Unexpected query: "+sql);
    },
    async connect() { return {query:this.query.bind(this),release(){}}; }
  };
  const app=express();app.use(express.json());registerAuthRoutes(app,express,db);
  const server=await new Promise(resolve=>{const listener=app.listen(0,"127.0.0.1",()=>resolve(listener))});
  const base="http://127.0.0.1:"+server.address().port;
  async function post(path,token,body){return fetch(base+path,{method:"POST",headers:{"content-type":"application/json",cookie:"anitos_session="+token},body:JSON.stringify(body)})}
  async function patch(path,token,body){return fetch(base+path,{method:"PATCH",headers:{"content-type":"application/json",cookie:"anitos_session="+token},body:JSON.stringify(body)})}
  try {
    const assigned=await post("/api/characters/character-1/assign",masterToken,{playerUsername:" JOGADOR "});
    assert.equal(assigned.status,200,"Master should assign by case-insensitive username");
    assert.equal((await assigned.json()).character.assigned_player_id,"player-1");
    const byHandle=await post("/api/characters/character-1/assign",masterToken,{playerUsername:"@Jogador"});
    assert.equal(byHandle.status,200,"Master should assign by case-insensitive username");
    assert.equal((await byHandle.json()).character.assigned_player_id,"player-1");
    const moved=await post("/api/characters/character-2/assign",masterToken,{playerUsername:"jogador"});
    assert.equal(moved.status,200,"A player can be moved to another character");
    assert.equal((await moved.json()).character.assigned_player_id,"player-1");
    const selfAssigned=await post("/api/characters/character-1/assign",masterToken,{playerUsername:"@Mestre"});
    assert.equal(selfAssigned.status,200,"A master should be able to assign a character to themselves");
    const selfBody=await selfAssigned.json();
    assert.equal(selfBody.character.assigned_player_id,"master-1");
    assert.equal(selfBody.character.assigned_player_handle,"mestre","Assignment handles must expose the actual @username, not the display name");
    assert.ok(calls.some(call=>call.sql.includes("UPDATE anitos_characters SET assigned_player_id=NULL")&&call.params[3]==="character-2"),
      "Reassignment must clear the player's previous character in the campaign");
    const removed=await post("/api/characters/character-2/assign",masterToken,{playerUsername:""});
    assert.equal(removed.status,200,"Master should be able to remove an assignment");
    assert.equal((await removed.json()).character.assigned_player_id,null);
    const invalid=await post("/api/characters/character-1/assign",masterToken,{playerUsername:"bad username"});
    assert.equal(invalid.status,400,"Invalid username must be rejected");
    const playerAssign=await post("/api/characters/character-1/assign",playerToken,{playerUsername:"jogador"});
    assert.equal(playerAssign.status,404,"assignment is denied because the player does not own the campaign character, not because of account role");
    const playerEdit=await patch("/api/characters/character-1",playerToken,{data:{hp:999}});
    assert.equal(playerEdit.status,404,"editing is denied because the player does not own the character, not because of account role");
    assert.equal(calls.filter(c=>c.sql.includes("UPDATE anitos_characters SET assigned_player_id=$1")).length,5,
      "Only campaign-owner assignment and unassignment requests should update the database");
    console.log("Character assignment-by-username and player read-only tests passed.");
  } finally {await new Promise((resolve,reject)=>server.close(err=>err?reject(err):resolve()))}
}
main().catch(error=>{console.error(error);process.exitCode=1});
