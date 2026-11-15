const assert = require("node:assert/strict");
const express = require("express");
const {registerAuthRoutes} = require("../auth");

async function main() {
  const app = express();
  registerAuthRoutes(app, express, null);
  const server = await new Promise(resolve => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
  });
  const base = "http://127.0.0.1:" + server.address().port;
  async function send(body, contentType = "application/json") {
    return fetch(base + "/api/auth/login", {
      method: "POST",
      headers: {"content-type": contentType},
      body
    });
  }

  try {
    const unsupported = await send("{}", "text/plain");
    assert.equal(unsupported.status, 415, "API JSON routes reject non-JSON request bodies");

    const malformed = await send('{"username":');
    assert.equal(malformed.status, 400, "malformed JSON receives a structured 400 response");
    assert.equal(typeof (await malformed.json()).error, "string");

    let deeplyNested = "0";
    for (let i = 0; i < 26; i++) deeplyNested = '{"nested":' + deeplyNested + "}";
    const tooDeep = await send(deeplyNested);
    assert.equal(tooDeep.status, 400, "excessively nested JSON is rejected");
    assert.equal(typeof (await tooDeep.json()).error, "string");

    const tooLarge = await send(JSON.stringify({value: "x".repeat(300 * 1024)}));
    assert.equal(tooLarge.status, 413, "payloads above the default route limit are rejected");
    assert.equal(typeof (await tooLarge.json()).error, "string");
    const communityUpload = await fetch(base + "/api/communities", {
      method: "POST",
      headers: {"content-type": "application/json"},
      body: JSON.stringify({name: "Comunidade", category: "Roleplay", imageUrl: "x".repeat(600 * 1024)})
    });
    assert.equal(communityUpload.status, 503, "community creation accepts image payloads larger than the default API body limit before database availability is checked");


    console.log("API JSON body limit tests passed.");
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
