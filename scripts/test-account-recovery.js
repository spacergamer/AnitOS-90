const assert = require("node:assert/strict");
const express = require("express");
const {registerAuthRoutes} = require("../auth");

async function main() {
  const users = new Map();
  const sessions = new Map();
  let sessionDeletes = 0;
  const db = {
    async query(sql, params = []) {
      if (sql.includes("INSERT INTO anitos_rate_limits")) return {rows:[{request_count:1}]};
      if (sql.includes("INSERT INTO anitos_users")) {
        const user = {
          id:params[0], display_name:params[1], employee_name:params[2], role:"player",
          password_salt:params[3], password_hash:params[4], is_premium:false, is_dev:false,
          username:params[5], public_code:params[6], recovery_salt:params[7], recovery_hash:params[8],
          recovery_code_salt:params[9], recovery_code_hash:params[10], recovery_code_expires_at:new Date(Date.now()+365*24*60*60*1000), profile_complete:false, moderation_status:"active"
        };
        users.set(user.id,user);
        return {rows:[{...user}]};
      }
      if (sql.includes("INSERT INTO anitos_sessions")) {
        sessions.set(params[0],params[1]);
        return {rows:[]};
      }
      if (sql.includes("SELECT id,recovery_salt,recovery_hash FROM anitos_users WHERE lower(username)=$1")) {
        const user=[...users.values()].find(row=>row.username.toLowerCase()===params[0]);
        return {rows:user?[{id:user.id,recovery_salt:user.recovery_salt,recovery_hash:user.recovery_hash}]:[]};
      }
      if (sql.includes("UPDATE anitos_users SET recovery_code_salt=$1,recovery_code_hash=$2")) {
        const user=users.get(params[2]);
        if(user){user.recovery_code_salt=params[0];user.recovery_code_hash=params[1];user.recovery_code_expires_at=new Date(Date.now()+365*24*60*60*1000);}
        return {rows:[]};
      }
      if (sql.includes("SELECT id,recovery_code_salt,recovery_code_hash,recovery_code_expires_at,moderation_status FROM anitos_users WHERE lower(username)=$1")) {
        const user=[...users.values()].find(row=>row.username.toLowerCase()===params[0]);
        return {rows:user?[{id:user.id,recovery_code_salt:user.recovery_code_salt,recovery_code_hash:user.recovery_code_hash,recovery_code_expires_at:user.recovery_code_expires_at,moderation_status:user.moderation_status}]:[]};
      }
      if (sql.includes("WITH consumed AS")) {
        const user=users.get(params[2]);
        if(!user||user.recovery_code_salt!==params[3]||user.recovery_code_hash!==params[4]||new Date(user.recovery_code_expires_at).getTime()<=Date.now())return {rows:[]};
        user.password_salt=params[0];user.password_hash=params[1];
        user.recovery_code_salt=null;user.recovery_code_hash=null;user.recovery_code_expires_at=null;
        for(const [tokenHash,userId] of sessions)if(userId===params[2])sessions.delete(tokenHash);
        sessionDeletes++;
        return {rows:[{id:user.id}]};
      }
      if (sql.includes("SELECT id,display_name,employee_name") && sql.includes("FROM anitos_users WHERE lower(username)=$1")) {
        const user=[...users.values()].find(row=>row.username.toLowerCase()===params[0]);
        return {rows:user?[{...user}]:[]};
      }
      throw new Error("Unexpected query in account recovery test: "+sql);
    }
  };

  const app=express();
  registerAuthRoutes(app,express,db);
  const server=await new Promise(resolve=>{const listener=app.listen(0,"127.0.0.1",()=>resolve(listener));});
  const base="http://127.0.0.1:"+server.address().port;
  async function post(path,body){
    return fetch(base+path,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
  }

  try{
    const registration=await post("/api/auth/register",{
      employeeName:"Ash Katarine Carter",username:"ash_carter",favoriteFood:"Pudim",
      favoriteAnimal:"Axolote",recoveryCode:"ABCDEFGHJKLMNPQR",password:"Senha1234!",confirmPassword:"Senha1234!"
    });
    assert.equal(registration.status,201,"registration should succeed without an email");
    const created=await registration.json();
    assert.equal(created.userTag,"ash_carter");
    assert.match(created.user.publicCode,/^\d{4}$/,"new accounts should receive a permanent four-digit public code");
    assert.equal(Object.hasOwn(created,"recoveryCode"),false,"recovery secrets must never be returned by the API");
    assert.equal(created.user.credentialsReady,true);
    assert.equal(created.user.profileComplete,false);
    const username=created.userTag;

    const wrongCode=await post("/api/auth/recover-account",{
      username,recoveryCode:"WRONGRECOVERYCODE",
      password:"NovaSenha123!",confirmPassword:"NovaSenha123!"
    });
    assert.equal(wrongCode.status,403,"an invalid recovery code must be rejected");

    const reveal=await post("/api/auth/reveal-recovery-code",{
      username,favoriteFood:" pudim ",favoriteAnimal:"AXOLOTE",newRecoveryCode:"BCDEFGHJKLMNPQRS"
    });
    assert.equal(reveal.status,200,"valid recovery answers should register a new code");
    const revealed=await reveal.json();
    assert.equal(Object.hasOwn(revealed,"recoveryCode"),false,"recovery secrets must never be returned by the API");
    users.get(created.user.id).recovery_code_expires_at=new Date(Date.now()-1000);
    const expiredCode=await post("/api/auth/recover-account",{
      username,recoveryCode:"BCDEFGHJKLMNPQRS",
      password:"NovaSenha123!",confirmPassword:"NovaSenha123!"
    });
    assert.equal(expiredCode.status,403,"expired recovery codes must be rejected");

    const renewed=await post("/api/auth/reveal-recovery-code",{
      username,favoriteFood:"Pudim",favoriteAnimal:"Axolote",newRecoveryCode:"CDEFGHJKLMNPQRST"
    });
    assert.equal(renewed.status,200,"valid recovery answers should renew an expired code");

    const codeRecovery=await post("/api/auth/recover-account",{
      username,recoveryCode:"CDEFGHJKLMNPQRST",
      password:"NovaSenha123!",confirmPassword:"NovaSenha123!"
    });
    assert.equal(codeRecovery.status,200,"the recovery code should reset the password");
    assert.equal(sessionDeletes,1,"successful recovery must invalidate existing sessions");
    const reusedCode=await post("/api/auth/recover-account",{
      username,recoveryCode:"CDEFGHJKLMNPQRST",
      password:"OutraSenha123!",confirmPassword:"OutraSenha123!"
    });
    assert.equal(reusedCode.status,403,"a recovery code must be single-use");

    const login=await post("/api/auth/login",{username,password:"NovaSenha123!"});
    assert.equal(login.status,200,"the new password must work with username and account number");
    const loginPayload=await login.json();
    assert.equal(loginPayload.user.credentialsReady,false,"the consumed recovery code must be invalidated after password reset");

    const oldPassword=await post("/api/auth/login",{username,password:"Senha1234!"});
    assert.equal(oldPassword.status,401,"the old password must stop working after recovery");

    const badUsername=await post("/api/auth/recover-account",{
      username:"a",recoveryCode:revealed.recoveryCode,
      password:"OutraSenha123!",confirmPassword:"OutraSenha123!"
    });
    assert.equal(badUsername.status,400,"invalid usernames must be rejected");

    users.get(created.user.id).moderation_status="banned";
    const bannedRecovery=await post("/api/auth/recover-account",{
      username,recoveryCode:"CDEFGHJKLMNPQRST",
      password:"OutraSenha123!",confirmPassword:"OutraSenha123!"
    });
    assert.equal(bannedRecovery.status,403,"banned accounts must not recover access");

    console.log("Username account recovery tests passed.");
  }finally{
    await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
