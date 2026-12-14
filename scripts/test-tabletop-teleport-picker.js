const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("public/tabletop.html","utf8");
const tabletop=fs.readFileSync("public/tabletop.js","utf8");
const interactions=fs.readFileSync("public/tabletop-interactions.js","utf8");

assert.match(html,/id="eventPickDestination"/,"teleport editor exposes a map point picker");
assert.match(html,/id="eventDestinationPoint"/,"selected destination coordinates are announced");
assert.doesNotMatch(html,/id="eventX"|id="eventY"/,"manual coordinate inputs are removed");

assert.match(tabletop,/mapPointPicker:null/,"map editor stores a one-shot picker callback");
assert.match(tabletop,/point\.x<0\|\|point\.y<0\|\|point\.x>Number\(state\.map\.width\)/,"points outside the destination map are rejected");
assert.match(tabletop,/startMapPointPicker: callback => .*state\.readOnly/,"only an editable owner can start point picking");
assert.match(tabletop,/selectObject: id =>/,"source tile can be restored after choosing a destination");
assert.match(tabletop,/state\.mapPointPicker=null;\s*state\.map=state\.maps\.find/,"changing maps cancels any stale point picker");

assert.match(interactions,/bridge\.selectMap\(destinationMapId\)/,"picker switches to the selected destination map");
assert.match(interactions,/bridge\.startMapPointPicker\(point=>/,"destination is chosen by clicking the map");
assert.match(interactions,/point\.mapId!==pending\.destinationMapId/,"picker rejects a point from a different map");
assert.match(interactions,/bridge\.selectMap\(pending\.sourceMapId\)/,"source map is restored after choosing the point");
assert.match(interactions,/bridge\.selectObject\(pending\.objectId\)/,"source event tile is reselected");
assert.match(interactions,/config=\{destination_map_id:destinationMapId,x:point\.x,y:point\.y\}/,"saved teleport config uses the clicked coordinates");
assert.match(interactions,/data\.teleportObjectId===object\?\.id/,"picked coordinates stay associated with the event tile");

assert.match(interactions,/teleportPointDirty/,"a newly picked point is not overwritten by an in-flight refresh");

console.log("Tabletop teleport map picker tests passed.");
