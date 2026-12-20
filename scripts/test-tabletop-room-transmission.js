const assert=require("node:assert/strict");
const fs=require("node:fs");

const room=fs.readFileSync("public/room.html","utf8");
const roomClient=fs.readFileSync("public/room-client.js","utf8");
const routes=fs.readFileSync("tabletop-routes.js","utf8");
const auth=fs.readFileSync("auth.js","utf8");
const logo=fs.readFileSync("img/dvdlogo-01.svg","utf8");

assert.match(routes,/app\.patch\("\/api\/campaigns\/:campaignId\/tabletop\/transmission"/,"campaign transmission endpoint exists");
assert.match(routes,/WHERE id=\$2 AND owner_id=\$3 RETURNING tabletop_transmission_enabled/,"only campaign owner can toggle transmission");
assert.match(routes,/tabletop:transmission:changed/,"transmission changes broadcast to campaign room");
assert.match(routes,/transmissionEnabled:access\.tabletop_transmission_enabled!==false/,"Tabletop snapshot exposes transmission state");
assert.match(auth,/c\.tabletop_transmission_enabled/,"campaign context exposes transmission state");
assert.match(room,/src="\/img\/dvdlogo-01\.svg"/,"Room uses the original DVD logo asset");
assert.match(roomClient,/function applyTabletopTransmission\(_enabled\)/,"Room forces the maintenance renderer regardless of transmission state");
assert.match(roomClient,/const maintenanceUrl="\/tabletop\.html\?maintenance=1&embed=1"/,"Room always loads the maintenance screen instead of the interactive Tabletop");
assert.match(roomClient,/socket\.on\("tabletop:transmission:changed"/,"Room reacts to campaign transmission changes");
assert.match(roomClient,/requestAnimationFrame\(animateDvd\)/,"CRT standby screen animates the DVD logo");
assert.match(room,/src="\/room-client\.js"/,"Room loads its same-origin client script externally for CSP compatibility");
assert.match(logo,/<svg\b/,"the original DVD logo is a valid SVG asset");

console.log("Tabletop Room transmission gate and CRT standby tests passed.");
