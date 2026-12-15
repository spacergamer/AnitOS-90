const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const express = require("express");
const {
  SCRIPT_HASHES,
  buildContentSecurityPolicy,
  applyHttpSecurity,
  protectApiRequest,
  allowSocketOrigin
} = require("../http-security");

const htmlFiles = [
  "public/home.html",
  "public/campaigns.html",
  "public/friends.html",
  "public/profiles.html",
  "public/board.html",
  "public/community.html",
  "public/mail.html",
  "public/room.html",
  "public/login.html",
  "public/home_old.html",
  "public/account.html",
  "public/help.html",
  "public/support.html",
  "public/tabletop.html"
];

for (const path of htmlFiles) {
  const html = fs.readFileSync(path, "utf8");
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
    .map(match => match[1])
    .filter(script => script.trim());
  for (const script of scripts) {
    const hash = "'sha256-" + crypto.createHash("sha256").update(script, "utf8").digest("base64") + "'";
    assert.ok(SCRIPT_HASHES.includes(hash), "CSP must authorize the exact inline script in " + path + ": " + hash);
  }
}

const normalPolicy = buildContentSecurityPolicy({path: "/home"});
const boardPolicy = buildContentSecurityPolicy({path: "/anitopeboard/"});
const tabletopPolicy = buildContentSecurityPolicy({path: "/tabletop.html"});
assert.match(normalPolicy, /script-src 'self'/);
assert.doesNotMatch(normalPolicy.split(";").find(part => part.trim().startsWith("script-src ")), /unsafe-inline/);
assert.match(normalPolicy, /script-src-attr 'none'/);
assert.match(boardPolicy, /script-src-attr 'unsafe-inline'/);
assert.match(normalPolicy, /object-src 'none'/);
assert.match(normalPolicy, /frame-ancestors 'none'/);
assert.match(normalPolicy, /base-uri 'self'/);
assert.match(normalPolicy, /frame-src 'self' https:\/\/www\.youtube-nocookie\.com/);
assert.match(tabletopPolicy, /frame-ancestors 'self'/);
assert.doesNotMatch(tabletopPolicy, /frame-ancestors 'none'/);
assert.equal(SCRIPT_HASHES.length, 47);

async function main() {
  const app = express();
  app.set("trust proxy", 1);
  applyHttpSecurity(app);
  app.use("/api", protectApiRequest);
  app.get("/home", (_req, res) => res.send("home"));
  app.get("/anitopeboard/", (_req, res) => res.send("board"));
  app.get("/tabletop.html", (_req, res) => res.send("tabletop"));
  app.post("/api/mutate", (_req, res) => res.json({ok: true}));

  const server = await new Promise(resolve => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
  });
  const base = "http://127.0.0.1:" + server.address().port;
  try {
    const secure = await fetch(base + "/home", {headers: {"x-forwarded-proto": "https"}});
    assert.equal(secure.status, 200);
    assert.equal(secure.headers.get("x-powered-by"), null);
    assert.equal(secure.headers.get("x-content-type-options"), "nosniff");
    assert.equal(secure.headers.get("x-frame-options"), "DENY");
    assert.equal(secure.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
    assert.match(secure.headers.get("strict-transport-security") || "", /max-age=31536000/);
    assert.match(secure.headers.get("content-security-policy") || "", /script-src-attr 'none'/);

    const board = await fetch(base + "/anitopeboard/");
    assert.match(board.headers.get("content-security-policy") || "", /script-src-attr 'unsafe-inline'/);

    const tabletop = await fetch(base + "/tabletop.html");
    assert.equal(tabletop.headers.get("x-frame-options"), "SAMEORIGIN");
    assert.match(tabletop.headers.get("content-security-policy") || "", /frame-ancestors 'self'/);

    const sameOrigin = await fetch(base + "/api/mutate", {
      method: "POST",
      headers: {origin: base, "sec-fetch-site": "same-origin"}
    });
    assert.equal(sameOrigin.status, 200, "same-origin browser mutations remain allowed");

    const crossOrigin = await fetch(base + "/api/mutate", {
      method: "POST",
      headers: {origin: "https://attacker.example"}
    });
    assert.equal(crossOrigin.status, 403, "cross-origin mutations are blocked");

    const schemeMismatch = await fetch(base + "/api/mutate", {
      method: "POST",
      headers: {origin: base.replace("http://", "https://")}
    });
    assert.equal(schemeMismatch.status, 403, "scheme changes are cross-origin even when the host matches");

    const crossSite = await fetch(base + "/api/mutate", {
      method: "POST",
      headers: {"sec-fetch-site": "cross-site"}
    });
    assert.equal(crossSite.status, 403, "Fetch Metadata blocks cross-site mutations");

    const noBrowserMetadata = await fetch(base + "/api/mutate", {method: "POST"});
    assert.equal(noBrowserMetadata.status, 200, "non-browser clients without browser metadata remain compatible");

    const socketAllowed = await new Promise(resolve => allowSocketOrigin({headers: {origin: base, host: "127.0.0.1:" + server.address().port}}, (_err, allowed) => resolve(allowed)));
    const socketDenied = await new Promise(resolve => allowSocketOrigin({headers: {origin: "https://attacker.example", host: "127.0.0.1:" + server.address().port}}, (_err, allowed) => resolve(allowed)));
    const socketSchemeMismatch = await new Promise(resolve => allowSocketOrigin({headers: {origin: base.replace("http://", "https://"), host: "127.0.0.1:" + server.address().port}}, (_err, allowed) => resolve(allowed)));
    assert.equal(socketAllowed, true);
    assert.equal(socketDenied, false);
    assert.equal(socketSchemeMismatch, false);

    console.log("HTTP security headers, CSP, CSRF and socket-origin tests passed.");
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

const auth = fs.readFileSync("auth.js", "utf8");
const serverSource = fs.readFileSync("server.js", "utf8");
assert.match(auth, /HttpOnly; SameSite=Lax; Max-Age=.*Priority=High/);
assert.match(auth, /process\.env\.NODE_ENV === "production" \|\| process\.env\.RENDER === "true"/);
assert.match(auth, /app\.use\("\/api", limitApiRequests\(db\), protectApiRequest, parseApiJson\)/);
const securityModule = fs.readFileSync("http-security.js", "utf8");
assert.match(securityModule, /app\.disable\("x-powered-by"\)/);
assert.match(serverSource, /applyHttpSecurity\(app\)/);
assert.match(serverSource, /allowRequest:\(req,callback\)=>allowSocketOrigin/);
assert.match(serverSource, /security\.socket_origin/);

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
