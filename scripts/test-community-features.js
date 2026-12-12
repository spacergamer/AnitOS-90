const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const express = require("express");
const {registerAuthRoutes, generateCommunitySearchKeywords} = require("../auth");

async function main() {
  const keywords = generateCommunitySearchKeywords(
    "Clube de Programação",
    "<p>Aprenda desenvolvimento web, JavaScript e tecnologia. Programação para iniciantes.</p>"
  );
  assert.ok(keywords.includes("programacao"), "accents must be normalized in generated keywords");
  assert.ok(keywords.includes("desenvolvimento"));
  assert.ok(keywords.includes("javascript"));
  assert.ok(keywords.includes("tecnologia"));
  assert.ok(!keywords.includes("para"), "Portuguese stop words must be excluded");
  assert.deepEqual(generateCommunitySearchKeywords("Programação", ""), ["programacao"]);

  const tokens = {
    owner: "a".repeat(64),
    member: "b".repeat(64)
  };
  const users = {owner: "owner-1", member: "member-1"};
  const queries = [];
  const clientQueries = [];
  const db = {
    async query(sql, params) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      queries.push({sql: normalized, params});
      if (normalized.includes("FROM anitos_sessions s JOIN anitos_users")) {
        const hash = params[0];
        for (const [role, token] of Object.entries(tokens)) {
          if (hash === crypto.createHash("sha256").update(token).digest("hex")) {
            return {rows: [{id: users[role], username: role, display_name: role, role: "player"}]};
          }
        }
        return {rows: []};
      }
      if (normalized.includes("FROM anitos_communities c WHERE")) {
        assert.match(normalized, /c\.search_keywords && \$\d+::text\[\]/, "community discovery must query generated keywords");
        const keywordParam = params.find(value => Array.isArray(value));
        assert.deepEqual(keywordParam, ["programacao"]);
        return {rows: [{
          id: "community-1", name: "Clube de tecnologia", slug: "clube-de-tecnologia",
          description: "<p>Desenvolvimento web</p>", category: "Fórum e discussão",
          visibility: "public", image_url: null, icon: "🌐", owner_id: users.owner,
          created_at: new Date("2026-01-01T00:00:00Z"), member_count: 2,
          is_member: false, is_owner: false, request_status: null
        }]};
      }
      throw new Error("Unexpected database query: " + normalized);
    },
    async connect() {
      return {
        async query(sql, params) {
          const normalized = sql.replace(/\s+/g, " ").trim();
          clientQueries.push({sql: normalized, params});
          if (normalized === "BEGIN" || normalized === "COMMIT" || normalized === "ROLLBACK") return {rows: []};
          if (normalized === "SELECT c.id,c.owner_id,c.visibility,(c.owner_id=$2 OR EXISTS(SELECT 1 FROM anitos_community_members m WHERE m.community_id=c.id AND m.user_id=$2)) AS has_access FROM anitos_communities c WHERE c.id=$1 FOR UPDATE") {
            if (params[0] === "missing") return {rows: []};
            return {rows: [{id: params[0], owner_id: users.owner, visibility: "public", has_access: true}]};
          }
          if (normalized === "DELETE FROM anitos_communities WHERE id=$1") return {rowCount: 1, rows: []};
          throw new Error("Unexpected client query: " + normalized);
        },
        release() {}
      };
    }
  };

  const app = express();
  app.use(express.json());
  registerAuthRoutes(app, express, db);
  const server = await new Promise(resolve => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
  });
  const base = "http://127.0.0.1:" + server.address().port;
  const request = (path, token, options = {}) => fetch(base + path, {
    ...options,
    headers: {cookie: "anitos_session=" + token, ...(options.headers || {})}
  });

  try {
    const searchResponse = await request("/api/communities?q=programa%C3%A7%C3%A3o", tokens.member);
    assert.equal(searchResponse.status, 200);
    const searchPayload = await searchResponse.json();
    assert.equal(searchPayload.communities.length, 1);
    assert.equal(searchPayload.communities[0].name, "Clube de tecnologia");

    const denied = await request("/api/communities/community-1", tokens.member, {method: "DELETE"});
    assert.equal(denied.status, 403, "a non-owner must not delete a community");
    assert.ok(clientQueries.some(call => call.sql === "ROLLBACK"));
    assert.ok(!clientQueries.some(call => call.sql.startsWith("DELETE FROM anitos_communities")));

    const deleted = await request("/api/communities/community-1", tokens.owner, {method: "DELETE"});
    assert.equal(deleted.status, 200);
    assert.deepEqual(await deleted.json(), {deleted: true});
    assert.ok(clientQueries.some(call => call.sql === "DELETE FROM anitos_communities WHERE id=$1"));

    const missing = await request("/api/communities/missing", tokens.owner, {method: "DELETE"});
    assert.equal(missing.status, 404);
    console.log("Community keyword search and deletion tests passed.");
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
