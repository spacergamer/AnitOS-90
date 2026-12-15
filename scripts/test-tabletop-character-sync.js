"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const source=fs.readFileSync("public/tabletop.js","utf8");

const apiStart=source.indexOf("async function api(url,options={})");
const apiEnd=source.indexOf("\n  function campaignUrl",apiStart);
const apiHelper=source.slice(apiStart,apiEnd);
assert.match(apiHelper,/\["POST","PATCH","DELETE"\]\.includes\(method\).*\/tokens/,"token mutations are identified centrally");
assert.match(apiHelper,/if\(tokenMutation\)state\.tokenMutationRevision\+\+/,"starting a token mutation invalidates snapshots already in flight");
assert.match(apiHelper,/if\(state\.map\)void loadMapCharacters\(state\.map\.id\)/,"successful token mutations trigger a persisted-state reconciliation even without Socket.IO");
assert.match(apiHelper,/state\.tokenMutationRevision\+\+;\s*if\(state\.map\)/,"successful mutations invalidate snapshots started while the request was pending");

const loadStart=source.indexOf("async function loadMapCharacters(mapId,options={})");
const loadEnd=source.indexOf("\n  function joinCampaignRoom",loadStart);
assert(loadStart>=0&&loadEnd>loadStart,"the map character loader must exist");
const loader=source.slice(loadStart,loadEnd);
assert.match(loader,/await joinMapRoom\(mapId\)/,"the client joins the authorized map room before fetching its snapshot");
assert.match(loader,/options\.requireRoom&&!roomJoined\)return false/,"recovery requires a confirmed map-room subscription");
assert.ok(loader.indexOf("await joinMapRoom(mapId)")<loader.indexOf('api("/api/tabletop/maps/"+encodeURIComponent(mapId)+"/characters")'),"the realtime subscription must be active before the initial snapshot request");
assert.match(loader,/loadRevision=\+\+state\.tokenLoadRevision/,"each snapshot request has a monotonically increasing request revision");
assert.match(loader,/loadRevision!==state\.tokenLoadRevision/,"responses from older maps or requests are discarded");
assert.match(loader,/state\.tokenMutationRevision!==mutationRevision\)return loadMapCharacters\(mapId,options\)/,"a snapshot racing a realtime mutation is fetched again without losing the room requirement");
assert.match(source,/state\\.tokenLoadRevision\\+\\+;\\s*const mapRoomRevision=\\+\\+state\\.mapRoomRevision;\\s*const previousMapId/,"switching maps invalidates pending character snapshots and advances the room revision");

assert.match(source,/tokenAnimationRuns:new Map\(\),tokenAnimationSequence:0/,"character animations have unique run identities");
assert.match(source,/if\(state\.tokenAnimationRuns\.get\(token\.id\)!==animationId\)\{resolve\(\);return;\}/,"superseded animation frames cannot overwrite the newest position");
assert.match(source,/function cancelTokenAnimation\(tokenId\)[\s\S]*?tokenAnimationRuns\.delete\(tokenId\)[\s\S]*?animatingTokenIds\.delete\(tokenId\)/,"removing a token cancels its active animation");

const updated=source.slice(source.indexOf('socket.on("tabletop:character:updated"'),source.indexOf('socket.on("tabletop:character:removed"'));
assert.match(updated,/state\.tokenMutationRevision\+\+/,"updated events invalidate in-flight snapshots");
assert.match(updated,/animateTokenPosition\(existing,target\.x,target\.y\)/,"new server positions supersede an older animation instead of being ignored");

const removed=source.slice(source.indexOf('socket.on("tabletop:character:removed"'),source.indexOf('socket.on("tabletop:character:visibility-check"'));
assert.match(removed,/cancelTokenAnimation\(payload\.id\)/,"removed tokens stop moving immediately");
assert.match(removed,/state\.selectedToken=null/,"removing a selected token clears the inspector selection");
assert.match(removed,/state\.gameSelectedTokenId=null/,"removing the active game token clears game-mode selection");

const movement=source.slice(source.indexOf("async function moveGameToken"),source.indexOf("async function loadMapAgain"));
assert.match(movement,/!state\.tokens\.some\(item=>item\.id===token\.id\)\)return/,"a cancelled or removed token is not sent back to the API");
assert.match(movement,/if\(error\.status===409\)await loadMapCharacters\(movementMapId\)/,"a stale movement conflict reloads the authoritative position instead of animating back to an outdated origin");
assert.match(movement,/else await animateTokenPosition\(token,original\.x,original\.y\)/,"only non-conflict movement failures roll back the local animation");

console.log("Tabletop character realtime consistency tests passed.");
