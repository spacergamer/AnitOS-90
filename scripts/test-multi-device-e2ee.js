"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const auth=fs.readFileSync("auth.js","utf8");
const migration=fs.readFileSync("migrations/20261204_anitope_msn_multi_device.sql","utf8");
const protocol=fs.readFileSync("docs/ANITOPE-MSN-MULTI-DEVICE-E2EE.md","utf8");

for(const route of [
  'app.get("/api/chat/devices"',
  'app.post("/api/chat/devices/pairings"',
  'app.get("/api/chat/devices/pairings/:id"',
  'app.post("/api/chat/devices/pairings/:id/approve"',
  'app.post("/api/chat/devices/:deviceId/revoke"'
]) assert.ok(auth.includes(route), "Missing device endpoint: "+route);

for(const invariant of [
  "ANITOPE_MSN_DEVICE_PAIR_V1",
  "ANITOPE_MSN_DEVICE_REVOKE_V1",
  "crypto.verify",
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
assert.ok(protocol.includes("não armazena texto claro"), "Protocol must state server plaintext prohibition");
assert.ok(protocol.includes("não ativa ainda a sincronização multi-dispositivo"), "Protocol must not claim the feature is complete");

console.log("ANITOPE MSN multi-device schema and endpoint wiring checks passed.");
