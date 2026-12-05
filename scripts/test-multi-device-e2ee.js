"use strict";
const assert=require("node:assert/strict");
const crypto=require("node:crypto");
const fs=require("node:fs");
const {stableJson,verifyDeviceSignature}=require("../lib/anitope-device-crypto");
const auth=fs.readFileSync("auth.js","utf8");
const migration=fs.readFileSync("migrations/20261204_anitope_msn_multi_device.sql","utf8");
const importChoiceMigration=fs.readFileSync("migrations/20261205_anitope_msn_history_import_choice.sql","utf8");
const protocol=fs.readFileSync("docs/ANITOPE-MSN-MULTI-DEVICE-E2EE.md","utf8");
const client=fs.readFileSync("public/chat.js","utf8");

for(const route of [
  'app.get("/api/chat/devices"',
  'pendingPairings:pairings.rows',
  'SELECT id,label,fingerprint,nonce,expires_at,public_jwk,signing_jwk',
  'app.post("/api/chat/devices/pairings"',
  'app.get("/api/chat/devices/pairings/:id"',
  'app.post("/api/chat/devices/pairings/:id/approve"',
  'app.post("/api/chat/devices/revoke-others"',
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
  "async function decryptGroupMessage(row,groupId=activeGroup?.id,members=activeGroupMembers)",
  "async function refreshGroupMessages()",
  "groupHistoryEnvelopes",
  "ANITOPE MSN GROUP HISTORY KEY V1",
  "ANITOPE_MSN_GROUP_HISTORY_ENVELOPE_V1",
  "async function manageChatDevices",
  "Re-sincronizar histórico?",
  "async function decryptMessage(row,contact=active)",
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
  "expires_at",
  "ANITOPE_MSN_DEVICE_REVOKE_OTHERS_V1",
  "last_ip",
  "DELETE FROM anitos_chat_account_vault_device_envelopes",
  "DELETE FROM anitos_chat_message_device_envelopes",
  "DELETE FROM anitos_chat_group_message_device_envelopes"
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

assert.match(client,/async function refreshMessages\(\)\{\s*const contact=active;if\(!contact\|\|!identity\?\.deviceId\)return;/,"Private history polling must stop when the E2EE identity is unavailable");
assert.match(client,/async function refreshGroupMessages\(\)\{\s*const group=activeGroup;if\(!group\|\|!identity\?\.deviceId\)return;/,"Group history polling must stop when the E2EE identity is unavailable");
assert.match(client,/if\(saved\.accountId===me\.id\|\|saved\.accountId==null\)return beginDevicePairing\(saved\);/,"Legacy local identities without accountId must require explicit pairing instead of being rejected");

assert.match(auth,/app\.use\("\/api\/chat",\(req,res,next\)=>\{[\s\S]*?protocol!=="3"[\s\S]*?status\(426\)/,"Protected ANITOPE MSN routes must reject outdated clients server-side");
assert.match(auth,/path==="\/api\/chat\/global"\|\|path\.startsWith\("\/api\/chat\/global\/"\)/,"Global Room must remain outside EDWARD protocol enforcement");
assert.match(auth,/beforeAt=typeof req\.query\.beforeAt==="string"\?req\.query\.beforeAt:null/,"Private and group history must validate cursor timestamps");
assert.match(auth,/ORDER BY m.created_at DESC,m.id DESC LIMIT \$5/,"Private history must use a stable timestamp+ID cursor");
assert.match(auth,/ORDER BY m.created_at DESC,m.id DESC LIMIT \$4/,"Group history must use a stable timestamp+ID cursor");
assert.match(client,/headers\["X-Anitope-Protocol"\]="3"/,"Current client must identify EDWARD protocol v3");
assert.ok(client.includes("while(hasMore)")&&client.includes('query.set("beforeAt",cursor.beforeAt)'),"Private/group device history sync must traverse every cursor page");

assert.ok(auth.includes('app.get("/api/chat/keys/devices/:username"'),"Direct conversations must expose every active participant device");
assert.ok(auth.includes('app.get("/api/chat/groups/:id/devices"'),"Groups must expose every active participant device");
assert.match(auth,/p\.version!==3[\s\S]*?Envelope EDWARD v3 inválido/,"Private message sends must require EDWARD v3");
assert.match(auth,/p\.version!==3[\s\S]*?Envelope EDWARD v3 de grupo inválido/,"Group message sends must require EDWARD v3");
assert.ok(auth.includes("actual.join")&&auth.includes("expected.join"),"Server must compare the complete device recipient set");
assert.ok(auth.includes("verifyDeviceSignature(sender.signing_jwk,signedDocument,p.senderSignature)"),"Server must verify the sender-device signature");
assert.ok(auth.includes("sender_signing_jwk"),"History responses must include the registered sender-device signing key");
assert.ok(client.includes("async function deriveDeviceMessageWrapKey"),"Client must derive device-specific envelope keys");
assert.ok(client.includes("version:3,senderDeviceId:identity.deviceId"),"Direct and group messages must use EDWARD v3");
assert.ok(client.includes('api("/api/chat/keys/devices/"+encodeURIComponent(contact.username))'),"Direct sends must fetch the current device registry");
assert.ok(client.includes('api("/api/chat/groups/"+encodeURIComponent(activeGroup.id)+"/devices")'),"Group sends must fetch the current device registry");
assert.ok(client.includes("item.userId===me.id&&item.deviceId===identity.deviceId"),"A device must decrypt only its own recipient envelope");

function assertPerDeviceEnvelopeIsolation(){
 const sender=crypto.generateKeyPairSync("ec",{namedCurve:"prime256v1"});
 const first=crypto.generateKeyPairSync("ec",{namedCurve:"prime256v1"});
 const second=crypto.generateKeyPairSync("ec",{namedCurve:"prime256v1"});
 const context=Buffer.from("alice:bob"),contentKey=crypto.randomBytes(32);
 function wrap(target,userId,deviceId){
  const shared=crypto.diffieHellman({privateKey:sender.privateKey,publicKey:target.publicKey});
  const info=Buffer.from("ANITOPE MSN EDWARD DEVICE MESSAGE V3|"+userId+"|"+deviceId);
  const key=Buffer.from(crypto.hkdfSync("sha256",shared,context,info,32));
  const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv("aes-256-gcm",key,iv);
  const ciphertext=Buffer.concat([cipher.update(contentKey),cipher.final()]);
  return {iv,ciphertext,tag:cipher.getAuthTag()};
 }
 function unwrap(target,deviceId,envelope){
  const shared=crypto.diffieHellman({privateKey:target.privateKey,publicKey:sender.publicKey});
  const info=Buffer.from("ANITOPE MSN EDWARD DEVICE MESSAGE V3|bob|"+deviceId);
  const key=Buffer.from(crypto.hkdfSync("sha256",shared,context,info,32));
  const decipher=crypto.createDecipheriv("aes-256-gcm",key,envelope.iv);decipher.setAuthTag(envelope.tag);
  return Buffer.concat([decipher.update(envelope.ciphertext),decipher.final()]);
 }
 const firstEnvelope=wrap(first,"bob","device-one"),secondEnvelope=wrap(second,"bob","device-two");
 assert.deepEqual(unwrap(first,"device-one",firstEnvelope),contentKey,"Device one must open its own envelope");
 assert.deepEqual(unwrap(second,"device-two",secondEnvelope),contentKey,"Device two must open its own envelope");
 assert.throws(()=>unwrap(first,"device-one",secondEnvelope));
}
assertPerDeviceEnvelopeIsolation();
console.log("ANITOPE MSN multi-device and EDWARD v3 device-envelope checks passed.");

assert.ok(importChoiceMigration.includes("ADD COLUMN IF NOT EXISTS import_history boolean NOT NULL DEFAULT false"),"Device pairing must persist the explicit history-import choice");
assert.ok(auth.includes("import_history"),"Server pairing responses and approvals must carry the history-import choice");
assert.ok(auth.includes("req.body.importHistory"),"The server must require the new device to submit its import preference");
assert.ok(client.includes('msnDialog("Importar conversas da conta?"'),"A new device must ask whether to import account conversations");
assert.ok(client.includes('confirmLabel:"Sim",cancelLabel:"Não"'),"The import prompt must offer explicit Yes and No choices");
assert.ok(client.includes("if(pairing.import_history===true)historyTargets.push"),"The original device must sync history only when the new device opted in");
assert.ok(client.includes("saved.importHistory=proof.importHistory===true"),"The paired device must verify and retain the approved import choice");

assert.match(auth,/const validPayload=p=>[\s\S]*?p\.version===3[\s\S]*?p\.recipients\.every\(validRecipient\)/,"Group invitations must reject legacy single-device message envelopes");
assert.ok(auth.includes('app.post("/api/chat/groups/:id/invitations"')&&auth.includes("verifyDeviceSignature(sender.signing_jwk,signedDocument,entry.payload.senderSignature)"),"Group invitations must verify the registered sender-device signature");
assert.ok(auth.includes("Os destinatários EDWARD do convite não correspondem aos dispositivos ativos."),"Group invitations must validate the complete active-device recipient set");

const deviceIpMigration=fs.readFileSync("migrations/20261205_anitope_msn_device_last_ip.sql","utf8");
assert.ok(deviceIpMigration.includes("ADD COLUMN IF NOT EXISTS last_ip text"),"Device registry must store the last observed IP address");
assert.ok(auth.includes("last_seen_at,last_ip"),"Device listing must return last activity and IP metadata");
assert.ok(auth.includes("req.ip||req.socket?.remoteAddress"),"Device IP must be captured from the server request, not client input");
assert.match(client,/function deviceBrowserName\([\s\S]*?async function revokeAccountVaultDevice\([\s\S]*?last_ip\|\|"Não registrado"/,"Revocation preview must show browser name and IP");
assert.match(client,/description:listing\+"\\n\\nTem certeza\?"[\s\S]*?confirmLabel:"Sim",cancelLabel:"Não"/,"Revocation must require only a yes/no confirmation");
assert.ok(client.includes('api("/api/chat/devices/revoke-others"'),"Confirmation must submit the signed bulk-revocation request");
assert.ok(client.includes("ANITOPE_MSN_DEVICE_REVOKE_OTHERS_V1"),"Bulk revocation must be signed by the current device");
