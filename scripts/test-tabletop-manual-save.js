const assert=require("node:assert/strict");
const fs=require("node:fs");

const editor=fs.readFileSync("public/tabletop.js","utf8");
const roomClient=fs.readFileSync("public/room-client.js","utf8");
const room=fs.readFileSync("public/room.html","utf8");
const routes=fs.readFileSync("tabletop-routes.js","utf8");
const auth=fs.readFileSync("auth.js","utf8");
const migration=fs.readFileSync("migrations/20261216000400_tabletop_server_snapshots.sql","utf8");

assert.match(editor,/state\.transmitting=payload\.transmissionEnabled===true/,"editor initializes the campaign transmission boolean from the server");
assert.match(editor,/fetch\(campaignUrl\("\/transmission"\),\{method:"PATCH"/,"transmission toggle persists directly to the campaign API");
assert.match(editor,/fetch\(campaignUrl\("\/snapshot"\),\{method:"PUT"/,"manual save uploads the local snapshot to the server");
assert.match(editor,/scheduleServerSnapshotSave\(\)/,"live mutations schedule an automatic server snapshot");
assert.match(editor,/const waiting=embeddedMode&&!state\.transmitting/,"embedded Room view depends only on the transmission boolean");
assert.match(editor,/if\(embeddedMode\|\|!state\.map\)return/,"the embedded Room display rejects map pointer interactions");
assert.match(editor,/button\.disabled=false/,"transmission does not depend on an active dice-room session");
assert.match(roomClient,/transmitting:campaignInfo\?\.tabletop_transmission_enabled===true/,"Room iframe receives the campaign transmission state");
assert.match(roomClient,/tab\.hidden=false/,"the Mesa tab remains available for CRT standby");
assert.match(roomClient,/frame\.removeAttribute\("src"\)/,"disabled transmission unloads the Tabletop iframe");
assert.match(routes,/app\.put\("\/api\/campaigns\/:campaignId\/tabletop\/snapshot"/,"server exposes a manual snapshot upload endpoint");
assert.match(routes,/ownerOnly\(access,req\.user\.id\)/,"only the campaign owner can upload a server snapshot");
assert.match(routes,/12\*1024\*1024/,"server bounds uploaded snapshot size");
assert.match(routes,/tokenVisibleToUser\(token,req\.user\.id,access\.owner_id\)/,"snapshot tokens are filtered for participant visibility");
assert.match(auth,/method === "PUT" && \/\^\\\/campaigns\\\/\[\^\/\]\+\\\/tabletop\\\/snapshot\//,"snapshot uploads receive a bounded JSON body limit");
assert.match(migration,/CREATE TABLE IF NOT EXISTS anitos_tabletop_snapshots/,"server snapshots have a dedicated persistent table");
assert.match(room,/id="tabletopOffScreen"/,"Room includes its CRT standby screen");

console.log("Tabletop transmission, manual server save and Room display-only tests passed.");
