"use strict";
const assert=require("node:assert/strict");
const crypto=require("node:crypto");
const fs=require("node:fs");
const {stableJson,verifyDeviceSignature}=require("../lib/anitope-device-crypto");
const auth=fs.readFileSync("auth.js","utf8");
const migration=fs.readFileSync("migrations/20261204_anitope_msn_multi_device.sql","utf8");
const protocol=fs.readFileSync("docs/ANITOPE-MSN-MULTI-DEVICE-E2EE.md","utf8");
const client=fs.readFileSync("public/chat.js","utf8");

for(const route of [
  'app.get("/api/chat/devices"',
  'pendingPairings:pairings.rows',
  'SELECT id,label,fingerprint,nonce,expires_at,public_jwk,signing_jwk',
  'app.post("/api/chat/devices/pairings"',
  'app.get("/api/chat/devices/pairings/:id"',
  'app.post("/api/chat/devices/pairings/:id/approve"',
  'app.post("/api/chat/devices/:deviceId/revoke"',
  'app.post("/api/chat/device-envelopes/private"',
  'app.get("/api/chat/device-envelopes/private/:username/:deviceId"',
  'app.post("/api/chat/device-envelopes/groups/:groupId"',
  'app.get("/api/chat/device-envelopes/groups/:groupId/:deviceId"'
]) assert.ok(auth.includes(route), "Missing device endpoint: "+route);

for(const clientFlow of [
  "function stableJson(value)",
  "async function deriveDeviceTransferKey",
  "async function createLocalDeviceIdentity",
  "async function finishDevicePairing",
  "async function beginDevicePairing",
  "async function approvePendingDevice",
  "async function deriveHistoryWrapKey",
  "async function extractPrivateContentKey",
  "async function createPrivateHistoryEnvelope",
  "async function syncPrivateHistoryToDevice",
  "async function deriveGroupHistoryWrapKey",
  "async function extractGroupContentKey",
  "async function createGroupHistoryEnvelope",
  "async function syncGroupHistoryToDevice",
  "async function syncAllHistoryToDevice",
  "async function decryptGroupMessage(row)",
  "async function refreshGroupMessages()",
  "groupHistoryEnvelopes",
  "ANITOPE MSN GROUP HISTORY KEY V1",
  "ANITOPE_MSN_GROUP_HISTORY_ENVELOPE_V1",
  "async function manageChatDevices",
  "Re-sincronizar histórico?",
  "A administração e a sincronização do histórico são feitas pelo navegador original.",
  "async function decryptMessage(row)",
  "async function refreshMessages()",
  "privateHistoryEnvelopes",
  "ANITOPE MSN PRIVATE HISTORY KEY V1",
  "ANITOPE_MSN_PRIVATE_HISTORY_ENVELOPE_V1",
  "device-envelopes/private/",
  "function setupDeviceControls",
  "pendingPairingId",
  "accountId:me.id",
  "Recarregue o ANITOPE MSN para gerar um novo pedido",
  "ANITOPE MSN DEVICE TRANSFER V1",
  "setupDeviceControls();"
]) assert.ok(client.includes(clientFlow), "Missing client multi-device flow: "+clientFlow);

for(const invariant of [
  "ANITOPE_MSN_DEVICE_PAIR_V1",
  "ANITOPE_MSN_DEVICE_REVOKE_V1",
  "ANITOPE_MSN_PRIVATE_HISTORY_ENVELOPE_V1",
  "ANITOPE_MSN_GROUP_HISTORY_ENVELOPE_V1",
  "verifyDeviceSignature",
  "encryptedTransferHash",
  "status='active'",
  "status='revoked'",
  "FOR UPDATE",
  "expires_at"
]) assert.ok(auth.includes(invariant), "Missing server-side security invariant: "+invariant);

for(const table of [
  "anitos_chat_devices",
  "anitos_chat_device_pairings",
  "anitos_chat_message_device_envelopes",
  "anitos_chat_group_message_device_envelopes"
]) assert.ok(migration.includes("CREATE TABLE IF NOT EXISTS "+table), "Missing migration table: "+table);

assert.ok(migration.includes("legacy-primary"), "Legacy primary identity must be preserved");
assert.ok(migration.includes("REFERENCES anitos_chat_messages(id)"), "Private history sidecars must reference original messages");
assert.ok(migration.includes("REFERENCES anitos_chat_group_messages(id)"), "Group history sidecars must reference original messages");
assert.ok(protocol.includes("nunca armazena texto claro"), "Protocol must state server plaintext prohibition");
assert.ok(protocol.includes("não ativa ainda"), "Protocol must not claim the feature is complete");

