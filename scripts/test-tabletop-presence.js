"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const server=fs.readFileSync("server.js","utf8");
const client=fs.readFileSync("public/tabletop.js","utf8");
const html=fs.readFileSync("public/tabletop.html","utf8");
const css=fs.readFileSync("public/tabletop.css","utf8");
const registrySource=fs.readFileSync("tabletop-presence.js","utf8");
const presenceSocketSource=fs.readFileSync("tabletop-presence-socket.js","utf8");
const {createTabletopPresenceRegistry}=require("../tabletop-presence");

assert.match(server,/createTabletopPresenceRegistry/,"server uses the isolated presence registry");
assert.match(presenceSocketSource,/canAccessCampaign\\(socket\\.data\\.userId,\\s*campaignId\\)/,"campaign membership is checked before presence registration");
assert.match(server,/attachTabletopPresenceHandlers\(s/,"server attaches the isolated presence protocol handlers");
assert.match(presenceSocketSource,/socket\.on\("tabletop:presence:heartbeat"/,"clients can send presence heartbeats");
assert.match(presenceSocketSource,/tabletopPresence\\.heartbeat\\(socket,\\s*campaignId/,"heartbeats are delegated to the registry");
assert.match(server,/tabletopPresence\.removeSocket\(socket\)/,"disconnect removes only the socket session");
assert.match(client,/presenceParticipants:\[\]/,"client stores the campaign presence snapshot");
assert.match(client,/socket\.on\("tabletop:presence:update"/,"client consumes the campaign presence snapshot");
assert.match(client,/presenceHeartbeatTimer=setInterval\(sendTabletopPresenceHeartbeat,15_000\)/,"client sends periodic heartbeats");
assert.match(html,/id="tabletopPresence"/,"the tabletop header contains a presence indicator");
assert.match(css,/\.tabletop-presence\[data-status="online"\]/,"presence states have visual treatment");
assert.match(registrySource,/HEARTBEAT_TIMEOUT_MS = 45_000/,"presence expires stale heartbeats");
assert.match(registrySource,/RECONNECT_WINDOW_MS = 30_000/,"presence has a reconnect grace period");
assert.match(registrySource,/DISCONNECTED_RETENTION_MS = 5 \* 60_000/,"disconnected participants have bounded retention");

class FakeClock {
  constructor() { this.time=1_000; this.nextId=1; this.tasks=new Map(); }
  now=()=>this.time;
  setTimer=(fn,delay)=>{
    const task={id:this.nextId++,at:this.time+delay,fn,unref(){}};
    this.tasks.set(task.id,task);
    return task;
  };
  clearTimer=task=>{if(task)this.tasks.delete(task.id);};
  advance=ms=>{
    const target=this.time+ms;
    while(true){
      const next=[...this.tasks.values()].filter(task=>task.at<=target).sort((a,b)=>a.at-b.at||a.id-b.id)[0];
      if(!next)break;
      this.tasks.delete(next.id);
      this.time=next.at;
      next.fn();
    }
    this.time=target;
  };
}

function makeSocket(id,userId) {
  return {id,data:{userId,tabletopCampaigns:new Set()}};
}

async function runBehavioralTests() {
  const clock=new FakeClock();
  const events=[];
  const io={to:room=>({emit:(event,payload)=>events.push({room,event,payload})})};
  const presence=createTabletopPresenceRegistry({
    io,
    now:clock.now,
    setTimer:clock.setTimer,
    clearTimer:clock.clearTimer
  });
  const latest=room=>events.filter(item=>item.room===room&&item.event==="tabletop:presence:update").at(-1)?.payload;
  const status=(room,userId)=>latest(room)?.participants.find(person=>person.user_id===userId)?.status;

  const roomA="tabletop:campaign:alpha";
  const roomB="tabletop:campaign:beta";
  const tabOne=makeSocket("tab-one","user-1");
  const tabTwo=makeSocket("tab-two","user-1");
  assert.equal(presence.register(tabOne,"alpha","Spacer"),true);
  assert.equal(presence.register(tabTwo,"alpha","Spacer"),true);
  assert.equal(latest(roomA).participants.length,1,"two tabs are aggregated into one participant");
  assert.equal(status(roomA,"user-1"),"online");

  presence.removeSocket(tabOne);
  assert.equal(status(roomA,"user-1"),"online","closing one tab must not disconnect the other");
  assert.equal(presence.heartbeat(tabOne,"alpha",true),false,"a removed socket cannot send heartbeats");

  presence.heartbeat(tabTwo,"alpha",false);
  assert.equal(status(roomA,"user-1"),"inactive","an open but inactive tab is not shown as online");
  presence.heartbeat(tabTwo,"alpha",true);
  clock.advance(30_000);
  presence.heartbeat(tabTwo,"alpha",true);
  clock.advance(20_000);
  assert.equal(status(roomA,"user-1"),"online","a fresh heartbeat resets the inactivity deadline");
  const eventsBeforeExpiry=events.length;
  clock.advance(25_001);
  assert.ok(events.length>eventsBeforeExpiry,"heartbeat expiry broadcasts without another participant event");
  assert.equal(status(roomA,"user-1"),"inactive","an old heartbeat expires automatically while the socket remains connected");
  const observer=makeSocket("observer","user-2");
  presence.register(observer,"alpha","Observer");

  const otherCampaign=makeSocket("other-campaign","user-1");
  presence.register(otherCampaign,"beta","Spacer");
  assert.equal(latest(roomB).participants.length,1);
  assert.equal(latest(roomB).participants[0].user_id,"user-1");
  assert.equal(latest(roomA).participants.some(person=>person.user_id==="user-1"),true,"campaign presence remains isolated");

  presence.removeSocket(tabTwo);
  assert.equal(status(roomA,"user-1"),"reconnecting","a final session enters the reconnecting window");
  const reconnectedTab=makeSocket("tab-reconnected","user-1");
  presence.register(reconnectedTab,"alpha","Spacer");
  clock.advance(30_001);
  assert.equal(status(roomA,"user-1"),"online","reconnection cancels the pending disconnect cleanup");

  presence.removeSocket(reconnectedTab);
  assert.equal(status(roomA,"user-1"),"reconnecting");
  clock.advance(30_000);
  assert.equal(status(roomA,"user-1"),"disconnected","the reconnect grace period ends");
  clock.advance(5*60_000);
  assert.equal(latest(roomA).participants.some(person=>person.user_id==="user-1"),false,"expired participants are removed");
  assert.equal(latest(roomA).participants.length,1,"other campaign members remain present");
  assert.equal(latest(roomB).participants.length,1,"another campaign is unaffected");

  presence.removeSocket(observer);
  presence.removeSocket(otherCampaign);
  clock.advance(30_000);
  clock.advance(5*60_000);
  assert.deepEqual(latest(roomA).participants,[],"the final expiry broadcasts an empty presence list");
  assert.deepEqual(latest(roomB).participants,[],"campaign cleanup is isolated");
  console.log("Tabletop multiplayer presence behavioral tests passed.");
}

runBehavioralTests().catch(error=>{console.error(error);process.exitCode=1;});
