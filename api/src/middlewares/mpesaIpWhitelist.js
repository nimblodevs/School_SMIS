import { isIP } from "node:net";
import { env } from "../config/env.js";

function normalizeIp(ip) {
  if (typeof ip !== "string") return "";
  const normalized = ip
    .trim()
    .toLowerCase()
    .replace(/^::ffff:/, "");
  return isIP(normalized) ? normalized : "";
}

export function createMpesaIpWhitelist({
  nodeEnv = env.NODE_ENV,
  allowedIps = env.MPESA_CALLBACK_ALLOWED_IPS,
} = {}) {
  const trustedIps = new Set(
    (Array.isArray(allowedIps) ? allowedIps : String(allowedIps).split(","))
      .map(normalizeIp)
      .filter(Boolean),
  );

  return (req, res, next) => {
    const clientIp = normalizeIp(req.ip || req.socket.remoteAddress);
    if (nodeEnv !== "production") {
      req.log?.info({ clientIp }, "Non-production M-Pesa callback accepted");
      return next();
    }

    if (!trustedIps.has(clientIp)) {
      req.log?.warn(
        { clientIp },
        "Blocked M-Pesa callback from an untrusted IP",
      );
      return res.status(403).json({
        ResultCode: 1,
        ResultDesc: "Forbidden",
      });
    }

    return next();
  };
}

export const mpesaIpWhitelist = createMpesaIpWhitelist();
