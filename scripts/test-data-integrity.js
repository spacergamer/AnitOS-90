const assert = require("node:assert/strict");
const fs = require("node:fs");
const {
  assertJsonDepth,
  validateJsonTree,
  validateCampaignData,
  resolveApiBodyLimit,
  normalizeBoardCharacters,
  hasOnlyKeys
} = require("../auth");

const validCampaign = {
  acts: [{id: "Ato I", name: "Ato I"}],
  chapters: [{id: "c0", actId: "Ato I", name: "0 - Teste"}],
  snapshots: {c0: [{id: "char-1", nome: "Ash", skills: {s: 0, o: 0, c: 0, p: 0}}]},
  extraFriends: [],
  extraEnemies: [],
  extraPets: [],
  shops: []
};

assert.equal(validateCampaignData(validCampaign), true);
assert.throws(() => validateCampaignData({...validCampaign, snapshots: []}), /lista de fichas/i);
assert.throws(() => validateCampaignData({...validCampaign, chapters: [{id: "c1", actId: "Ato inexistente", name: "Inválido"}]}), /capítulo inválido/i);
assert.throws(() => validateCampaignData({...validCampaign, snapshots: {c0: Array(201).fill({id: "x", nome: "Personagem"})}}), /lista de personagens inválida/i);
assert.throws(() => validateJsonTree(JSON.parse('{"__proto__":{"polluted":true}}')), /propriedade não permitida/i);

let deep = {};
let cursor = deep;
for (let i = 0; i < 26; i++) cursor = cursor.next = {};
assert.throws(() => validateJsonTree(deep), /profundidade permitida/i);
assert.throws(() => assertJsonDepth(Buffer.from('{"a":{"b":{"c":1}}}'), 2), error => error.type === "entity.too.deep" && error.status === 400);
assert.doesNotThrow(() => assertJsonDepth(Buffer.from('{"text":"{ [ ] } \\" safe","list":[1,2]}'), 3));

assert.equal(resolveApiBodyLimit({method: "POST", originalUrl: "/api/communities"}), "15mb");
assert.equal(resolveApiBodyLimit({method: "POST", originalUrl: "/api/auth/profile"}), "2mb");
assert.equal(resolveApiBodyLimit({method: "PATCH", originalUrl: "/api/campaigns/camp-1"}), "2mb");
assert.equal(resolveApiBodyLimit({method: "POST", originalUrl: "/api/campaigns/camp-1/characters"}), "512kb");
assert.equal(resolveApiBodyLimit({method: "POST", originalUrl: "/api/posts"}), "6mb");
assert.equal(resolveApiBodyLimit({method: "PATCH", originalUrl: "/api/posts/post-1"}), "1mb");
assert.equal(resolveApiBodyLimit({method: "POST", originalUrl: "/api/auth/login"}), "256kb");

assert.equal(hasOnlyKeys({name: "Campanha", data: {}}, ["name", "data"]), true);
assert.equal(hasOnlyKeys({name: "Campanha", isAdmin: true}, ["name", "data"]), false);
assert.equal(normalizeBoardCharacters(validCampaign.snapshots.c0).length, 1);
assert.throws(() => normalizeBoardCharacters(Array(201).fill({id: "x", nome: "Personagem"})), /at most 200/i);
assert.throws(() => normalizeBoardCharacters([{id: "same", nome: "Um"}, {id: "same", nome: "Dois"}]), /duplicate character IDs/i);
assert.throws(() => normalizeBoardCharacters([{id: "", nome: "Sem ID"}]), /valid id and name/i);

