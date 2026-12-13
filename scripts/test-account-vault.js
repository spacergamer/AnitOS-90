"use strict";
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const {
  stableJson, isP256PublicJwk, isDeviceEnvelope, isRecoveryWrap,
  verifyVaultSignature, vaultMutationDocument, MAX_RECOVERY_EPOCHS
} = require("../lib/anitope-account-vault");

assert.equal(MAX_RECOVERY_EPOCHS, 512, "Recovery must support a bounded, documented epoch ceiling");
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
assert.equal(isRecoveryWrap({ ...recoveryWrap, kdf: "ACCOUNT-PASSWORD-PBKDF2-SHA256" }), true, "Account Vault must accept password-bound recovery wraps");
assert.equal(isRecoveryWrap({ ...recoveryWrap, kdf: "UNSUPPORTED-KDF" }), false, "Unknown recovery KDFs must be rejected");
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


const auth = fs.readFileSync("auth.js", "utf8");
const client = fs.readFileSync("public/chat.js", "utf8");
for (const route of [
  'app.get("/api/chat/account-vault"',
  'app.get("/api/chat/account-vault/recovery"',
  'app.post("/api/chat/account-vault/recover-device"',
  'app.post("/api/chat/account-vault/bootstrap"',
  'app.post("/api/chat/account-vault/password-wraps"',
  'app.post("/api/chat/account-vault/device-envelope"',
  'app.post("/api/chat/account-vault/rotate"',
  'app.post("/api/chat/account-vault/archive/private"',
  'app.get("/api/chat/account-vault/archive/private/:username/:deviceId"',
  'app.post("/api/chat/account-vault/archive/groups/:groupId"',
  'app.get("/api/chat/account-vault/archive/groups/:groupId/:deviceId"',
  'app.post("/api/chat/devices/:deviceId/history-import"'
]) assert.ok(auth.includes(route), "Missing Account Vault endpoint: " + route);
assert.ok(auth.includes("ANITOPE_ACCOUNT_VAULT_ARCHIVE_READ_PRIVATE_V1")&&auth.includes("ANITOPE_ACCOUNT_VAULT_ARCHIVE_READ_GROUP_V1"), "Archive reads must be signed by the requesting device");
assert.ok(client.includes("ANITOPE_ACCOUNT_VAULT_ARCHIVE_READ_PRIVATE_V1")&&client.includes("ANITOPE_ACCOUNT_VAULT_ARCHIVE_READ_GROUP_V1"), "Clients must sign archive reads with their device key");
assert.ok(auth.includes("history_import_enabled"), "Archive history access must honor per-device import consent");
assert.ok(auth.includes("Este dispositivo recusou a importação do histórico"), "History rewrapping must enforce explicit opt-in");
assert.ok(auth.includes("MAX_RECOVERY_EPOCHS") && auth.includes("atingiu o limite seguro de épocas recuperáveis"), "Rotation must stop before recovery becomes impossible");
assert.ok(auth.includes("beforeVersion") && auth.includes("nextCursor") && auth.includes("LIMIT $8"), "Archive reads must use stable keyset pagination");
assert.ok(client.includes("async function fetchAccountArchivePages") && client.includes("beforeVersion"), "Clients must consume every archive page");
assert.ok(auth.includes("recovery_verifier"), "Recovery enrollment must validate possession of the archive key");
assert.ok(auth.includes("verifyVaultSignature"), "Vault mutations must verify device signatures");
assert.ok(auth.includes("A prova da chave atual do Vault é inválida"), "Recovery migration must prove possession of the current archive key");
assert.ok(auth.includes('app.post("/api/auth/verify-password"'), "Account-bound recovery must verify the current account password");
assert.ok(auth.includes('app.post("/api/chat/account-vault/password-wraps"'), "Legacy recovery wraps must be migratable to account-password protection");
assert.ok(auth.includes("Os envelopes não correspondem exatamente aos dispositivos que permanecerão ativos"), "Rotation must cover every remaining active device");
assert.ok(auth.includes("A revogação exige rotação da chave de arquivo"), "Legacy revocation must be blocked after vault bootstrap");
for (const flow of [
  "async function createVaultRecoveryWrap",
  "async function openVaultRecoveryWrap",
  "async function createVaultDeviceEnvelope",
  "async function openVaultDeviceEnvelope",
  "async function ensureAccountVault",
  "async function recoverAccountVaultDevice",
  "async function accountVaultRecoveryProof",
  "async function revokeAccountVaultDevice",
  "async function saveVaultDeviceEnvelope",
  "archiveKey,archiveKeyVersion",
  "async function createAccountArchiveEnvelope",
  "async function openAccountArchiveEnvelope",
  "async function archivePrivateContentKey",
  "async function archiveGroupContentKey",
  "async function archiveAllAccountHistory",
  "async function retryPendingArchive",
  "/api/chat/account-vault/archive/private",
  "/api/chat/account-vault/archive/groups/",
  "await ensureAccountVault(identity)"
]) assert.ok(client.includes(flow), "Missing client Account Vault flow: " + flow);
assert.ok(client.includes("iterations:600000"), "Recovery key derivation must use the documented PBKDF2 work factor");
assert.ok(client.includes("ACCOUNT-PASSWORD-PBKDF2-SHA256"), "New Account Vault wraps must be tied to the account password");
assert.ok(client.includes("/api/auth/verify-password"), "The account password must be verified before it protects a new vault");
assert.ok(!client.includes("Código de recuperação EDWARD"), "New vault enrollment must not generate or display a separate recovery code");
assert.ok(client.includes("ANITOPE ACCOUNT VAULT KEY V1"), "Device envelopes must bind account and key epoch as authenticated data");
assert.ok(client.includes("ANITOPE ACCOUNT VAULT MESSAGE KEY V1"), "Archive envelopes must bind account, message, scope and epoch");

console.log("EDWARD Account Vault schema, endpoint, recovery, transfer and archive checks passed.");

assert.ok(auth.includes('app.post("/api/auth/change-password"'), "Password changes must have an authenticated server endpoint");
assert.ok(auth.includes("ANITOPE_ACCOUNT_VAULT_PASSWORD_CHANGE_V1"), "Password changes must cryptographically bind all replacement recovery wraps");
