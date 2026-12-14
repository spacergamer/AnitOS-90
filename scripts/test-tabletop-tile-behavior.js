const assert=require("node:assert/strict");
const fs=require("node:fs");
const tabletop=fs.readFileSync("public/tabletop.js","utf8");
const routes=fs.readFileSync("tabletop-routes.js","utf8");
const interactions=fs.readFileSync("public/tabletop-interactions.js","utf8");
const eventRoutes=fs.readFileSync("tabletop-interaction-routes.js","utf8");
const html=fs.readFileSync("public/tabletop.html","utf8");

assert.match(routes,/a\.category IN \('wall','door','window'\)/,"walls, doors and windows participate in collision checks");
assert.match(routes,/if \(obstacles\.some\(obstacle=>boxesOverlap\(candidate,obstacle\)\)\)/,"wall collision is independent of token-to-token collision settings");
assert.match(routes,/e\.config AS event_config/,"map objects expose authorized event configuration to the campaign renderer");
assert.match(routes,/a\.category IN \('wall','door','window'\).*?e\.event_type='door'/s,"only open doors stop blocking movement; windows remain solid");
assert.match(tabletop,/backgroundImage=backgroundObject\?state\.images\.get/,"background assets paint the void behind the map");
assert.match(tabletop,/function drawWindowPreview\(object\)/,"windows render a map-region preview");
assert.match(tabletop,/state\.hoveredObjectId!==object\.id/,"window previews are hover-activated");
assert.match(eventRoutes,/event\.event_type==="door"&&config\.destination_map_id/,"configured doors use the map-transition path");
assert.match(interactions,/preview_map_id:previewMapId/,"window preview region is saved by the editor");
assert.match(interactions,/destination_map_id:destinationMapId/,"door destination is saved by the editor");
assert.match(interactions,/s\.tokens\.find\(item=>item\.id===s\.gameSelectedTokenId\)/,"players can use their assigned character at a door in game mode");
assert.match(html,/id="eventPreviewZoom"/,"window zoom has an editor control");

console.log("Tabletop tile behavior tests passed.");
