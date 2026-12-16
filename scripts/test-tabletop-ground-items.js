"use strict";
const fs=require("node:fs");
const route=fs.readFileSync("tabletop-interaction-routes.js","utf8");
const ui=fs.readFileSync("public/tabletop-interactions.js","utf8");
const html=fs.readFileSync("public/tabletop.html","utf8");
const migration=fs.readFileSync("migrations/20261214000400_tabletop_ground_items.sql","utf8");
for(const term of ["anitos_tabletop_ground_items","/ground-items","FOR UPDATE OF gi","grantItem(client,ground.campaign_id","campaignAccess(ground.campaign_id","canUseCharacter(ground.campaign_id","tabletop:loot:updated"])if(!route.includes(term))throw Error("API incompleta: "+term);
for(const term of ["groundItems","placeGroundItem","takeGroundItem"])if(!ui.includes(term))throw Error("UI incompleta: "+term);
for(const term of ["placeGroundItem","groundItemList"])if(!html.includes(term))throw Error("HTML incompleto: "+term);
for(const term of ["PRIMARY KEY","object_id text NOT NULL UNIQUE","quantity BETWEEN 1 AND 999","ENABLE ROW LEVEL SECURITY"])if(!migration.includes(term))throw Error("Migração incompleta: "+term);

const placeRouteCount=route.split('app.post("/api/tabletop/maps/:mapId/ground-items"').length-1;
const takeRouteCount=route.split('app.post("/api/tabletop/ground-items/:groundItemId/take"').length-1;
if(placeRouteCount!==1)throw Error("A rota de posicionamento no chão deve ser registrada uma única vez; encontradas: "+placeRouteCount);
if(takeRouteCount!==1)throw Error("A rota de coleta no chão deve ser registrada uma única vez; encontradas: "+takeRouteCount);
if(route.includes("tabletop:ground-item:updated")||ui.includes("tabletop:ground-item:updated"))throw Error("O evento legado de ground item não deve permanecer após a consolidação.");
if(!route.includes('emit("tabletop:loot:updated"'))throw Error("As alterações de itens no chão devem usar o evento canônico tabletop:loot:updated.");

const tabletopRoutes=fs.readFileSync("tabletop-routes.js","utf8");
const interactions=fs.readFileSync("public/tabletop-interactions.js","utf8");
assert.match(route,/const visibleContainers=containers\.rows\.filter\(container=>owner\|\|!container\.is_locked\)/,"players do not receive stock from locked containers");
assert.match(route,/owner\?db\.query\("SELECT id,name,description,item_type,stackable,max_stack FROM anitos_tabletop_items/,"item catalog is restricted to the owner");
assert.match(route,/const safeEvents=events\.rows\.map\(event=>\{[\s\S]*?config:null/,"hidden event configuration is redacted for players");
assert.match(route,/groundItems:groundItems\.rows,events:safeEvents,items:items\.rows/,"interaction response returns the filtered event and item data");
assert.equal((route.match(/groundItems:groundItems\.rows/g)||[]).length,1,"groundItems response key is emitted only once");
assert.match(tabletopRoutes,/safeObject\.event_config=safeObject\.event_type==="door"[\s\S]*?:null/,"campaign map payload also redacts hidden event configuration");
assert.match(route,/function isWithinInteractionRange\(actor,target,gridSize\)/,"server enforces an interaction radius based on map grid size");
assert.match(route,/async function characterNearObject\(mapId,objectId,characterId\)/,"character interactions require a token on the same map");
assert.match(route,/characterNearObject\(container\.map_id,container\.object_id,characterId\)/,"chest pickup validates character proximity");
assert.match(route,/characterNearObject\(ground\.map_id,ground\.object_id,characterId\)/,"ground pickup validates character proximity");
assert.match(route,/isWithinInteractionRange\(token,\{x:event\.object_x/,"door and teleport activation validates token proximity");
assert.match(route,/characterNearObject\(event\.map_id,event\.object_id,characterId\)/,"item-granting triggers validate character proximity");
const chestTake=route.slice(route.indexOf('app.post("/api/tabletop/containers/:containerId/take"'),route.indexOf('app.post("/api/tabletop/maps/:mapId/ground-items"'));
assert.ok(chestTake.indexOf('client.query("BEGIN")')<chestTake.indexOf('FOR UPDATE OF c'),"chest lock is acquired inside the transaction");
assert.match(chestTake,/if\(container\.is_locked\)\{await client\.query\("ROLLBACK"\)/,"locked state is checked while holding the transaction lock");
assert.match(interactions,/if\(event\.event_type==="teleport"\|\|event\.event_type==="door"\)\{/,"client sends token identity even when hidden event configuration is redacted");

assert.match(route,/interaction:updated.*event\.event_type\}\)/,"socket interaction updates must omit event configuration");
console.log("Tabletop ground items and interaction security tests passed.");
