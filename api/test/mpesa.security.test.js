import { generateKeyPairSync } from "node:crypto";
import { mkdtempSync, rmSync, rmdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { generateSecurityCredential } from "../src/shared/generateSecurityCredential.js";

describe("M-Pesa security credentials", () => {
  it("encrypts the initiator password with the configured public certificate", () => {
    const directory = mkdtempSync(join(tmpdir(), "smis-mpesa-test-"));
    const certificatePath = join(directory, "test-public-key.pem");
    const { publicKey } = generateKeyPairSync("rsa", {
      modulusLength: 2048,
      publicKeyEncoding: { type: "spki", format: "pem" },
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
    });
    writeFileSync(certificatePath, publicKey);

    try {
      const credential = generateSecurityCredential({
        certificatePath,
        initiatorPassword: "test-initiator-password",
      });
      expect(Buffer.from(credential, "base64")).toHaveLength(256);
      expect(credential).not.toContain("test-initiator-password");
    } finally {
      rmSync(certificatePath);
      rmdirSync(directory);
    }
  });

  it("fails explicitly when certificate configuration is missing", () => {
    expect(() =>
      generateSecurityCredential({
        certificatePath: "",
        initiatorPassword: "test-initiator-password",
      }),
    ).toThrow("not configured");
  });
});
