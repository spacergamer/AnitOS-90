"use strict";

const assert = require("node:assert/strict");
const { createTabletopPresenceRegistry } = require("../tabletop-presence");
const { attachTabletopPresenceHandlers } = require("../tabletop-presence-socket");
const { tokenVisibleToUser } = require("../tabletop-routes");

function testParticipantCharacterVisibility() {
  const owner = "master-1";
  const playerA = "player-a";
  const playerB = "player-b";

  const publicToken = { visibility_mode: "everyone", assigned_player_id: playerA, visible_to_user_ids: [] };
  assert.equal(tokenVisibleToUser(publicToken, owner, owner), true, "the Master always sees public characters");
  assert.equal(tokenVisibleToUser(publicToken, playerA, owner), true, "the assigned player sees public characters");
  assert.equal(tokenVisibleToUser(publicToken, playerB, owner), true, "other campaign participants see public characters");

  const controllerToken = { visibility_mode: "controller", assigned_player_id: playerA, visible_to_user_ids: [] };
  assert.equal(tokenVisibleToUser(controllerToken, owner, owner), true, "the Master can inspect controller-only characters");
  assert.equal(tokenVisibleToUser(controllerToken, playerA, owner), true, "the assigned controller sees their character");
  assert.equal(tokenVisibleToUser(controllerToken, playerB, owner), false, "another participant cannot see a controller-only character");

  const selectedToken = { visibility_mode: "selected", assigned_player_id: playerA, visible_to_user_ids: [playerB] };
  assert.equal(tokenVisibleToUser(selectedToken, owner, owner), true, "the Master can inspect selected-visibility characters");
  assert.equal(tokenVisibleToUser(selectedToken, playerA, owner), false, "assignment alone does not bypass selected visibility");
  assert.equal(tokenVisibleToUser(selectedToken, playerB, owner), true, "an explicitly selected participant can see the character");
  assert.equal(tokenVisibleToUser(selectedToken, "outsider", owner), false, "users outside the visibility list cannot see the character");

  const malformedToken = { visibility_mode: "selected", visible_to_user_ids: null };
  assert.equal(tokenVisibleToUser(malformedToken, playerA, owner), false, "malformed visibility lists fail closed");
}

class FakeClock {
  constructor() { this.time = 10_000; this.nextId = 1; this.tasks = new Map(); }
  now = () => this.time;
  setTimer = (fn, delay) => {
    const task = { id: this.nextId++, at: this.time + delay, fn, unref() {} };
    this.tasks.set(task.id, task);
    return task;
  };
  clearTimer = task => { if (task) this.tasks.delete(task.id); };
  advance = ms => {
    const target = this.time + ms;
    while (true) {
      const next = [...this.tasks.values()]
        .filter(task => task.at <= target)
        .sort((a, b) => a.at - b.at || a.id - b.id)[0];
      if (!next) break;
      this.tasks.delete(next.id);
      this.time = next.at;
      next.fn();
    }
    this.time = target;
  };
}

class FakeIO {
  constructor() { this.sockets = new Set(); this.deliveries = []; }
  add(socket) { this.sockets.add(socket); }
  remove(socket) {
    for (const room of socket.rooms) this.leave(socket, room);
    this.sockets.delete(socket);
  }
  join(socket, room) {
    if (!this.rooms.has(room)) this.rooms.set(room, new Set());
    this.rooms.get(room).add(socket);
  }
  leave(socket, room) {
    this.rooms.get(room)?.delete(socket);
    if (!this.rooms.get(room)?.size) this.rooms.delete(room);
  }
  rooms = new Map();
  to(room) {
    return { emit: (event, payload) => {
      const recipients = [...(this.rooms.get(room) || [])];
      this.deliveries.push({ room, event, payload, recipients });
      for (const socket of recipients) socket.received.push({ room, event, payload });
    }};
  }
}

class FakeSocket {
  constructor(io, id, userId) {
    this.io = io;
    this.id = id;
    this.data = { userId, tabletopCampaigns: new Set() };
    this.handlers = new Map();
    this.rooms = new Set();
    this.received = [];
    io.add(this);
  }
  on(event, handler) { this.handlers.set(event, handler); }
  join(room) { this.rooms.add(room); this.io.join(this, room); }
  leave(room) { this.rooms.delete(room); this.io.leave(this, room); }
  async trigger(event, ...args) {
    const handler = this.handlers.get(event);
    assert.equal(typeof handler, "function", "registered event handler: " + event);
    return handler(...args);
  }
  disconnect(presence) {
    presence.removeSocket(this);
    this.io.remove(this);
  }
}

