"use strict";

const PRESENCE_ROOM_PREFIX = "tabletop:campaign:";
const HEARTBEAT_TIMEOUT_MS = 45_000;
const RECONNECT_WINDOW_MS = 30_000;
const DISCONNECTED_RETENTION_MS = 5 * 60_000;

function createTabletopPresenceRegistry({
  io,
  now = Date.now,
  setTimer = setTimeout,
  clearTimer = clearTimeout
} = {}) {
  if (!io || typeof io.to !== "function") {
    throw new TypeError("A Socket.IO server instance is required.");
  }

  const campaigns = new Map();

  function getStatus(entry, timestamp = now()) {
    if (entry.sessions.size) {
      return [...entry.sessions.values()].some(session =>
        session.active && timestamp - session.lastActivity < HEARTBEAT_TIMEOUT_MS
      ) ? "online" : "inactive";
    }
    return entry.disconnectedAt && timestamp - entry.disconnectedAt < RECONNECT_WINDOW_MS
      ? "reconnecting"
      : "disconnected";
  }

  function scheduleHeartbeatExpiry(campaignId, userId, session) {
    if (session.staleTimer) clearTimer(session.staleTimer);
    session.staleTimer = null;
    if (!session.active) return;

    const checkExpiry = () => {
      const current = campaigns.get(campaignId)?.get(userId);
      if (current?.sessions.get(session.socketId) !== session) return;

      const remaining = HEARTBEAT_TIMEOUT_MS - (now() - session.lastActivity);
      if (remaining > 0) {
        session.staleTimer = setTimer(checkExpiry, remaining);
        session.staleTimer?.unref?.();
        return;
      }

      session.staleTimer = null;
      broadcast(campaignId);
    };

    session.staleTimer = setTimer(checkExpiry, HEARTBEAT_TIMEOUT_MS);
    session.staleTimer?.unref?.();
  }

  function broadcast(campaignId) {
    const members = campaigns.get(campaignId);
    if (!members) return [];

    const timestamp = now();
    const participants = [];

    for (const [userId, entry] of members) {
      const status = getStatus(entry, timestamp);
      if (status === "disconnected" && timestamp - entry.disconnectedAt > DISCONNECTED_RETENTION_MS) {
        if (entry.cleanupTimer) clearTimer(entry.cleanupTimer);
        members.delete(userId);
        continue;
      }
      participants.push({
        user_id: userId,
        display_name: entry.displayName,
        status,
        last_seen: entry.lastSeen
      });
    }

    if (!members.size) campaigns.delete(campaignId);

    io.to(PRESENCE_ROOM_PREFIX + campaignId).emit("tabletop:presence:update", {
      campaign_id: campaignId,
      participants
    });
    return participants;
  }

  function register(socket, campaignId, displayName) {
    const userId = socket?.data?.userId;
    if (!userId || !campaignId || !displayName) return false;

    let members = campaigns.get(campaignId);
    if (!members) {
      members = new Map();
      campaigns.set(campaignId, members);
    }

    let entry = members.get(userId);
    if (!entry) {
      entry = {
        userId,
        displayName,
        sessions: new Map(),
        lastSeen: now(),
        disconnectedAt: null,
        cleanupTimer: null
      };
      members.set(userId, entry);
    }

    if (entry.cleanupTimer) {
      clearTimer(entry.cleanupTimer);
      entry.cleanupTimer = null;
    }

    entry.displayName = displayName;
    const previousSession = entry.sessions.get(socket.id);
    if (previousSession?.staleTimer) clearTimer(previousSession.staleTimer);
    const session = { socketId: socket.id, active: true, lastActivity: now(), staleTimer: null };
    entry.sessions.set(socket.id, session);
    scheduleHeartbeatExpiry(campaignId, userId, session);
    entry.lastSeen = now();
    entry.disconnectedAt = null;

    if (!socket.data.tabletopCampaigns) socket.data.tabletopCampaigns = new Set();
    socket.data.tabletopCampaigns.add(campaignId);
    broadcast(campaignId);
    return true;
  }

  function heartbeat(socket, campaignId, active = true) {
    const userId = socket?.data?.userId;
    if (!userId || !socket.data.tabletopCampaigns?.has(campaignId)) return false;

    const entry = campaigns.get(campaignId)?.get(userId);
    const session = entry?.sessions.get(socket.id);
    if (!session) return false;

    session.active = active !== false;
    session.lastActivity = now();
    scheduleHeartbeatExpiry(campaignId, userId, session);
    entry.lastSeen = now();
    broadcast(campaignId);
    return true;
  }

  function removeSocket(socket) {
    const userId = socket?.data?.userId;
    for (const campaignId of socket?.data?.tabletopCampaigns || []) {
      const members = campaigns.get(campaignId);
      const entry = members?.get(userId);
      if (!entry) continue;

      const session = entry.sessions.get(socket.id);
      if (session?.staleTimer) clearTimer(session.staleTimer);
      entry.sessions.delete(socket.id);
      entry.lastSeen = now();

      if (!entry.sessions.size) {
        entry.disconnectedAt = now();
        if (entry.cleanupTimer) clearTimer(entry.cleanupTimer);

        entry.cleanupTimer = setTimer(() => {
          const current = campaigns.get(campaignId)?.get(userId);
          if (current !== entry || current.sessions.size) return;

          broadcast(campaignId);
          current.cleanupTimer = setTimer(() => {
            const latest = campaigns.get(campaignId);
            if (latest?.get(userId) !== current || current.sessions.size) return;
            latest.delete(userId);
            broadcast(campaignId);
          }, DISCONNECTED_RETENTION_MS);
          current.cleanupTimer?.unref?.();
        }, RECONNECT_WINDOW_MS);
        entry.cleanupTimer?.unref?.();
      }

      broadcast(campaignId);
    }

    socket?.data?.tabletopCampaigns?.clear();
  }

  return {
    register,
    heartbeat,
    removeSocket,
    broadcast,
    getStatus,
    get size() {
      return campaigns.size;
    }
  };
}

module.exports = { createTabletopPresenceRegistry };
