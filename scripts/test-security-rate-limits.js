const assert = require("node:assert/strict");
const {consumeRateLimit} = require("../auth");

async function main() {
  const windows = new Map();
  const db = {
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

  const key = "auth:ip:192.0.2.10:/api/auth/login";
  for (let attempt = 1; attempt <= 5; attempt++) {
    assert.equal(await consumeRateLimit(db, key, 5, 60_000), true, "attempt " + attempt + " should remain inside the configured limit");
  }
  assert.equal(await consumeRateLimit(db, key, 5, 60_000), false, "the sixth attempt must be blocked");
  assert.equal(await consumeRateLimit(db, "auth:ip:192.0.2.11:/api/auth/login", 5, 60_000), true, "a separate IP bucket must remain independent");
  assert.equal(await consumeRateLimit(db, "posts:user:user-1", 5, 10 * 60_000), true, "post creation has its own user bucket");
  console.log("Security rate-limit regression tests passed.");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
