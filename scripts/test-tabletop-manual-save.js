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
assert.match(editor,/const waiting=embeddedMode&&!state\.transmitting&&!state\.canEdit/,"only participants see CRT standby while the owner keeps the local editor available");
assert.match(editor,/if\(\(embeddedMode&&!state\.canEdit\)\|\|!state\.map\)return/,"the embedded Room blocks map editing only for non-owners");
assert.match(editor,/setEditingEnabled\(state\.canEdit\)/,"the owner retains editing controls while transmission is off");
assert.match(editor,/saveLocalButton"\)\.addEventListener\("click",\(\)=>saveLocalSnapshot\(\{forceServer:true\}\)\)/,"manual Save uploads the local snapshot to the server without enabling transmission");
assert.match(editor,/path\.endsWith\("\/objects\/batch"\)&&method==="POST"&&state\.map/,"local mode implements batch tile painting instead of silently dropping the operation");
assert.match(editor,/button\.disabled=false/,"transmission does not depend on an active dice-room session");
assert.match(roomClient,/transmitting:campaignInfo\?\.tabletop_transmission_enabled===true/,"Room iframe receives the campaign transmission state");
assert.match(roomClient,/tab\.hidden=false/,"the Mesa tab remains available for CRT standby");
assert.match(roomClient,/const maintenanceUrl="\/tabletop\.html\?maintenance=1&embed=1"/,"Room always loads the maintenance screen");
assert.match(routes,/app\.put\("\/api\/campaigns\/:campaignId\/tabletop\/snapshot"/,"server exposes a manual snapshot upload endpoint");
assert.match(routes,/ownerOnly\(access,req\.user\.id\)/,"only the campaign owner can upload a server snapshot");
assert.match(routes,/14\*1024\*1024/,"server bounds uploaded snapshot size");
assert.doesNotMatch(routes,/tokens:\(Array\.isArray\(storedSnapshot\.tokens/,"participants load live tokens instead of stale saved token positions");
assert.match(auth,/method === "PUT".*tabletop.*snapshot/,"snapshot uploads receive a bounded JSON body limit");
assert.match(migration,/CREATE TABLE IF NOT EXISTS anitos_tabletop_snapshots/,"server snapshots have a dedicated persistent table");
assert.match(room,/id="tabletopOffScreen"/,"Room includes its CRT standby screen");

console.log("Tabletop local editing, manual server save and Room transmission tests passed.");
