const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const express = require("express");
const {registerAuthRoutes} = require("../auth");

async function main() {
  const masterToken = "a".repeat(64);
  const playerToken = "b".repeat(64);
  const calls = [];
  let connectCount = 0;
  const campaign = {
    id: "campaign-1",
    owner_id: "master-1",
    data: {
      acts: [{id: "act-1", name: "Ato I"}],
      chapters: [
        {id: "chapterA", actId: "act-1", name: "A"},
        {id: "chapterB", actId: "act-1", name: "B"}
      ],
      snapshots: {
        chapterA: [{id: "char-1", nome: "Aline"}],
        chapterB: [],
        chapterC: [{id: "char-3", nome: "Caio"}]
      }
    }
  };
  const db = {
    async query(sql, params) {
      if (sql.includes("FROM anitos_sessions s JOIN anitos_users")) {
        const hash = params[0];
        if (hash === crypto.createHash("sha256").update(masterToken).digest("hex")) {
          return {rows: [{id: "master-1", role: "master", display_name: "Mestre"}]};
        }
        if (hash === crypto.createHash("sha256").update(playerToken).digest("hex")) {
          return {rows: [{id: "player-1", role: "player", display_name: "Jogador"}]};
        }
        return {rows: []};
      }
      throw new Error("Unexpected pool query: " + sql);
    },
    async connect() {
      connectCount++;
      return {
        async query(sql, params) {
          calls.push({sql: sql.replace(/\s+/g, " ").trim(), params});
          if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) return {rows: []};
          if (sql.includes("SELECT id,owner_id,data FROM anitos_campaigns")) return {rows: params[1] === campaign.owner_id ? [campaign] : []};
          if (sql.includes("DELETE FROM anitos_characters") && sql.includes("source_chapter_id IS NULL")) return {rows: [], rowCount: 1};
          if (sql.includes("DELETE FROM anitos_characters")) return {rows: [], rowCount: 2};
          throw new Error("Unexpected client query: " + sql);
        },
        release() { calls.push({sql: "RELEASE", params: []}); }
      };
    }
  };
  const app = express();
  registerAuthRoutes(app, express, db);
  const server = await new Promise(resolve => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
  });
  const base = "http://127.0.0.1:" + server.address().port;
  async function reconcile(token, body = {}) {
    return fetch(base + "/api/campaigns/campaign-1/reconcile-board-characters", {
      method: "POST",
      headers: {cookie: "anitos_session=" + token, "content-type": "application/json"},
      body: JSON.stringify(body)
    });
  }
  try {
    const denied = await reconcile(playerToken);
    assert.equal(denied.status, 404);
    assert.equal(connectCount, 1, "campaign ownership, not account role, controls reconciliation access");
    assert.equal(calls.some(call => call.sql === "ROLLBACK"), true, "non-owner reconciliation is rolled back");

    const response = await reconcile(masterToken);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {ok: true, removed: 3});
    const cleanup = calls.find(call => call.sql.includes("DELETE FROM anitos_characters"));
    assert.deepEqual(cleanup.params, ["campaign-1", "master-1", ["chapterA"]],
      "deleted chapters and empty snapshots are removed; populated chapters are retained");
    const legacyCleanup = calls.find(call => call.sql.includes("source_chapter_id IS NULL"));
    assert.deepEqual(legacyCleanup.params, ["campaign-1", "master-1", ["char-1"]],
      "unscoped legacy rows are deleted only when their character ID no longer exists in a retained chapter");
    assert.equal(calls.at(-2).sql, "COMMIT");
    assert.equal(calls.at(-1).sql, "RELEASE");

    const invalid = await reconcile(masterToken, {unexpected: true});
    assert.equal(invalid.status, 400, "the reconciliation endpoint rejects unexpected input");

    campaign.data.snapshots.chapterA = [{id: "duplicate", nome: "Um"}, {id: "duplicate", nome: "Dois"}];
    calls.length = 0;
    const invalidSnapshot = await reconcile(masterToken);
    assert.equal(invalidSnapshot.status, 400, "invalid chapter snapshots must prevent destructive cleanup");
    assert.equal(calls.some(call => call.sql.includes("DELETE FROM anitos_characters")), false);
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
  console.log("Board deleted-chapter reconciliation tests passed.");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
