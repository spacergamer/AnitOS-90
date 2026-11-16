const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const express = require("express");
const {registerAuthRoutes} = require("../auth");

async function main() {
  const tokens = {guest: "c".repeat(64), member: "d".repeat(64), owner: "e".repeat(64)};
  const users = {guest: "guest-1", member: "member-1", owner: "owner-1"};
  const calls = [];
  const db = {
    async query(sql, params) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      calls.push({sql: normalized, params});
      if (normalized.includes("anitos_rate_limits")) throw new Error("Unexpected query: " + normalized);
      if (normalized.includes("FROM anitos_sessions s JOIN anitos_users")) {
        const hash = params[0];
        for (const [role, token] of Object.entries(tokens)) {
          if (hash === crypto.createHash("sha256").update(token).digest("hex")) {
            return {rows: [{id: users[role], username: role, display_name: role, role: "player"}]};
          }
        }
        return {rows: []};
      }
      if (normalized.includes("FROM anitos_communities c WHERE c.id=$2")) {
        assert.match(normalized, /c\.visibility IN \('public','secret'\) OR c\.owner_id=\$1 OR EXISTS/);
        const userId = params[0];
        const communityId = params[1];
        if (communityId === "public-1" || communityId === "secret-1" || userId === users.member || userId === users.owner) {
          return {rows: [{
            id: communityId, name: "Comunidade", slug: "comunidade", description: "",
            category: "Sci-Fi", visibility: communityId === "public-1" ? "public" : communityId === "secret-1" ? "secret" : "private",
            image_url: null, created_at: "2026-01-01T00:00:00.000Z", owner_id: users.owner, owner_display_name: "owner", owner_username: "owner",
            moderators: [{username: "moderator", display_name: "Moderator"}], member_count: 2,
            is_member: userId === users.member, is_owner: userId === users.owner,
            request_status: null
          }]};
        }
        return {rows: []};
      }
      if (normalized.includes("FROM anitos_communities c WHERE")) return {rows: []};
      throw new Error("Unexpected query: " + normalized);
    }
  };

  const app = express();
  app.use(express.json());
  registerAuthRoutes(app, express, db);
  const server = await new Promise(resolve => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
  });
  const base = "http://127.0.0.1:" + server.address().port;
  const get = (id, token) => fetch(base + "/api/communities/" + id, {
    headers: {cookie: "anitos_session=" + token}
  });

  try {
    const categoriesResponse = await fetch(base + "/api/communities", {
      headers: {cookie: "anitos_session=" + tokens.guest}
    });
    assert.equal(categoriesResponse.status, 200);
    const categoriesPayload = await categoriesResponse.json();
    assert.deepEqual(categoriesPayload.categories, [
      "Fórum e discussão", "Artes e designs", "Mesas online", "Criação de mapas",
      "Roleplay", "Fã-clube", "Amizade", "Dicas e suporte"
    ], "the API must expose only the eight approved community categories");

    const legacyCategoryFilter = await fetch(base + "/api/communities?category=High%20Fantasy", {
      headers: {cookie: "anitos_session=" + tokens.guest}
    });
    assert.equal(legacyCategoryFilter.status, 400, "legacy RPG models must not be exposed as community categories");

    const legacyCategoryCreate = await fetch(base + "/api/communities", {
      method: "POST",
      headers: {cookie: "anitos_session=" + tokens.guest, "content-type": "application/json"},
      body: JSON.stringify({name: "Teste", category: "High Fantasy"})
    });
    assert.equal(legacyCategoryCreate.status, 400, "the API must reject legacy model names as community categories");

    const hidden = await get("private-1", tokens.guest);
    assert.equal(hidden.status, 404, "private community details must be hidden from non-members");
    const member = await get("private-1", tokens.member);
    assert.equal(member.status, 200, "members can open private communities");
    const profilePayload = await member.json();
    assert.equal(profilePayload.community.owner_display_name, "owner");
    assert.equal(profilePayload.community.owner_username, "owner");
    assert.deepEqual(profilePayload.community.moderators, [{username: "moderator", display_name: "Moderator"}]);
    assert.equal(profilePayload.community.category, "Sci-Fi");
    assert.equal(profilePayload.community.created_at, "2026-01-01T00:00:00.000Z");
    const owner = await get("private-1", tokens.owner);
    assert.equal(owner.status, 200, "owners can open their private communities");
    const publicCommunity = await get("public-1", tokens.guest);
    assert.equal(publicCommunity.status, 200, "public communities remain visible");
    const secretInvite = await get("secret-1", tokens.guest);
    assert.equal(secretInvite.status, 200, "secret communities can be opened through their unlisted invitation URL");
    console.log("Private community access tests passed.");
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