const auth = fs.readFileSync("auth.js", "utf8");
const server = fs.readFileSync("server.js", "utf8");
const board = fs.readFileSync("public/board.html", "utf8");
const boardApp = fs.readFileSync("public/board-app.js", "utf8");
const moderationPopup = fs.readFileSync("public/moderation.js", "utf8");
const mailbox = fs.readFileSync("public/mail.html", "utf8");
assert.match(auth, /express\.json\(\{limit, strict: true, verify:/);
assert.match(auth, /entity\.too\.large/);
assert.match(auth, /entity\.too\.deep/);
const postLimitChecks = (auth.match(/Array\.from\(visibleText\)\.length\s*>\s*500/g) || []).length;
assert.equal(postLimitChecks, 2, "both post creation and editing enforce the 500-character backend limit");
assert.ok(auth.includes('hasOnlyKeys(req.body, ["subject", "content", "visibility", "communityId", "postType", "poll"])'));
assert.ok(auth.includes('hasOnlyKeys(req.body, ["subject", "content"])'));
assert.match(auth, /u\.moderation_status=\x27active\x27 OR \(u\.moderation_status=\x27suspended\x27 AND u\.suspended_until IS NOT NULL AND u\.suspended_until<=now\(\)\)/);
assert.match(auth, /author\.moderation_status=\x27active\x27 OR \(author\.moderation_status=\x27suspended\x27 AND author\.suspended_until IS NOT NULL AND author\.suspended_until<=now\(\)\)/);
assert.match(auth, /FROM anitos_posts p JOIN anitos_users u ON u\.id=p\.user_id/);
assert.match(auth, /JOIN anitos_users author ON author\.id=p\.user_id/);
assert.ok(auth.includes("count(*)::int AS count FROM anitos_moderation_actions WHERE target_id=$1 AND action='warn'"));
assert.ok(auth.includes("warningCount>=3"));
assert.ok(auth.includes("14*86400000"));
assert.ok(auth.includes("SELECT id FROM anitos_users WHERE is_dev=true"));
assert.ok(auth.includes("popup_dismissed_at IS NULL"));
assert.ok(auth.includes("notice_type IN (\'moderation_warning\',\'moderation_penalty\')"));
assert.ok(auth.includes("A equipe de moderação emitiu um aviso para esta conta."));
assert.ok(auth.includes("penaltyType:\"ban\""));
assert.ok(auth.includes("penaltyType:\"suspend\""));
assert.ok(auth.includes("moderation_status='banned'"));
assert.ok(auth.includes("profile_photo_url=NULL,profile_banner_url=NULL"));
assert.ok(auth.includes("profile_fields='[]'::jsonb,profile_details='{}'::jsonb"));
assert.ok(auth.includes("DELETE FROM anitos_posts WHERE user_id=$1"));
assert.ok(auth.includes('if(user.moderation_status==="banned")'));
assert.ok(auth.includes('user.moderation_status==="banned") { auditSecurity(req,"auth.recovery"'));
assert.ok(auth.includes("moderation_status<>'banned'"));

assert.ok(auth.includes("socket.data?.userId===report.target_id)socket.disconnect(true)"));
assert.ok(auth.includes('socket.data?.userId===report.target_id)socket.disconnect(true)'));
assert.ok(server.includes('app.set("io",io)'));
assert.ok(auth.includes("moderation_status===\"banned\"&&!isModerationRead"));
assert.ok(moderationPopup.includes("SUSPENSÃO"));
assert.ok(moderationPopup.includes("BANIMENTO"));
assert.ok(moderationPopup.includes("anitos-warning-backdrop::after"));
assert.ok(auth.includes('["action","note","days","transcription"]'));
assert.ok(auth.includes('transcription=typeof req.body?.transcription==="string"?req.body.transcription.trim().slice(0,1500):""'));
assert.ok(auth.includes("reportDetails:report.details||\"\",transcription"));
assert.ok(moderationPopup.includes('typeof metadata.transcription === "string" ? metadata.transcription : (metadata.reportDetails || "Não fornecida.")'));
assert.ok(moderationPopup.includes("Avisos: "));
assert.ok(moderationPopup.includes("Transcrição:"));
assert.ok(moderationPopup.includes("setInterval(showPendingWarning, 12000)"));
assert.ok(moderationPopup.includes("metadata.warningCount"));
assert.ok(auth.includes("dev_moderation_alert"));
assert.match(auth, /c\.visibility='public' OR c\.owner_id=\$1 OR EXISTS\(SELECT 1 FROM anitos_community_members access_member/);
assert.doesNotMatch(auth, /c\.visibility IN \('public','secret'\)/, "secret communities must never be exposed by a public visibility shortcut");
assert.match(auth, /WHERE id=\$3 AND owner_id=\$4 RETURNING id,campaign_id,name,data/);
assert.match(auth, /WHERE id=\$3 AND owner_id=\$4 RETURNING id,owner_id,title,join_code,data,updated_at/);
assert.ok(board.includes("src=\"/board-app.js\""));
assert.match(auth, /source_chapter_id text/);
assert.match(auth, /anitos_characters_source_chapter_key_idx/);
assert.match(auth, /app\.post\("\/api\/campaigns\/:id\/reconcile-board-characters"/);
assert.match(boardApp, /reconcile-board-characters/);
assert.match(auth, /NOT \(source_key = ANY\(\$4::text\[\]\)\)/);
assert.match(boardApp, /function boardAssignmentKey\(chapterId, sourceKey\)/);
assert.match(boardApp, /const remoteDirtyChapters = new Set\(\)/);
assert.match(boardApp, /chapterIds: chaptersToSync/);
assert.match(boardApp, /remoteDirtyChapters\.clear\(\)/);
assert.match(boardApp, /item\.source_chapter_id/);
assert.match(boardApp, /c\.assignedHandle = remoteCampaignId && activeChap/);
assert.doesNotMatch(boardApp, /boardAssignments\[boardAssignmentKey\(activeChap, c\.id\)\] \|\| c\.assignedHandle/);
assert.match(boardApp, /function escapeHtml\(value\)/);
assert.match(boardApp, /data-act-id=/);
assert.match(boardApp, /data-chapter-id=/);
assert.doesNotMatch(board, /onclick="selectAct\('/);
assert.doesNotMatch(board, /onclick="selectChapter\('/);
assert.match(boardApp, /escapeHtml\(safeBoardClass\(c\.classFont\)\)/);
assert.match(boardApp, /escapeHtml\(safeBoardColor\(friend\.color\)\)/);
assert.match(boardApp, /escapeHtml\(shop\.nome \|\| ''\)/);

console.log("P1 data integrity regression tests passed.");
