const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");
const {createSecurityAuditor} = require("../security-audit");

async function main() {
  const calls = [];
  const db = {
    async query(sql, params = []) {
      calls.push({sql, params});
      return {rows: []};
    }
  };
  const secret = "audit-test-secret";
  const previous = process.env.ANITOS_AUDIT_SECRET;
  process.env.ANITOS_AUDIT_SECRET = secret;
  try {
    const record = createSecurityAuditor(db);
    const req = {ip:"203.0.113.42",path:"/api/auth/login",url:"/api/auth/login?secret=never-store"};
    const rawUsername = "test-user";
    assert.equal(await record(req,"auth.login","failure",{identity:rawUsername,reason:"invalid_credentials",password:"must-not-be-stored"}),true);
    const insert = calls[0];
    assert.match(insert.sql,/INSERT INTO anitos_security_events/);
    assert.equal(insert.params[0],"auth.login");
    assert.equal(insert.params[1],"failure");
    const expectedIp = crypto.createHmac("sha256",secret).update("203.0.113.42").digest("hex");
    const expectedIdentity = crypto.createHmac("sha256",secret).update(rawUsername).digest("hex");
    assert.equal(insert.params[2],expectedIp);
    assert.equal(insert.params[3],expectedIdentity);
    assert.equal(insert.params[4],"/api/auth/login");
    assert.equal(insert.params[5],JSON.stringify({reason:"invalid_credentials"}));
    assert.doesNotMatch(JSON.stringify(insert.params),/203\.0\.113\.42|test-user|must-not-be-stored|never-store/);

    for(let i=0;i<499;i++) await record(req,"security.rate_limit","blocked",{reason:"auth_attempt_limit"});
    assert.equal(calls.filter(call=>/DELETE FROM anitos_security_events/.test(call.sql)).length,1,"retention cleanup should run every 500 successful writes");
    assert.equal(await createSecurityAuditor(null)(req,"auth.login","success",{}),false,"audit is a no-op without a database");

    const auth = fs.readFileSync("auth.js","utf8");
    const http = fs.readFileSync("http-security.js","utf8");
    const server = fs.readFileSync("server.js","utf8");
    assert.match(auth,/app\.get\("\/api\/security\/events", requireAuth/);
    assert.match(auth,/if \(!req\.user\.dev\)/);
    assert.match(auth,/auth\.login",\s*"success"/);
    assert.match(auth,/auth\.recovery",\s*"success"/);
    assert.match(auth,/auth\.recovery_code\.rotate",\s*"success"/);
    assert.match(http,/security\.csrf/);
    assert.match(server,/security\.socket_origin/);
    console.log("Security audit logging and access-control tests passed.");
  } finally {
    if(previous===undefined) delete process.env.ANITOS_AUDIT_SECRET;
    else process.env.ANITOS_AUDIT_SECRET=previous;
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
