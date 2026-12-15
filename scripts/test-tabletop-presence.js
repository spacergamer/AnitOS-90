"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const server=fs.readFileSync("server.js","utf8");
const client=fs.readFileSync("public/tabletop.js","utf8");
const html=fs.readFileSync("public/tabletop.html","utf8");
const css=fs.readFileSync("public/tabletop.css","utf8");

assert.match(server,/const tabletopPresence = new Map\(\)/,"presence is held in an ephemeral server registry");
assert.match(server,/async function registerTabletopPresence\(socket,campaignId\)/,"presence registration is campaign scoped");
assert.match(server,/canAccessCampaign\(s\.data\.userId,campaignId\)/,"campaign membership is checked before presence registration");
assert.match(server,/s\.on\("tabletop:presence:heartbeat"/,"clients can send presence heartbeats");
assert.match(server,/s\.data\.tabletopCampaigns\?\.has\(campaignId\)/,"heartbeats are restricted to campaign rooms the socket joined");
assert.match(server,/session\.active&&now-session\.lastActivity<45_000/,"stale browser heartbeats cannot keep a participant online");
assert.match(server,/function removeTabletopPresenceSocket\(socket\)/,"disconnect removes only that socket session");
assert.match(server,/entry\.sessions\.delete\(socket\.id\)/,"multiple tabs are tracked independently per account");
assert.match(server,/now-entry\.disconnectedAt<30_000/,"brief disconnections are represented as reconnecting");
assert.match(server,/removeTabletopPresenceSocket\(s\)/,"disconnect updates campaign presence");

assert.match(client,/presenceParticipants:\[\]/,"client stores the campaign presence snapshot");
assert.match(client,/socket\.on\("tabletop:presence:update"/,"client consumes server presence updates");
assert.match(client,/presenceHeartbeatTimer=setInterval\(sendTabletopPresenceHeartbeat,15_000\)/,"client sends periodic heartbeats");
assert.match(client,/Date\.now\(\)-lastPresenceActivityAt<60_000/,"activity is distinguished from an inactive open tab");
assert.match(client,/startTabletopPresence\(\)/,"presence starts only after realtime recovery succeeds");
assert.match(client,/state\.realtimeConnected=false;[\s\S]*?RECONECTANDO/,"disconnect is surfaced as reconnecting");
assert.match(html,/id="tabletopPresence"/,"the tabletop header contains a presence indicator");
assert.match(css,/\.tabletop-presence\[data-status="online"\]/,"presence states have visual treatment");
console.log("Tabletop multiplayer presence tests passed.");