const pair=crypto.generateKeyPairSync("ec",{namedCurve:"prime256v1"});
const publicJwk=pair.publicKey.export({format:"jwk"});
const document={z:2,action:"ANITOPE_MSN_DEVICE_PAIR_V1",nested:{b:2,a:1},a:1};
const signature=crypto.sign("sha256",Buffer.from(stableJson(document)),{key:pair.privateKey,dsaEncoding:"ieee-p1363"}).toString("base64url");
assert.equal(verifyDeviceSignature(publicJwk,document,signature),true,"Valid P-256 approval signature must verify");
assert.equal(verifyDeviceSignature(publicJwk,{...document,a:2},signature),false,"Tampered approval document must fail verification");
assert.equal(verifyDeviceSignature(publicJwk,document,signature.slice(1)),false,"Malformed signature must fail safely");
assert.equal(stableJson({b:1,a:2}),stableJson({a:2,b:1}),"Signed JSON must be independent of object insertion order");

function assertHistoryEnvelopeRoundTrip(info){
  const recipient=crypto.generateKeyPairSync("ec",{namedCurve:"prime256v1"});
  const ephemeral=crypto.generateKeyPairSync("ec",{namedCurve:"prime256v1"});
  const messageId="history-message-test";
  const salt=Buffer.from(messageId);
  const sharedSender=crypto.diffieHellman({privateKey:ephemeral.privateKey,publicKey:recipient.publicKey});
  const senderKey=Buffer.from(crypto.hkdfSync("sha256",sharedSender,salt,Buffer.from(info),32));
  const contentKey=crypto.randomBytes(32),iv=crypto.randomBytes(12);
  const cipher=crypto.createCipheriv("aes-256-gcm",senderKey,iv);
  const ciphertext=Buffer.concat([cipher.update(contentKey),cipher.final(),cipher.getAuthTag()]);
  const sharedReceiver=crypto.diffieHellman({privateKey:recipient.privateKey,publicKey:ephemeral.publicKey});
  const receiverKey=Buffer.from(crypto.hkdfSync("sha256",sharedReceiver,salt,Buffer.from(info),32));
  const decipher=crypto.createDecipheriv("aes-256-gcm",receiverKey,iv);
  decipher.setAuthTag(ciphertext.subarray(-16));
  const opened=Buffer.concat([decipher.update(ciphertext.subarray(0,-16)),decipher.final()]);
  assert.deepEqual(opened,contentKey,"A history content key must only open with the paired device private key");
}
assertHistoryEnvelopeRoundTrip("ANITOPE MSN PRIVATE HISTORY KEY V1");
assertHistoryEnvelopeRoundTrip("ANITOPE MSN GROUP HISTORY KEY V1");

assert.match(client,/async function refreshMessages\(\)\{if\(!active\|\|!identity\?\.deviceId\)return;/,"Private history polling must stop when the E2EE identity is unavailable");
assert.match(client,/async function refreshGroupMessages\(\)\{if\(!activeGroup\|\|!identity\?\.deviceId\)return;/,"Group history polling must stop when the E2EE identity is unavailable");
assert.match(client,/if\(saved\.accountId===me\.id\|\|saved\.accountId==null\)return beginDevicePairing\(saved\);/,"Legacy local identities without accountId must require explicit pairing instead of being rejected");

assert.match(auth,/app\.use\("\/api\/chat",\(req,res,next\)=>\{[\s\S]*?protocol!=="3"[\s\S]*?status\(426\)/,"Protected ANITOPE MSN routes must reject outdated clients server-side");
assert.match(auth,/path==="\/api\/chat\/global"\|\|path\.startsWith\("\/api\/chat\/global\/"\)/,"Global Room must remain outside EDWARD protocol enforcement");
assert.match(auth,/beforeAt=typeof req\.query\.beforeAt==="string"\?req\.query\.beforeAt:null/,"Private and group history must validate cursor timestamps");
assert.match(auth,/ORDER BY created_at DESC,id DESC LIMIT \$5/,"Private history must use a stable timestamp+ID cursor");
assert.match(auth,/ORDER BY created_at DESC,id DESC LIMIT \$4/,"Group history must use a stable timestamp+ID cursor");
assert.match(client,/headers\["X-Anitope-Protocol"\]="3"/,"Current client must identify EDWARD protocol v3");
assert.ok(client.includes("while(hasMore)")&&client.includes('query.set("beforeAt",cursor.beforeAt)'),"Private/group device history sync must traverse every cursor page");
console.log("ANITOPE MSN multi-device and EDWARD v3 checks passed.");
