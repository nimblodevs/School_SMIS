import { describe, expect, it, vi } from "vitest";
import { createMpesaIpWhitelist } from "../src/middlewares/mpesaIpWhitelist.js";

function createResponse() {
  const response = {
    status: vi.fn(),
    json: vi.fn(),
  };
  response.status.mockReturnValue(response);
  return response;
}

describe("M-Pesa callback IP whitelist", () => {
  it("uses the normalized Express client IP in production", () => {
    const next = vi.fn();
    const middleware = createMpesaIpWhitelist({
      nodeEnv: "production",
      allowedIps: ["196.201.214.200"],
    });

    middleware(
      { ip: "::ffff:196.201.214.200", socket: {}, log: { info: vi.fn() } },
      createResponse(),
      next,
    );

    expect(next).toHaveBeenCalledOnce();
  });

  it("rejects untrusted production client IPs", () => {
    const next = vi.fn();
    const response = createResponse();
    const middleware = createMpesaIpWhitelist({
      nodeEnv: "production",
      allowedIps: ["196.201.214.200"],
    });

    middleware(
      { ip: "203.0.113.10", socket: {}, log: { warn: vi.fn() } },
      response,
      next,
    );

    expect(response.status).toHaveBeenCalledWith(403);
    expect(response.json).toHaveBeenCalledWith({
      ResultCode: 1,
      ResultDesc: "Forbidden",
    });
    expect(next).not.toHaveBeenCalled();
  });
});
