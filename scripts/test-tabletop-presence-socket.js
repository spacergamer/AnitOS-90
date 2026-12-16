"use strict";
const assert = require("node:assert/strict");
const { attachTabletopPresenceHandlers } = require("../tabletop-presence-socket");

class FakeSocket {
  constructor(userId = "user-1") {
    this.id = "socket-1";
    this.data = { userId, tabletopCampaigns: new Set() };
    this.handlers = new Map();
    this.rooms = new Set();
  }
  on(event, handler) { this.handlers.set(event, handler); }
  join(room) { this.rooms.add(room); }
  leave(room) { this.rooms.delete(room); }
  async trigger(event, ...args) {
    const handler = this.handlers.get(event);
    assert.equal(typeof handler, "function", "handler is registered: " + event);
    return handler(...args);
  }
}

function setup(overrides = {}) {
  const socket = new FakeSocket();
  const calls = { access: [], registration: [], heartbeats: [] };
  const errors = [];
  const dependencies = {
    allowEvent: () => true,
    canAccessCampaign: async (userId, campaignId) => {
      calls.access.push([userId, campaignId]);
      return true;
    },
    registerPresence: async (target, campaignId) => {
      calls.registration.push([target.id, campaignId]);
      target.data.tabletopCampaigns.add(campaignId);
      return true;
    },
    tabletopPresence: {
      heartbeat: (...args) => calls.heartbeats.push(args)
    },
    hasDatabase: true,
    logger: { error: (...args) => errors.push(args) },
    ...overrides
  };
  attachTabletopPresenceHandlers(socket, dependencies);
  return { socket, calls, errors };
}

async function run() {
  {
    const { socket } = setup();
    socket.data.tabletopCampaigns.add("alpha");
    let ack;
    await socket.trigger("tabletop:ping", { campaignId: "alpha" }, value => { ack = value; });
    assert.deepEqual(ack, { success: true }, "ping responde apenas a sessões registradas na campanha");
  }

  {
    const { socket, calls } = setup();
    let ack;
    await socket.trigger("tabletop:campaign:join", { campaignId: "alpha" }, value => { ack = value; });
    assert.deepEqual(ack, { success: true, campaignId: "alpha" });
    assert.deepEqual(calls.access, [["user-1", "alpha"]]);
    assert.deepEqual(calls.registration, [["socket-1", "alpha"]]);
    assert.equal(socket.rooms.has("tabletop:campaign:alpha"), true);
    assert.equal(socket.data.tabletopCampaigns.has("alpha"), true);
  }

  {
    const { socket, calls } = setup({ canAccessCampaign: async () => false });
    let ack;
    await socket.trigger("tabletop:campaign:join", { campaignId: "private" }, value => { ack = value; });
    assert.equal(ack.success, false, "unauthorized joins are rejected");
    assert.equal(calls.registration.length, 0, "unauthorized users are never registered as present");
    assert.equal(socket.rooms.size, 0, "unauthorized sockets never join the campaign room");
  }

  {
    const { socket, calls } = setup({ registerPresence: async () => false });
    let ack;
    await socket.trigger("tabletop:campaign:join", { campaignId: "alpha" }, value => { ack = value; });
    assert.equal(ack.success, false, "a failed presence registration cannot acknowledge a successful join");
    assert.equal(socket.rooms.size, 0, "failed presence registration rolls back room membership");
    assert.equal(calls.access.length, 1);
  }

  {
    const { socket, errors } = setup({ registerPresence: async () => { throw new Error("database unavailable"); } });
    let ack;
    await socket.trigger("tabletop:campaign:join", { campaignId: "alpha" }, value => { ack = value; });
    assert.equal(ack.success, false, "registration errors fail the join acknowledgement");
    assert.equal(socket.rooms.size, 0, "registration errors roll back room membership");
    assert.equal(errors.length, 1);
  }

  {
    const { socket } = setup({ hasDatabase: false });
    let ack;
    await socket.trigger("tabletop:campaign:join", { campaignId: "alpha" }, value => { ack = value; });
    assert.equal(ack.success, false, "database-unavailable joins are rejected");
    assert.equal(socket.rooms.size, 0);
  }

  {
    const { socket, calls } = setup();
    let ack;
    await socket.trigger("tabletop:campaign:join", { campaignId: "bad campaign" }, value => { ack = value; });
    assert.equal(ack.success, false, "malformed campaign IDs are rejected");
    assert.equal(calls.access.length, 0);
  }

  {
    const { socket, calls } = setup();
    await socket.trigger("tabletop:presence:heartbeat", { campaignId: "alpha", active: true });
    assert.equal(calls.heartbeats.length, 0, "heartbeats are ignored before campaign registration");
    socket.data.tabletopCampaigns.add("alpha");
    await socket.trigger("tabletop:presence:heartbeat", { campaignId: "alpha", active: false });
    assert.equal(calls.heartbeats.length, 1);
    assert.equal(calls.heartbeats[0][1], "alpha");
    assert.equal(calls.heartbeats[0][2], false);
  }

  {
    const { socket, calls } = setup({ allowEvent: () => false });
    let ack;
    await socket.trigger("tabletop:campaign:join", { campaignId: "alpha" }, value => { ack = value; });
    await socket.trigger("tabletop:presence:heartbeat", { campaignId: "alpha" });
    assert.equal(ack, undefined, "rate-limited joins are not acknowledged as successful");
    assert.equal(calls.access.length, 0);
    assert.equal(calls.heartbeats.length, 0);
  }

  console.log("Tabletop presence Socket.IO protocol tests passed.");
}

run().catch(error => { console.error(error); process.exitCode = 1; });
