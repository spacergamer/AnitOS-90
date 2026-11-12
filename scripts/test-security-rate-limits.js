const assert = require("node:assert/strict");
const {consumeRateLimit,limitAuthAttempts,limitPostCreation} = require("../auth");

function makeDb() {
  const windows = new Map();
  return {
    async query(sql, params) {
      assert.match(sql, /INSERT INTO anitos_rate_limits/);
      const [keyHash, windowMs] = params;
      const now = Date.now();
      let bucket = windows.get(keyHash);
      if (!bucket || now - bucket.startedAt >= windowMs) {
        bucket = {startedAt: now, count: 0};
        windows.set(keyHash, bucket);
      }
      bucket.count++;
      return {rows: [{request_count: bucket.count}]};
    }
  };
}

async function invoke(middleware, req) {
  const result = {next:false,status:200,body:null};
  const res = {
    status(code){result.status=code;return this;},
    json(body){result.body=body;return this;}
  };
  await middleware(req,res,()=>{result.next=true;});
  return result;
}

async function main() {
  const db = makeDb();
  const key = "auth:ip:192.0.2.10:/api/auth/login";
  for (let attempt = 1; attempt <= 5; attempt++) {
    assert.equal(await consumeRateLimit(db, key, 5, 60_000), true, "attempt " + attempt + " should remain inside the configured limit");
  }
  assert.equal(await consumeRateLimit(db, key, 5, 60_000), false, "the sixth attempt must be blocked");
  assert.equal(await consumeRateLimit(db, "auth:ip:192.0.2.11:/api/auth/login", 5, 60_000), true, "a separate IP bucket must remain independent");

  const authDb = makeDb();
  const authLimit = limitAuthAttempts(authDb,{ipLimit:2,userLimit:2,windowMs:60_000});
  const authReq = {ip:"192.0.2.20",path:"/api/auth/login",body:{username:"alice"},app:{locals:{}}};
  assert.equal((await invoke(authLimit,authReq)).next,true);
  assert.equal((await invoke(authLimit,authReq)).next,true);
  const blockedAuth = await invoke(authLimit,authReq);
  assert.equal(blockedAuth.status,429,"auth middleware must return 429 after its configured threshold");

  const postDb = makeDb();
  const postLimit = limitPostCreation(postDb);
  const postReq = {ip:"192.0.2.30",path:"/api/posts",user:{id:"user-1"},app:{locals:{}}};
  for(let i=0;i<5;i++) assert.equal((await invoke(postLimit,postReq)).next,true,"the first five posts should be accepted");
  const blockedPost = await invoke(postLimit,postReq);
  assert.equal(blockedPost.status,429,"post creation middleware must block the sixth post in its window");
  console.log("Security rate-limit regression tests passed.");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
