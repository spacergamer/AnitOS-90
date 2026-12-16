"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");

const client=fs.readFileSync("public/tabletop.js","utf8");
const routes=fs.readFileSync("tabletop-routes.js","utf8");

const refresh=client.match(/async function refreshCampaignData\(refreshCharacters=false,silent=false\) \{([\s\S]*?)\n  \}\n  function renderCharacterTheater/);
assert.ok(refresh,"refreshCampaignData must remain the campaign refresh entry point.");
assert.match(refresh[1],/state\.sprites=payload\.sprites\|\|\[\]/,"campaign refresh must replace the local sprite list with the server snapshot.");
assert.match(refresh[1],/renderCharacterTools\(\)/,"campaign refresh must redraw sprite library and character theater.");
assert.match(client,/socket\.on\("tabletop:campaign:changed",payload=>\{[\s\S]*?startsWith\("sprite-"\)[\s\S]*?refreshCampaignData\(refreshCharacters\);/,"sprite changes must refresh both the library and placed character snapshots.");

const create=routes.match(/app\.post\("\/api\/campaigns\/:campaignId\/tabletop\/sprites"[\s\S]*?\n  \}\);/);
const update=routes.match(/app\.patch\("\/api\/tabletop\/sprites\/:spriteId"[\s\S]*?\n  \}\);/);
const remove=routes.match(/app\.delete\("\/api\/tabletop\/sprites\/:spriteId"[\s\S]*?\n  \}\);/);
assert.ok(create&&update&&remove,"all three sprite CRUD routes must exist.");
assert.match(create[0],/emitCampaignChange\(campaignId,"sprite-created"\)/,"creating a sprite must notify campaign members.");
assert.match(update[0],/emitCampaignChange\(sprite\.campaign_id,"sprite-updated"\)/,"updating a sprite must notify campaign members.");
assert.match(remove[0],/emitCampaignChange\(campaignId,"sprite-deleted"\)/,"deleting a sprite must notify campaign members.");
assert.match(routes,/const emitCampaignChange = \(campaignId,kind\)/,"sprite changes must use the shared campaign event contract.");


const assetDelete=routes.match(/app\.delete\("\/api\/tabletop\/assets\/:assetId"[\s\S]*?\n  \}\);\n\n  app\.post\("\/api\/tabletop\/maps\/:mapId\/objects"/);
assert.ok(assetDelete,"asset deletion route must remain available.");
assert.match(assetDelete[0],/anitos_tabletop_assets WHERE id=\$1 AND campaign_id=\$2 FOR UPDATE/,"asset deletion must lock the resource before checking references.");
assert.ok(assetDelete[0].indexOf('await client.query("COMMIT")')<assetDelete[0].indexOf("await storageDelete(storagePath)"),"storage cleanup must happen only after the database transaction commits.");
assert.match(assetDelete[0],/RETURNING map_id/,"asset removal must synchronize the actual deleted placements.");
assert.match(client,/result\.storage_cleanup_pending\?/, "the editor must surface deferred Storage cleanup instead of silently reporting full cleanup.");
assert.match(remove[0],/anitos_tabletop_sprites WHERE id=\$1 AND campaign_id=\$2 FOR UPDATE/,"sprite deletion must lock the sprite before checking token references.");
assert.match(remove[0],/error\.code==="23503"/,"concurrent reference conflicts must return a controlled conflict instead of an internal error.");

console.log("Tabletop campaign sprite synchronization tests passed.");
