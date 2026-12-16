"use strict";

const assert=require("node:assert/strict");
const fs=require("node:fs");
const {attachTabletopMapHandlers}=require("../tabletop-map-socket");

class FakeSocket {
  constructor() {
    this.data={userId:"user-1"};
    this.rooms=new Set(["socket-1"]);
    this.handlers=new Map();
  }
  on(event,handler){this.handlers.set(event,handler);}
  join(room){this.rooms.add(room);}
  leave(room){this.rooms.delete(room);}
  async trigger(event,...args){return this.handlers.get(event)(...args);}
}

function deferred() {
  let resolve;
  const promise=new Promise(done=>{resolve=done;});
  return {promise,resolve};
}

async function main() {
  const offlineSocket=new FakeSocket();
  attachTabletopMapHandlers(offlineSocket,{allowEvent:()=>true,db:null,canAccessCampaign:async()=>true});
  let offlineAck=null;
  await offlineSocket.trigger("tabletop:join",{mapId:"map-offline",revision:1},value=>{offlineAck=value;});
  assert.equal(offlineAck?.success,false,"map joins fail cleanly when the database is unavailable");

  const blockedSocket=new FakeSocket();
  attachTabletopMapHandlers(blockedSocket,{
    allowEvent:()=>true,
    db:{query:async()=>({rows:[{campaign_id:"campaign-off"}]})},
    canAccessCampaign:async()=>true,
    canAccessTabletop:async()=>false
  });
  let blockedAck=null;
  await blockedSocket.trigger("tabletop:join",{mapId:"map-blocked",revision:1},value=>{blockedAck=value;});
  assert.equal(blockedAck?.success,false,"participants cannot subscribe to a map while campaign transmission is disabled");
  assert.equal(blockedSocket.rooms.has("tabletop:map:map-blocked:all"),false,"disabled transmission never joins map broadcast rooms");

  const pending=new Map();
  const socket=new FakeSocket();
  socket.rooms.add("tabletop:campaign:campaign-old");
  attachTabletopMapHandlers(socket,{
    allowEvent:()=>true,
    db:{query:(_sql,params)=>pending.get(params[0]).promise},
    canAccessCampaign:async(_userId,campaignId)=>campaignId!=="campaign-denied",
    logger:{error:message=>{throw new Error(String(message));}}
  });

  const acknowledgements=[];
  pending.set("map-a",deferred());
  const oldJoin=socket.trigger("tabletop:join",{mapId:"map-a",revision:1},value=>acknowledgements.push(value));
  await socket.trigger("tabletop:leave",{mapId:"map-a",revision:2});
  pending.set("map-b",deferred());
  const currentJoin=socket.trigger("tabletop:join",{mapId:"map-b",revision:2},value=>acknowledgements.push(value));

  pending.get("map-a").resolve({rows:[{campaign_id:"campaign-a"}]});
  await oldJoin;
  assert.equal(acknowledgements[0]?.success,false,"a map join superseded during its database lookup is rejected");
  assert.equal(acknowledgements[0]?.stale,true,"superseded joins are identified as stale");
  assert.equal(socket.rooms.has("tabletop:map:map-a:all"),false,"a late old-map join cannot restore its room");

  pending.get("map-b").resolve({rows:[{campaign_id:"campaign-b"}]});
  await currentJoin;
  assert.equal(acknowledgements[1]?.success,true,"the current map join succeeds");
  assert.equal(socket.rooms.has("tabletop:map:map-b:all"),true);
  assert.equal(socket.rooms.has("tabletop:map:map-b:user:user-1"),true);
  assert.equal(socket.rooms.has("tabletop:campaign:campaign-b"),true);
  assert.equal(socket.rooms.has("tabletop:campaign:campaign-old"),false,"joining a map removes stale campaign-wide subscriptions");
  assert.equal(socket.rooms.has("tabletop:map:map-a:all"),false);

  await socket.trigger("tabletop:leave",{mapId:"map-a",revision:1});
  assert.equal(socket.rooms.has("tabletop:map:map-b:all"),true,"a delayed old leave cannot remove the current map subscription");

  pending.set("map-c",deferred());
  const nextJoin=socket.trigger("tabletop:join",{mapId:"map-c",revision:3},value=>acknowledgements.push(value));
  pending.get("map-c").resolve({rows:[{campaign_id:"campaign-c"}]});
  await nextJoin;
  assert.equal(acknowledgements[2]?.success,true);
  assert.equal(socket.rooms.has("tabletop:map:map-b:all"),false,"joining a new map cleans up any previous map rooms");
  assert.equal(socket.rooms.has("tabletop:campaign:campaign-b"),false,"switching campaigns removes the previous campaign room");
  assert.equal(socket.rooms.has("tabletop:map:map-c:all"),true);
  assert.equal(socket.rooms.has("tabletop:campaign:campaign-c"),true);

  await socket.trigger("tabletop:leave",{mapId:"map-c",revision:4});
  assert.equal(socket.rooms.has("tabletop:map:map-c:all"),false,"leaving the active map removes its map room");
  assert.equal(socket.rooms.has("tabletop:campaign:campaign-c"),false,"leaving the active map also removes its campaign-wide room");

  pending.set("map-d",deferred());
  const abandonedJoin=socket.trigger("tabletop:join",{mapId:"map-d",revision:5},value=>acknowledgements.push(value));
  await socket.trigger("tabletop:leave",{mapId:"map-d",revision:6});
  pending.get("map-d").resolve({rows:[{campaign_id:"campaign-d"}]});
  await abandonedJoin;
  assert.equal(acknowledgements[3]?.stale,true,"leaving a map invalidates its pending join even without a replacement join");
  assert.equal(socket.rooms.has("tabletop:map:map-d:all"),false);

  pending.set("map-e",deferred());
  const deniedJoin=socket.trigger("tabletop:join",{mapId:"map-e",revision:7},value=>acknowledgements.push(value));
  pending.get("map-e").resolve({rows:[{campaign_id:"campaign-denied"}]});
  await deniedJoin;
  assert.equal(acknowledgements[4]?.success,false,"a map outside the user's campaign access is rejected");
  assert.equal(socket.rooms.has("tabletop:campaign:campaign-c"),false,"a denied map request cannot leave the previous campaign room subscribed");
  assert.equal(socket.rooms.has("tabletop:map:map-c:all"),false,"a denied map request cannot leave the previous map room subscribed");
  assert.equal(socket.rooms.has("tabletop:campaign:campaign-denied"),false,"a denied map never joins its campaign room");

  const client=fs.readFileSync("public/tabletop.js","utf8");
  const interactions=fs.readFileSync("public/tabletop-interactions.js","utf8");
  const server=fs.readFileSync("server.js","utf8");
  const selectStart=client.indexOf("function selectMap(id)");
  const selectEnd=client.indexOf("async function joinMapRoom",selectStart);
  const selection=client.slice(selectStart,selectEnd);
  assert.match(selection,/mapRoomRevision:\s*0|\+\+state\.mapRoomRevision/,"map switches use a monotonic room revision");
  assert.match(selection,/tabletop:leave.*revision:mapRoomRevision/,"leaving a map invalidates older pending joins");
  const joinStart=client.indexOf("async function joinMapRoom(mapId)");
  const joinEnd=client.indexOf("async function loadMapCharacters",joinStart);
  const join=client.slice(joinStart,joinEnd);
  assert.match(join,/const revision=state\.mapRoomRevision/,"map joins capture the current revision");
  assert.match(join,/emit\("tabletop:join",\{mapId,revision\}/,"map joins send the captured revision");
  assert.match(join,/revision!==state\.mapRoomRevision/,"stale acknowledgements are ignored by the client");
  assert.match(join,/mapRoomJoinedId===mapId&&state\.mapRoomJoinedSocketId===socketId/,"confirmed subscriptions are reused instead of consuming join rate limits");
  assert.match(join,/state\.mapRoomJoinedId=mapId/,"the client caches only a successful map room acknowledgement");

  const refreshStart=interactions.indexOf("async function refresh()");
  const refreshEnd=interactions.indexOf("function render()",refreshStart);
  const refresh=interactions.slice(refreshStart,refreshEnd);
  assert.match(refresh,/mapId=s\.map\?\.id/,"interaction refresh captures the requested map ID");
  assert.match(refresh,/current\.map\.objects/,"interaction metadata is applied to the current map object after refresh");
  const mapChangeStart=interactions.indexOf('window.addEventListener("anitope:tabletop:map"');
  const mapChangeEnd=interactions.indexOf('window.addEventListener("anitope:tabletop:sync"');
  const mapChange=interactions.slice(mapChangeStart,mapChangeEnd);
  assert.match(mapChange,/containers=\[\]/,"map changes clear map-scoped interaction data immediately");
  assert.match(mapChange,/render\(\);\s*refresh\(\)/,"the interaction panel redraws before requesting the new map snapshot");
  assert.match(refresh,/current\.map\.id!==mapId/,"interaction snapshots are discarded after a map switch");
  assert.match(refresh,/revision!==refreshRevision/,"older interaction snapshots cannot overwrite newer requests");

  const campaignRefreshStart=client.indexOf("async function refreshCampaignData(refreshCharacters=false,silent=false)");
  const campaignRefreshEnd=client.indexOf("function renderCharacterTheater()",campaignRefreshStart);
  const campaignRefresh=client.slice(campaignRefreshStart,campaignRefreshEnd);
  assert.match(campaignRefresh,/const mapSelectionRevision=state/,"campaign refresh captures the map selection revision");
  assert.match(campaignRefresh,/mapSelectionRevision!==state/,"a stale campaign response cannot revert a newer map selection");
  assert.match(campaignRefresh,/campaignRefreshQueued=true/,"refreshes requested during an in-flight request are queued");
  assert.match(campaignRefresh,/shouldRefresh[\s\S]*refreshCampaignData/,"a refresh invalidated by a map switch is retried for the current map");

  assert.match(server,/attachTabletopMapHandlers\(s/,"the server attaches the tested map-room protocol");
  assert.doesNotMatch(server,/s\.on\("tabletop:join"/,"map room protocol is not duplicated inline in server.js");
  console.log("Tabletop map-room permission and subscription-integrity tests passed.");
}

main().catch(error=>{console.error(error);process.exitCode=1;});
