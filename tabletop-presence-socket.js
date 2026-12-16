"use strict";

function attachTabletopPresenceHandlers(socket, {
  allowEvent,
  canAccessCampaign,
  registerPresence,
  tabletopPresence,
  hasDatabase,
  logger = console
} = {}) {
  if (!socket || typeof socket.on !== "function") {
    throw new TypeError("A Socket.IO socket is required.");
  }
  if (typeof allowEvent !== "function" || typeof canAccessCampaign !== "function" ||
      typeof registerPresence !== "function" || !tabletopPresence) {
    throw new TypeError("Presence handler dependencies are incomplete.");
  }

  socket.on("tabletop:ping", (payload, ack) => {
    if (!allowEvent(socket, "tabletop:ping", 12, 60_000)) return;
    const campaignId = String(payload?.campaignId || "");
    if (!socket.data?.userId || !socket.data.tabletopCampaigns?.has(campaignId)) return;
    if (typeof ack === "function") ack({ success: true });
  });

  socket.on("tabletop:presence:heartbeat", payload => {
    if (!allowEvent(socket, "tabletop:presence:heartbeat", 10, 60_000)) return;
    const campaignId = String(payload?.campaignId || "");
    if (!socket.data?.userId || !socket.data.tabletopCampaigns?.has(campaignId)) return;
    tabletopPresence.heartbeat(socket, campaignId, payload?.active !== false);
  });

  socket.on("tabletop:campaign:join", async (payload, ack) => {
    if (!allowEvent(socket, "tabletop:campaign:join", 20, 60_000)) return;
    const respond = result => {
      if (typeof ack === "function") ack(result);
    };
    if (!socket.data?.userId || !hasDatabase) {
      respond({ success: false, error: "Entre na sua conta para acessar a campanha." });
      return;
    }

    const campaignId = String(payload?.campaignId || "");
    if (!/^[a-zA-Z0-9_-]{1,100}$/.test(campaignId)) {
      respond({ success: false, error: "Campanha inválida." });
      return;
    }

    const room = "tabletop:campaign:" + campaignId;
    let joined = false;
    try {
      if (!await canAccessCampaign(socket.data.userId, campaignId)) {
        respond({ success: false, error: "Campanha não encontrada ou sem permissão." });
        return;
      }
      socket.join(room);
      joined = true;

      const registered = await registerPresence(socket, campaignId);
      if (!registered) {
        socket.leave(room);
        joined = false;
        respond({ success: false, error: "Não foi possível registrar sua presença na campanha." });
        return;
      }

      respond({ success: true, campaignId });
    } catch (error) {
      if (joined) socket.leave(room);
      logger.error("[tabletop] Falha ao entrar no canal da campanha:", error.message);
      respond({ success: false, error: "Não foi possível sincronizar a campanha." });
    }
  });
}

module.exports = { attachTabletopPresenceHandlers };
