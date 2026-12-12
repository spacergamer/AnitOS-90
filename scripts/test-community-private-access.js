const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const express = require("express");
const {registerAuthRoutes} = require("../auth");

async function main() {
  const tokens = {
    guest: "c".repeat(64),
    member: "d".repeat(64),
    owner: "e".repeat(64),
    invitee: "f".repeat(64)
  };
  const users = {guest: "guest-1", member: "member-1", owner: "owner-1", invitee: "invitee-1"};
  const communities = {
    "public-1": {id: "public-1", owner_id: users.owner, visibility: "public"},
    "private-1": {id: "private-1", owner_id: users.owner, visibility: "private"},
    "secret-1": {id: "secret-1", owner_id: users.owner, visibility: "secret"}
  };
  const members = new Set(["private-1:member-1", "secret-1:member-1"]);
  const invitations = new Set(["secret-1:invitee-1"]);
  const calls = [];
  const db = {
    async query(sql, params = []) {
      const normalized = sql.replace(/\\s+/g, " ").trim();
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
        assert.match(normalized, /c\\.visibility='public' OR c\\.owner_id=\\$1 OR EXISTS/);
        assert.doesNotMatch(normalized, /c\\.visibility IN \\('public','secret'\\)/);
        const userId = params[0], community = communities[params[1]];
        const isMember = !!community && (members.has(community.id + ":" + userId) || community.owner_id === userId);
        const isInvited = !!community && invitations.has(community.id + ":" + userId);
        if (community && (community.visibility === "public" || isMember || isInvited)) {
          return {rows: [{
            id: community.id, name: "Comunidade", slug: "comunidade", description: "",
            category: "Sci-Fi", visibility: community.visibility, image_url: null,
            created_at: "2026-01-01T00:00:00.000Z", owner_id: community.owner_id,
            owner_display_name: "owner", owner_username: "owner",
            moderators: [{username: "moderator", display_name: "Moderator"}], member_count: 2,
            is_member: isMember, is_owner: community.owner_id === userId,
            request_status: null, is_invited: isInvited
          }]};
        }
        return {rows: []};
      }
      if (normalized === "SELECT id,owner_id,visibility FROM anitos_communities WHERE id=$1") {
        const community = communities[params[0]];
        return {rows: community ? [community] : []};
      }
      if (normalized === "SELECT role FROM anitos_community_members WHERE community_id=$1 AND user_id=$2") {
        return {rows: members.has(params[0] + ":" + params[1]) ? [{role: "member"}] : []};
      }
      if (normalized === "SELECT community_id FROM anitos_community_invitations WHERE community_id=$1 AND user_id=$2 AND status='pending'") {
        return {rows: invitations.has(params[0] + ":" + params[1]) ? [{community_id: params[0]}] : []};
      }
      if (normalized.startsWith("INSERT INTO anitos_community_members")) {
        members.add(params[0] + ":" + params[1]);
        return {rows: []};
      }
      if (normalized.startsWith("UPDATE anitos_community_invitations SET status='accepted'")) {
        invitations.delete(params[0] + ":" + params[1]);
        return {rows: []};
      }
      if (normalized.startsWith("DELETE FROM anitos_community_requests") || normalized.startsWith("UPDATE anitos_communities SET updated_at")) {
        return {rows: []};
      }
      if (normalized.startsWith("SELECT c.owner_id,c.visibility,") && normalized.includes("FROM anitos_communities c WHERE c.id=$1")) {
        const community = communities[params[0]];
        const userId = params[1];
        const hasAccess = !!community && (community.owner_id === userId || members.has(community.id + ":" + userId));
        return {rows: community ? [{owner_id: community.owner_id, visibility: community.visibility, has_access: hasAccess}] : []};
      }
      if (normalized === "SELECT owner_id FROM anitos_communities WHERE id=$1") {
        const community = communities[params[0]];
        return {rows: community ? [{owner_id: community.owner_id}] : []};
      }
      if (normalized.startsWith("DELETE FROM anitos_community_members")) {
        members.delete(params[0] + ":" + params[1]);
        return {rows: []};
      }
      if (normalized.includes("FROM anitos_communities c WHERE") && normalized.includes("search_keywords")) {
        assert.match(normalized, /c\\.visibility IN \\('public','private'\\)/);
        assert.doesNotMatch(normalized, /'secret'/);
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
  const join = (id, token) => fetch(base + "/api/communities/" + id + "/join", {
    method: "POST",
    headers: {cookie: "anitos_session=" + token, "content-type": "application/json"},
    body: "{}"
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

    const publicList = await fetch(base + "/api/communities?view=public", {
      headers: {cookie: "anitos_session=" + tokens.guest}
    });
    assert.equal(publicList.status, 200);
    assert.ok(calls.some(call => call.sql.includes("c.visibility IN ('public','private')")),
      "the discoverable list must exclude secret communities");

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

    const secretWithoutInvite = await get("secret-1", tokens.guest);
    assert.equal(secretWithoutInvite.status, 404, "secret community details must be invisible without an invitation");
    const secretInvitee = await get("secret-1", tokens.invitee);
    assert.equal(secretInvitee.status, 200, "a valid invitee can open the invitation link");
    assert.equal((await secretInvitee.json()).community.is_invited, true);

    const deniedJoin = await join("secret-1", tokens.guest);
    assert.equal(deniedJoin.status, 404, "knowing a secret community ID must not allow joining");
    const accepted = await join("secret-1", tokens.invitee);
    assert.equal(accepted.status, 200, "a pending invitation allows joining a secret community");
    assert.equal((await accepted.json()).status, "member");
    assert.ok(members.has("secret-1:invitee-1"), "accepted invitation must persist membership");

    const left = await fetch(base + "/api/communities/secret-1/membership", {
      method: "DELETE", headers: {cookie: "anitos_session=" + tokens.invitee}
    });
    assert.equal(left.status, 200, "a participant can leave a secret community");
    assert.ok(!members.has("secret-1:invitee-1"), "leaving must remove persisted membership");

    console.log("Private and secret community access tests passed.");
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
