import { isIP } from "node:net";
import { ipKeyGenerator } from "express-rate-limit";

/**
 * Normalizes a rate-limit client IP key.
 * When Express trusts a reverse proxy (`trust proxy` !== false), respects both
 * standard RFC 7239 `Forwarded` (`for=...`) and `X-Forwarded-For` (via `req.ip`).
 */
export function clientIpKey(req) {
  let ip = req.ip || req.socket?.remoteAddress || "127.0.0.1";
  if (req.app?.get("trust proxy")) {
    const forwarded = req.headers?.forwarded;
    if (typeof forwarded === "string" && forwarded.trim()) {
      const match = forwarded.match(/(?:^|[;,\s])for=("?\[?[^\s",;]+\]?"?)/i);
      if (match?.[1]) {
        let candidate = match[1].replace(/^"|"$/g, "");
        if (candidate.startsWith("[")) {
          candidate = candidate.replace(/^\[([^\]]+)\](?::\d+)?$/, "$1");
        } else if (candidate.includes(".") && candidate.includes(":")) {
          candidate = candidate.replace(/:\d+$/, "");
        }
        if (isIP(candidate)) {
          ip = candidate;
        }
      }
    }
  }
  return ipKeyGenerator(isIP(ip) ? ip : "127.0.0.1");
}
