"use strict";

const SCRIPT_HASHES = [
  "'sha256-QhSP5L4StUK+jdt8nfupp/y4tKDBBAEmT0udQCi4OO8='",
  "'sha256-3lky1qnT8yUDJkzZLjNK3UetA4vXHMf+0fWAterL6kM='",
  "'sha256-HNGvsMuV/E3u5gVUL6/nMsJDSjAFAZ1FYKP/tgj3n6o='",
  "'sha256-qIjYSVy3B5Qd+to3LIdsLwKspsiaOMLMSxn8sESA8d0='",
  "'sha256-H+S3GCpssCWSRWZcdd+5WeesEmUhU/fDvBtn+jB4WSU='",
  "'sha256-7qFxpqgzBCmZmTDYQe5V3YAVOGGmeEo1sdGT2PRyNnA='",
  "'sha256-n+fX9LSR21g/yMlhvEHNR/9kDSLw4tagriqTxXA3TLM='",
  "'sha256-v+D6tetA96TsYkwPISts/ZGGWjx01W05woYqY3d2c9E='",
  "'sha256-Z2/xbL4w3Pm2ebU7dIVWCbJoVkvf/MVfhOZLHxRZ898='",
  "'sha256-B2LQoMF8TonkelsZEptMKMIvPFmhDiZ7c3cYU1g5+Ww='",
  "'sha256-isGMGmj2s4nLwIDNFfJ6iL4kRqgTP3uaCocF6uAlkgs='",
  "'sha256-/l+/0vyBr0KkQqtm8JXUufbzSlg+kAiYr178qx/3n6Q='",
  "'sha256-3qwDr8sCzfY7jP6lP5z//cwKdmRE4xnDRxxqWUYNlzU='",
  "'sha256-hBGHeIQztWAfiQwLsU1SP8C9LeoFSp2ylTwSlZscNSI='",
  "'sha256-U85bgZs3proQNJSofDrghF42KFr+42t4zr2yhVP0Jss='",
  "'sha256-2Uxky4g8y1XGFF7opw7+RRSFOVkoAIRXS2omnAgc1Ic='",
  "'sha256-pbI2n3CgZznQMuY0FKEgvx0vD0rKlq80fwWyCKPMvKo='",
  "'sha256-FFQWC9nA1F6M47Z8nFVPdRjmfUPfH3+F/+M9O0IXr0E='",
  "'sha256-4sSy0PGPFpOVMZw3jCihkdr9RCKHfoZ+40fe60+jSgw='",
  "'sha256-uJB1CfFdU+M0FQsla2tGCCxkJsx+RTQcTKAj2De03vc='",
  "'sha256-TrVCuy6bTIrPxcmXD8reIi3mPteeKMjZr/rO/5S1vtA='",
  "'sha256-Ypy2ka0TP/XwwDSEUvjBsjBiCnbXBEaaIh+t+tp6QXs='",
  "'sha256-ZV8ClY1hHV0D4ae5kqiKQQ1/NXK+ecE8EXUuFXMeZ3Y='",
  "'sha256-d/MN0vBVDmy2ncadzlNmqCv/qJw5sA5tVvhmn6KNgIs='",
  "'sha256-M9r4dGd9FO4iJx0yxThDQYvYTCFW3YeZlqHYOFKfqJc='",
  "'sha256-0SIQiMMYXLEp/SEqiWAPAPwG32wM2FpnBd8xskeV2no='",
  "'sha256-ALWXj34o4T/nyO2ThDB+v5I3bo0romLT3cHk/ByqaAM='",
  "'sha256-CmozL4XTr6na95HUEXH6FpcpRgNwhyfSa/WU3Up0yUI='",
  "'sha256-z0BtbtRs6eWjNLLs3Gx5LjKYkX+vbXtGpmRLro8o5wk='",
  "'sha256-EkyCvpwKfhEzCedjefXUaDnkStGGdsHxwx/EEdCzl/8='",
  "'sha256-o5yvpzO9lXmAWMnQVzLhGxFbw4kXbrqnUX9EKohc5dY='",
  "'sha256-utwQqKUZbimKFlJFzw4J0sm2qW+Zzx0dUQOZzZUXK/c='",
  "'sha256-6L+H06o/1jh8eHXSKhrJ38MM73cpOaEaLmij3NgraNY='",
  "'sha256-JSbEk2rXAQFg5IhC0YL/ZhN3dFyvWfMWcsQhlmSOtAw='",
  "'sha256-zyAxMNk7SDZKuAr4ud8Jl46Q0qw5cfEEm5l5o3n+1w0='",
  "'sha256-lZmrbT+F5rBWwoiK3M0yu9pMhucheNANMoqXwqxTQU4='",
  "'sha256-fb/sEhZgv9/qZAjBImMrfVmPhSBzeR3J0COY4lxR/CQ='",
  "'sha256-yxgD78dwYVal3sGxtYrVeujneUlVYRFg8thl+ZDtoHU='",
  "'sha256-iUFuX+5RcLXb8XScbYylr3sH+/IBtvNFMUqw3YHiltA='",
  "'sha256-Kh6mhXGPTPIYQbQW7jHtlK11cAheNHXhGO31rW6aWec='",
  "'sha256-uNm4wq7S8q+6bsE6m4u/3B+5yZ6X6uKDyEKXEJulPl0='",
  "'sha256-HiT3RZYdT2LgUe3MxrtVwwJNCCvKHAyihoUL5qzJvMI='",
  "'sha256-Xk45LMvMyJ360G5phq/XJ1qvkbi1ie7Z/VVacoa+gJc='",
  "'sha256-O/MZdeBaqhkucP4vjKAb59EVoi6gwQuMMxFlUvjsG9A='",
  "'sha256-J7ds5e91IUyLCYpL+5wOOB7T26jzMH8sNQHoRQpoGRE='",
  "'sha256-GOzZizdPlxZEYrs5WhcpJGUs5QgZl/vPl/9MC5qJ0y8='",
  "'sha256-3iZViN9yyy72XAgNxCOW4DYyoERtl44LOWe9dVNDu5k='",
  "'sha256-toFxu9RXHUvzlfnO1KjI+PWlDv861XeTSDqAKOZNTAU='",
  "'sha256-+c+Ag+6oJbnwBWjXp3YCLccvdBtxTvjA2HBt563VC6c='",
  "'sha256-yWXVk7wy7qEBrYjnPmCSYfcVvPjeKPqsMdcWJH4iW6M='",
  "'sha256-MZH2vZa9YT4FP1ANMXmFUZxof3uBy4Zr2knnbeNrOsk='",
  "'sha256-bhdEWQMNV4IRfi3Quti2gwpPvoLYC74aaZ1MPbJ4wAw='",
  "'sha256-G7OlzgsddrEX6Y05ePTBxMFLUf8Yr6P96D8lzfRDncg='"
];

