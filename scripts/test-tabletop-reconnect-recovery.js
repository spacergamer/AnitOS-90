"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const client=fs.readFileSync("public/tabletop.js","utf8");
const server=fs.readFileSync("server.js","utf8");
const presenceSocket=fs.readFileSync("tabletop-presence-socket.js","utf8");

const mapJoinStart=client.indexOf("async function joinMapRoom(mapId)");
const mapJoinEnd=client.indexOf("async function loadMapCharacters",mapJoinStart);
assert(mapJoinStart>=0&&mapJoinEnd>mapJoinStart,"map room join helper exists");
const mapJoin=client.slice(mapJoinStart,mapJoinEnd);
assert.match(mapJoin,/if\(!socket\|\|!socket\.connected\)return false/,"a disconnected socket is never treated as subscribed to a map");
assert.match(mapJoin,/socket\.timeout\(5000\)\.emit\("tabletop:join"/,"map room membership is acknowledged with a timeout");

const loaderStart=client.indexOf("async function loadMapCharacters(mapId,options={})");
const loaderEnd=client.indexOf("function joinCampaignRoom()",loaderStart);
assert(loaderStart>=0&&loaderEnd>loaderStart,"map snapshot loader exists");
const loader=client.slice(loaderStart,loaderEnd);
assert.match(loader,/options\.requireRoom&&!roomJoined\)return false/,"recovery cannot report success when map room subscription fails");
assert.match(loader,/loadMapCharacters\(mapId,options\)/,"snapshot retries preserve the mandatory room subscription");
assert.match(loader,/loadRevision!==state\.tokenLoadRevision\)return false/,"snapshots invalidated by disconnect or map changes are discarded");
assert.match(loader,/return true;/,"a fully applied authoritative snapshot reports success");

const campaignJoinStart=client.indexOf("function joinCampaignRoom()");
const recoveryStart=client.indexOf("async function recoverRealtimeSession()");
const refreshStart=client.indexOf("let campaignRefreshPromise=null");
assert(campaignJoinStart>=0&&recoveryStart>campaignJoinStart&&refreshStart>recoveryStart,"recovery helpers are declared in the expected order");
const recovery=client.slice(recoveryStart,refreshStart);
assert.ok(recovery.indexOf("await joinCampaignRoom()")<recovery.indexOf("await refreshCampaignData(false)"),"campaign room is rejoined before refreshing campaign data");
assert.ok(recovery.indexOf("await refreshCampaignData(false)")<recovery.indexOf("loadMapCharacters(mapId,{requireRoom:true})"),"map snapshot is loaded only after campaign refresh");
assert.match(recovery,/const socketId=socket\.id/,"each recovery run is tied to the exact Socket.IO connection");
assert.match(recovery,/socket\.id===socketId&&state\.realtimeRecoveryRevision===recoveryRevision/,"stale recovery runs cannot mark a newer connection as synchronized");
assert.match(recovery,/state\.realtimeConnected=true/,"connection is marked recovered only after room joins and snapshot loading");
assert.match(recovery,/while\(isCurrent\(\)\)[\s\S]*mapSelectionRevision!==state\.mapRoomRevision[\s\S]*continue/,"recovery retries the latest map when the user switches maps mid-reconnect");
assert.match(recovery,/anitope:tabletop:sync/,"other Tabletop modules are notified after recovery");
assert.match(recovery,/scheduleRealtimeRecoveryRetry\(\)/,"transient room or snapshot failures schedule another recovery attempt");
assert.match(client,/setInterval\(\(\)=>\{void refreshRealtimeFallback\(\)/,"authoritative snapshots are polled while realtime transport is unavailable");
assert.match(client,/stopRealtimeFallback\(\)/,"fallback polling stops after realtime recovery");

const handlers=client.slice(client.indexOf("if(socket){",client.indexOf("cameraFollowSelect").valueOf()),client.indexOf('socket.on("tabletop:campaign:changed"'));
assert.match(handlers,/socket\.on\("connect",\(\)=>\{[\s\S]*?recoverRealtimeSession\(\)/,"connect events run the recovery coordinator");
assert.match(handlers,/socket\.on\("disconnect",\(\)=>\{[\s\S]*?state\.realtimeRecoveryRevision\+\+;[\s\S]*?state\.tokenLoadRevision\+\+/,"disconnect invalidates active recovery and in-flight snapshots");
assert.match(handlers,/socket\.on\("connect_error"/,"connection failures are surfaced without claiming synchronization");

assert.match(server,/attachTabletopPresenceHandlers\(s/,"server attaches the campaign presence protocol");
assert.match(presenceSocket,/socket\.on\("tabletop:campaign:join"/,"presence protocol accepts campaign room joins");
assert.match(presenceSocket,/canAccessCampaign\(socket\.data\.userId,\s*campaignId\)/,"campaign room joins revalidate membership");
const mapSocket=fs.readFileSync("tabletop-map-socket.js","utf8");
assert.match(server,/attachTabletopMapHandlers\(s/,"server attaches the map room protocol");
assert.match(mapSocket,/socket\.on\("tabletop:join"/,"map room protocol accepts authorized joins");
assert.match(mapSocket,/canAccessTabletop\(socket\.data\.userId,\s*map\.campaign_id\)/,"map room recovery revalidates campaign membership and transmission access");
console.log("Tabletop reconnect recovery tests passed.");