async function joinCampaign(socket, campaignId) {
  let response;
  await socket.trigger("tabletop:campaign:join", { campaignId }, value => { response = value; });
  assert.equal(response?.success, true, "campaign join succeeds for authorized participant");
}

function setupSocket(io, presence, id, userId) {
  const socket = new FakeSocket(io, id, userId);
  attachTabletopPresenceHandlers(socket, {
    allowEvent: () => true,
    canAccessCampaign: async () => true,
    registerPresence: async (target, campaignId) =>
      presence.register(target, campaignId, "Player " + target.data.userId),
    tabletopPresence: presence,
    hasDatabase: true,
    logger: { error: error => { throw error; } }
  });
  return socket;
}

async function run() {
  testParticipantCharacterVisibility();

  const clock = new FakeClock();
  const io = new FakeIO();
  const presence = createTabletopPresenceRegistry({
    io,
    now: clock.now,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer
  });

  const tabA = setupSocket(io, presence, "tab-a", "user-a");
  const tabB = setupSocket(io, presence, "tab-b", "user-a");
  const observer = setupSocket(io, presence, "observer", "user-b");
  const otherCampaign = setupSocket(io, presence, "other-campaign", "user-a");

  await joinCampaign(tabA, "alpha");
  await joinCampaign(tabB, "alpha");
  await joinCampaign(observer, "alpha");
  await joinCampaign(otherCampaign, "beta");

  const alphaRoom = "tabletop:campaign:alpha";
  const betaRoom = "tabletop:campaign:beta";
  const latestAlpha = () => observer.received.filter(item =>
    item.room === alphaRoom && item.event === "tabletop:presence:update"
  ).at(-1)?.payload;
  const latestBeta = () => otherCampaign.received.filter(item =>
    item.room === betaRoom && item.event === "tabletop:presence:update"
  ).at(-1)?.payload;
  const alphaStatus = userId => latestAlpha()?.participants.find(item => item.user_id === userId)?.status;

  assert.equal(alphaStatus("user-a"), "online");
  assert.equal(latestAlpha().participants.length, 2, "two accounts appear once each despite one account having two tabs");
  assert.equal(latestBeta().participants.length, 1, "presence is isolated to the selected campaign");
  assert.ok(tabA.received.some(item => item.event === "tabletop:presence:update"), "the first tab receives campaign updates");
  assert.ok(tabB.received.some(item => item.event === "tabletop:presence:update"), "the second tab receives campaign updates");
  assert.equal(otherCampaign.received.some(item => item.room === alphaRoom), false, "a different campaign receives no alpha updates");

  tabA.disconnect(presence);
  assert.equal(alphaStatus("user-a"), "online", "closing one tab does not disconnect the user's remaining tab");
  await tabA.trigger("tabletop:presence:heartbeat", { campaignId: "alpha", active: true });
  assert.equal(presence.heartbeat(tabA, "alpha", true), false, "a disconnected socket cannot revive its removed session");

  tabB.disconnect(presence);
  assert.equal(alphaStatus("user-a"), "reconnecting", "the final tab enters the reconnecting state");
  clock.advance(20_000);
  const recoveredTab = setupSocket(io, presence, "tab-recovered", "user-a");
  await joinCampaign(recoveredTab, "alpha");
  assert.equal(alphaStatus("user-a"), "online", "a new socket restores the participant within the reconnect window");
  clock.advance(20_001);
  assert.equal(alphaStatus("user-a"), "online", "the prior disconnect timer cannot expire a recovered session");

  recoveredTab.disconnect(presence);
  assert.equal(alphaStatus("user-a"), "reconnecting");
  clock.advance(30_001);
  assert.equal(alphaStatus("user-a"), "disconnected", "a participant becomes disconnected after the grace period");
  assert.equal(latestBeta().participants[0].user_id, "user-a", "the same user remains independently present in another campaign");

  console.log("Tabletop multi-client presence and participant visibility tests passed.");
}

run().catch(error => { console.error(error); process.exitCode = 1; });