function isBoardDocument(pathname) {
  return pathname === "/board.html" || pathname === "/anitopeboard/" || pathname === "/anitopeboard";
}

function isTabletopDocument(pathname) {
  return pathname === "/tabletop.html";
}

function buildContentSecurityPolicy(req = {}) {
  const directives = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    `frame-ancestors ${isTabletopDocument(req.path) ? "'self'" : "'none'"}`,
    "form-action 'self'",
    `script-src 'self' ${SCRIPT_HASHES.join(" ")}`,
    `script-src-attr ${isBoardDocument(req.path) ? "'unsafe-inline'" : "'none'"}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com https://use.typekit.net data:",
    "img-src 'self' data: blob: https:",
    "media-src 'self' data: blob: https:",
    "connect-src 'self' ws: wss:",
    "frame-src 'self' https://www.youtube-nocookie.com",
    "manifest-src 'self'"
  ];
  return directives.join("; ");
}

function applyHttpSecurity(app) {
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    res.setHeader("Content-Security-Policy", buildContentSecurityPolicy(req));
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", isTabletopDocument(req.path) ? "SAMEORIGIN" : "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    if (req.secure || process.env.NODE_ENV === "production" || process.env.RENDER === "true") {
      res.setHeader("Strict-Transport-Security", "max-age=31536000");
    }
    next();
  });
}

function auditRejectedRequest(req, reason) {
  const audit = req.app?.locals?.securityAudit;
  if (typeof audit === "function") void audit(req, "security.csrf", "blocked", {reason});
}

function protectApiRequest(req, res, next) {
  const method = String(req.method || "GET").toUpperCase();
  if (["GET", "HEAD", "OPTIONS"].includes(method)) return next();

  const fetchSite = String(req.get("sec-fetch-site") || "").toLowerCase();
  if (fetchSite === "cross-site") {
    auditRejectedRequest(req, "fetch_site_cross_site");
    return res.status(403).json({error: "Requisição de outra origem bloqueada."});
  }

  const origin = req.get("origin");
  const referer = req.get("referer");
  const source = origin || referer;
  if (source) {
    try {
      const sourceUrl = new URL(source);
      const requestHost = String(req.get("host") || "").toLowerCase();
      const requestOrigin = `${req.protocol}://${requestHost}`.toLowerCase();
      if (!["http:", "https:"].includes(sourceUrl.protocol) || sourceUrl.origin.toLowerCase() !== requestOrigin) {
        auditRejectedRequest(req, "origin_mismatch");
        return res.status(403).json({error: "A origem da requisição não é permitida."});
      }
    } catch {
      auditRejectedRequest(req, "invalid_origin");
      return res.status(403).json({error: "A origem da requisição é inválida."});
    }
  } else if (fetchSite && !["same-origin", "none"].includes(fetchSite)) {
    auditRejectedRequest(req, "unverifiable_fetch_site");
    return res.status(403).json({error: "A origem da requisição não pôde ser validada."});
  }

  next();
}

function allowSocketOrigin(req, callback) {
  const origin = req.headers.origin;
  if (!origin) return callback(null, true);
  try {
    const parsed = new URL(origin);
    const requestHost = String(req.headers.host || "").toLowerCase();
    const forwardedProto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
    const requestProtocol = forwardedProto ? forwardedProto + ":" : (req.connection && req.connection.encrypted ? "https:" : "http:");
    const allowed = ["http:", "https:"].includes(parsed.protocol) && parsed.protocol === requestProtocol && parsed.host.toLowerCase() === requestHost;
    return callback(null, allowed);
  } catch {
    return callback(null, false);
  }
}

module.exports = {
  SCRIPT_HASHES,
  isBoardDocument,
  isTabletopDocument,
  buildContentSecurityPolicy,
  applyHttpSecurity,
  protectApiRequest,
  allowSocketOrigin
};
