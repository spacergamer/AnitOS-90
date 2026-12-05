"use strict";

const crypto = require("node:crypto");

// Hard ceiling keeps full-account recovery inside bounded HTTP request sizes.
const MAX_RECOVERY_EPOCHS = 512;

function stableJson(value) {
  if (Array.isArray(value)) return "[" + value.map(stableJson).join(",") + "]";
  if (value && typeof value === "object") {
    return "{" + Object.keys(value).sort().map(key => JSON.stringify(key) + ":" + stableJson(value[key])).join(",") + "}";
  }
  const encoded = JSON.stringify(value);
  if (encoded === undefined) throw new TypeError("Unsupported value in signed vault document.");
  return encoded;
}

function isBase64Url(value, min = 16, max = 700000) {
  return typeof value === "string" && value.length >= min && value.length <= max && /^[A-Za-z0-9_-]+$/.test(value);
}

function isP256PublicJwk(value) {
  return !!value && typeof value === "object" && !Array.isArray(value)
    && value.kty === "EC" && value.crv === "P-256"
    && typeof value.x === "string" && /^[A-Za-z0-9_-]{43}$/.test(value.x)
    && typeof value.y === "string" && /^[A-Za-z0-9_-]{43}$/.test(value.y)
    && value.d === undefined;
}

function isDeviceEnvelope(value) {
  return !!value && typeof value === "object" && !Array.isArray(value)
    && Object.keys(value).every(key => ["version", "ephemeralPublicKey", "iv", "ciphertext"].includes(key))
    && Object.keys(value).length === 4 && value.version === 1
    && isP256PublicJwk(value.ephemeralPublicKey)
    && typeof value.iv === "string" && /^[A-Za-z0-9_-]{16}$/.test(value.iv)
    && isBase64Url(value.ciphertext, 32, 4096);
}

function isRecoveryWrap(value) {
  return !!value && typeof value === "object" && !Array.isArray(value)
    && Object.keys(value).every(key => ["version", "kdf", "iterations", "salt", "iv", "ciphertext"].includes(key))
    && Object.keys(value).length === 6 && value.version === 1
    && ["PBKDF2-SHA256", "ACCOUNT-PASSWORD-PBKDF2-SHA256"].includes(value.kdf)
    && value.iterations === 600000
    && typeof value.salt === "string" && /^[A-Za-z0-9_-]{22}$/.test(value.salt)
    && typeof value.iv === "string" && /^[A-Za-z0-9_-]{16}$/.test(value.iv)
    && isBase64Url(value.ciphertext, 32, 4096);
}

function verifyVaultSignature(publicJwk, document, signature) {
  if (!isP256PublicJwk(publicJwk) || !isBase64Url(signature, 80, 100)) return false;
  try {
    const key = crypto.createPublicKey({ key: publicJwk, format: "jwk" });
    const bytes = Buffer.from(signature, "base64url");
    if (bytes.length !== 64) return false;
    return crypto.verify("sha256", Buffer.from(stableJson(document)), { key, dsaEncoding: "ieee-p1363" }, bytes);
  } catch {
    return false;
  }
}

function vaultMutationDocument({ action, userId, deviceId, keyVersion, recoveryWrap, deviceEnvelopes, revokedDeviceId = null, recoveryProof = null, previousRecoveryProof = null }) {
  if (!["ANITOPE_ACCOUNT_VAULT_BOOTSTRAP_V1", "ANITOPE_ACCOUNT_VAULT_ROTATE_V1", "ANITOPE_ACCOUNT_VAULT_DEVICE_ENVELOPE_V1"].includes(action)) {
    throw new TypeError("Unsupported EDWARD Account Vault action.");
  }
  return { action, userId, deviceId, keyVersion, recoveryWrap: recoveryWrap || null,
    deviceEnvelopes: (deviceEnvelopes || []).slice().sort((a, b) => a.deviceId.localeCompare(b.deviceId)),
    revokedDeviceId, recoveryProof, previousRecoveryProof };
}

module.exports = {
  MAX_RECOVERY_EPOCHS,
  stableJson,
  isBase64Url,
  isP256PublicJwk,
  isDeviceEnvelope,
  isRecoveryWrap,
  verifyVaultSignature,
  vaultMutationDocument
};
