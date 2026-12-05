"use strict";
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const {
  stableJson, isP256PublicJwk, isDeviceEnvelope, isRecoveryWrap,
  verifyVaultSignature, vaultMutationDocument
} = require("../lib/anitope-account-vault");

const migration = fs.readFileSync("migrations/20261205_anitope_account_vault.sql", "utf8");
for (const table of [
  "anitos_chat_account_vaults",
  "anitos_chat_account_vault_key_versions",
  "anitos_chat_account_vault_device_envelopes",
  "anitos_chat_message_archive_envelopes",
  "anitos_chat_group_message_archive_envelopes"
]) assert.ok(migration.includes("CREATE TABLE IF NOT EXISTS " + table), "Missing Account Vault table: " + table);
assert.ok(migration.includes("REFERENCES anitos_chat_devices(user_id, device_id)"), "Device envelopes must reference registered devices");
assert.ok(migration.includes("REFERENCES anitos_chat_messages(id)"), "Private archive envelopes must reference original messages");
assert.ok(migration.includes("REFERENCES anitos_chat_group_messages(id)"), "Group archive envelopes must reference original messages");

const sender = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
const target = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
const publicJwk = sender.publicKey.export({ format: "jwk" });
assert.equal(isP256PublicJwk(publicJwk), true);
assert.equal(isP256PublicJwk(sender.privateKey.export({ format: "jwk" })), false);

const ephemeral = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
const ephemeralJwk = ephemeral.publicKey.export({ format: "jwk" });
const iv = crypto.randomBytes(12).toString("base64url");
const deviceEnvelope = { version: 1, ephemeralPublicKey: ephemeralJwk, iv, ciphertext: crypto.randomBytes(48).toString("base64url") };
assert.equal(isDeviceEnvelope(deviceEnvelope), true);
assert.equal(isDeviceEnvelope({ ...deviceEnvelope, extra: true }), false);

const recoveryWrap = { version: 1, kdf: "PBKDF2-SHA256", iterations: 600000,
  salt: crypto.randomBytes(16).toString("base64url"), iv, ciphertext: crypto.randomBytes(48).toString("base64url") };
assert.equal(isRecoveryWrap(recoveryWrap), true);
assert.equal(isRecoveryWrap({ ...recoveryWrap, iterations: 1000 }), false);

const document = vaultMutationDocument({
  action: "ANITOPE_ACCOUNT_VAULT_BOOTSTRAP_V1", userId: "account-a", deviceId: "device-a",
  keyVersion: 1, recoveryWrap, deviceEnvelopes: [{ deviceId: "device-z" }, { deviceId: "device-b" }]
});
assert.deepEqual(document.deviceEnvelopes.map(item => item.deviceId), ["device-b", "device-z"]);
const signature = crypto.sign("sha256", Buffer.from(stableJson(document)), {
  key: sender.privateKey, dsaEncoding: "ieee-p1363"
}).toString("base64url");
assert.equal(verifyVaultSignature(publicJwk, document, signature), true);
assert.equal(verifyVaultSignature(publicJwk, { ...document, keyVersion: 2 }, signature), false);
assert.equal(verifyVaultSignature(publicJwk, document, signature.slice(1)), false);

console.log("EDWARD Account Vault foundation schema and signature checks passed.");
