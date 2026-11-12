"use strict";

const crypto = require("node:crypto");

function createSecurityAuditor(db) {
  const secret = process.env.ANITOS_AUDIT_SECRET || process.env.ANITOS_RATE_LIMIT_SECRET || process.env.DATABASE_URL || "anitos-audit-fallback";
  let writeCount = 0;

  function fingerprint(value) {
    if (value === undefined || value === null || value === "") return null;
    return crypto.createHmac("sha256", secret).update(String(value)).digest("hex");
  }

  return async function recordSecurityEvent(req, eventType, outcome, metadata = {}) {
    if (!db) return false;
    const safeType = String(eventType || "security.unknown").slice(0, 64);
    const safeOutcome = ["success", "failure", "blocked", "error"].includes(outcome) ? outcome : "error";
    const rawRoute = String(req?.path || req?.url || req?.originalUrl || "/").split("?")[0];
    const route = rawRoute.slice(0, 160);
    const identity = metadata.identity || metadata.userId || null;
    const safeMetadata = {};
    for (const key of ["reason", "statusCode", "method"]) {
      if (metadata[key] !== undefined && metadata[key] !== null) safeMetadata[key] = String(metadata[key]).slice(0, 80);
    }
    const ip = req?.ip || req?.socket?.remoteAddress || req?.connection?.remoteAddress || null;

    try {
      await db.query(
        "INSERT INTO anitos_security_events(event_type,outcome,ip_hash,identity_hash,route,metadata) VALUES($1,$2,$3,$4,$5,$6::jsonb)",
        [safeType, safeOutcome, fingerprint(ip), fingerprint(identity), route, JSON.stringify(safeMetadata)]
      );
      if (++writeCount % 500 === 0) {
        await db.query("DELETE FROM anitos_security_events WHERE created_at < now()-interval '90 days'");
      }
      return true;
    } catch {
      // Audit failure must not interrupt login, recovery, or normal application traffic.
      console.warn("[security-audit] Registro indisponível para evento:", safeType);
      return false;
    }
  };
}

module.exports = {createSecurityAuditor};
