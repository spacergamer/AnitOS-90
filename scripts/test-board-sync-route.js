const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const express = require("express");
const {registerAuthRoutes} = require("../auth");

async function main() {
  const token = "a".repeat(64);
  const calls = [];
  let campaignFound = true;
  const campaign = {
    id: "campaign-1",
    owner_id: "master-1",
    data: {acts: [{id: "act-1", name: "Ato I"}], chapters: [
      {id: "chapterA", actId: "act-1", name: "Capítulo A"},
      {id: "chapterB", actId: "act-1", name: "Capítulo B"}
    ], snapshots: {
      chapterA: [{id: "char-1", nome: "Aline", hp: 12}, {id: "char-2", name: "Breno", hp: 9}],
      chapterB: [{id: "char-1", nome: "Aline - outro capítulo", hp: 20}]
    }}
  };
  const db = {
    async query(sql, params) {
      if (sql.includes("FROM anitos_sessions s JOIN anitos_users")) {
        assert.equal(params[0], crypto.createHash("sha256").update(token).digest("hex"));
        return {rows: [{id: "master-1", email: "master@example.test", display_name: "Mestre", role: "master"}]};
      }
      throw new Error("Unexpected pool query: " + sql);
    },
    async connect() {
      return {
        async query(sql, params) {
          calls.push({sql: sql.replace(/\s+/g, " ").trim(), params});
          if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") return {rows: []};
          if (sql.includes("SELECT id,owner_id,data FROM anitos_campaigns")) {
            return {rows: campaignFound ? [campaign] : []};
          }
          if (sql.includes("UPDATE anitos_characters legacy")) return {rows: []};
          if (sql.includes("INSERT INTO anitos_characters")) {
            return {rows: [{id: params[0]}]};
          }
          if (sql.includes("SELECT id FROM anitos_tabletop_sprites")) {
            return {rows: params[0] === "sprite-1" ? [{id: "sprite-1"}] : []};
          }
          if (sql.includes("UPDATE anitos_tabletop_sprites SET character_id=NULL,is_character=false")) return {rows: []};
          if (sql.includes("UPDATE anitos_tabletop_sprites SET character_id=$1,is_character=true")) return {rows: []};
          if (sql.includes("DELETE FROM anitos_characters")) return {rows: [], rowCount: campaign.data.snapshots.chapterA.length === 0 ? 2 : 0};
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
  try {
    const ok = await fetch(base + "/api/campaigns/campaign-1/sync-board-characters", {
      method: "POST",
      headers: {cookie: "anitos_session=" + token, "content-type": "application/json"},
      body: JSON.stringify({chapterId: "chapterA"})
    });
    assert.equal(ok.status, 200);
    assert.deepEqual(await ok.json(), {ok: true, chapterId: "chapterA", synced: 2, removed: 0});
    const firstInserts = calls.filter(call => call.sql.startsWith("INSERT INTO anitos_characters"));
    assert.equal(firstInserts.length, 2);
    assert.ok(firstInserts.every(call => call.params[6] === "chapterA"), "source identity must include the chapter");
    const legacyAdoption = calls.filter(call => call.sql.includes("UPDATE anitos_characters legacy"));
    assert.equal(legacyAdoption.length, 2, "legacy assignments are adopted before upsert");
    assert.ok(legacyAdoption.every(call => call.params[0] === "chapterA"));
    assert.equal(legacyAdoption.find(call => call.params[3] === "char-1").params[4], false,
      "a reused character ID is not adopted into a chapter unless the stored data matches");
    assert.equal(legacyAdoption.find(call => call.params[3] === "char-2").params[4], true,
      "a unique legacy character ID can retain its old assignment automatically");
    assert.ok(calls.some(call => call.sql.includes("DELETE FROM anitos_characters") && call.params[2] === "chapterA"),
      "cleanup must be limited to the synchronized chapter");

    calls.length = 0;
    const secondChapter = await fetch(base + "/api/campaigns/campaign-1/sync-board-characters", {
      method: "POST",
      headers: {cookie: "anitos_session=" + token, "content-type": "application/json"},
      body: JSON.stringify({chapterId: "chapterB"})
    });
    assert.equal(secondChapter.status, 200);
    assert.deepEqual(await secondChapter.json(), {ok: true, chapterId: "chapterB", synced: 1, removed: 0});
    const secondInsert = calls.find(call => call.sql.startsWith("INSERT INTO anitos_characters"));
    assert.equal(secondInsert.params[5], "char-1");
    assert.equal(secondInsert.params[6], "chapterB", "same character ID in another chapter must get a separate row");

    calls.length = 0;
    const batch = await fetch(base + "/api/campaigns/campaign-1/sync-board-characters", {
      method: "POST",
      headers: {cookie: "anitos_session=" + token, "content-type": "application/json"},
      body: JSON.stringify({chapterIds: ["chapterA", "chapterB"]})
    });
    assert.equal(batch.status, 200);
    assert.deepEqual(await batch.json(), {ok: true, chapters: ["chapterA", "chapterB"], synced: 3, removed: 0});
    const batchInserts = calls.filter(call => call.sql.startsWith("INSERT INTO anitos_characters"));
    assert.equal(batchInserts.length, 3);
    assert.deepEqual(batchInserts.map(call => call.params[6]), ["chapterA", "chapterA", "chapterB"]);

    calls.length = 0;
    campaign.data.snapshots.chapterA = [{id: "char-with-sprite", nome: "Empregado com Sprite", tabletopSpriteId: "sprite-1"}];
    const spriteSync = await fetch(base + "/api/campaigns/campaign-1/sync-board-characters", {
      method: "POST",
      headers: {cookie: "anitos_session=" + token, "content-type": "application/json"},
      body: JSON.stringify({chapterId: "chapterA"})
    });
    assert.equal(spriteSync.status, 200);
    assert.ok(calls.some(call => call.sql.includes("SELECT id FROM anitos_tabletop_sprites") && call.params[0] === "sprite-1"),
      "the selected Board sprite must belong to the same campaign");
    assert.ok(calls.some(call => call.sql.includes("UPDATE anitos_tabletop_sprites SET character_id=$1,is_character=true")),
      "Board sync links the selected sprite to the newly synchronized ficha");
    assert.ok(calls.some(call => call.sql.includes("UPDATE anitos_tabletop_sprites SET character_id=NULL,is_character=false")),
      "a sprite is detached from any previous ficha before reassignment");

    calls.length = 0;
    campaign.data.snapshots.chapterB = [{id: "duplicate", nome: "Um"}, {id: "duplicate", nome: "Dois"}];
    const invalidBatch = await fetch(base + "/api/campaigns/campaign-1/sync-board-characters", {
      method: "POST",
      headers: {cookie: "anitos_session=" + token, "content-type": "application/json"},
      body: JSON.stringify({chapterIds: ["chapterA", "chapterB"]})
    });
    assert.equal(invalidBatch.status, 400);
    assert.equal(calls.some(call => call.sql.startsWith("INSERT INTO anitos_characters")), false,
      "an invalid chapter prevents writes to every chapter in the batch");
    assert.equal(calls.some(call => call.sql.includes("DELETE FROM anitos_characters")), false);
    assert.equal(calls.at(-2).sql, "ROLLBACK");
    campaign.data.snapshots.chapterB = [{id: "char-1", nome: "Aline - outro capítulo", hp: 20}];

    calls.length = 0;
    campaign.data.snapshots.chapterA = [{id: "duplicate", nome: "Um"}, {id: "duplicate", nome: "Dois"}];
    const invalid = await fetch(base + "/api/campaigns/campaign-1/sync-board-characters", {
      method: "POST",
      headers: {cookie: "anitos_session=" + token, "content-type": "application/json"},
      body: JSON.stringify({chapterId: "chapterA"})
    });
    assert.equal(invalid.status, 400, "duplicate IDs reject the whole snapshot");
    assert.equal(calls.some(call => call.sql.startsWith("INSERT INTO anitos_characters")), false);
    assert.equal(calls.some(call => call.sql.includes("DELETE FROM anitos_characters")), false);
    assert.equal(calls.at(-2).sql, "ROLLBACK");

    calls.length = 0;
    campaign.data.snapshots.chapterA = [];
    const emptySnapshot = await fetch(base + "/api/campaigns/campaign-1/sync-board-characters", {
      method: "POST",
      headers: {cookie: "anitos_session=" + token, "content-type": "application/json"},
      body: JSON.stringify({chapterId: "chapterA"})
    });
    assert.equal(emptySnapshot.status, 200);
    assert.deepEqual(await emptySnapshot.json(), {ok: true, chapterId: "chapterA", synced: 0, removed: 2});
    const cleanup = calls.find(call => call.sql.includes("DELETE FROM anitos_characters"));
    assert.deepEqual(cleanup.params, ["campaign-1", "master-1", "chapterA", []],
      "empty chapter removes only Board-managed rows scoped to that chapter");
    assert.equal(calls.at(-2).sql, "COMMIT");
    assert.equal(calls.at(-1).sql, "RELEASE");

    calls.length = 0;
    campaignFound = false;
    const denied = await fetch(base + "/api/campaigns/not-owned/sync-board-characters", {
      method: "POST",
      headers: {cookie: "anitos_session=" + token, "content-type": "application/json"},
      body: JSON.stringify({chapterId: "chapterA"})
    });
    assert.equal(denied.status, 404);
    assert.equal((await denied.json()).error, "Campanha não encontrada ou sem permissão.");
    assert.equal(calls.some(call => call.sql === "ROLLBACK"), true, "missing or unowned campaign rolls back");
    assert.equal(calls.some(call => call.sql.startsWith("INSERT INTO anitos_characters")), false);
    assert.equal(calls.at(-1).sql, "RELEASE");
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
  console.log("Board sync route transaction tests passed.");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
