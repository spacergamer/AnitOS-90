"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");

const client=fs.readFileSync("public/tabletop.js","utf8");
const routes=fs.readFileSync("tabletop-routes.js","utf8");

const refresh=client.match(/async function refreshCampaignData\(refreshCharacters=false\) \{([\s\S]*?)\n  \}\n  function renderCharacterTheater/);
assert.ok(refresh,"refreshCampaignData must remain the campaign refresh entry point.");
assert.match(refresh[1],/state\.sprites=payload\.sprites\|\|\[\]/,"campaign refresh must replace the local sprite list with the server snapshot.");
assert.match(refresh[1],/renderCharacterTools\(\)/,"campaign refresh must redraw sprite library and character theater.");
assert.match(client,/socket\.on\("tabletop:campaign:changed",payload=>\{\s*if\(payload\?\.campaign_id===campaignId\)refreshCampaignData\(false\);/,"campaign change events must refresh sprite data without forcing a full map-character reload.");

const create=routes.match(/app\.post\("\/api\/campaigns\/:campaignId\/tabletop\/sprites"[\s\S]*?\n  \}\);/);
const update=routes.match(/app\.patch\("\/api\/tabletop\/sprites\/:spriteId"[\s\S]*?\n  \}\);/);
const remove=routes.match(/app\.delete\("\/api\/tabletop\/sprites\/:spriteId"[\s\S]*?\n  \}\);/);
assert.ok(create&&update&&remove,"all three sprite CRUD routes must exist.");
assert.match(create[0],/emitCampaignChange\(campaignId,"sprite-created"\)/,"creating a sprite must notify campaign members.");
assert.match(update[0],/emitCampaignChange\(sprite\.campaign_id,"sprite-updated"\)/,"updating a sprite must notify campaign members.");
assert.match(remove[0],/emitCampaignChange\(sprite\.campaign_id,"sprite-deleted"\)/,"deleting a sprite must notify campaign members.");
assert.match(routes,/const emitCampaignChange = \(campaignId,kind\)/,"sprite changes must use the shared campaign event contract.");
console.log("Tabletop campaign sprite synchronization tests passed.");
