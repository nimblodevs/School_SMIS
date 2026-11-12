import { readFileSync } from "node:fs";
import { constants, publicEncrypt } from "node:crypto";
import config from "../config/mpesaConfig.js";
import { ServiceUnavailableError } from "./errors/AppError.js";

export function generateSecurityCredential({
  certificatePath,
  initiatorPassword,
}) {
  if (!certificatePath || !initiatorPassword) {
    throw new ServiceUnavailableError(
      "M-Pesa transaction status queries are not configured. Set the initiator password and certificate path.",
    );
  }

  let certificate;
  try {
    certificate = readFileSync(certificatePath, "utf8");
  } catch (error) {
    throw new ServiceUnavailableError(
      "M-Pesa transaction status queries are unavailable because the certificate could not be loaded.",
      { cause: error },
    );
  }

  try {
    return publicEncrypt(
      {
        key: certificate,
        padding: constants.RSA_PKCS1_PADDING,
      },
      Buffer.from(initiatorPassword),
    ).toString("base64");
  } catch (error) {
    throw new ServiceUnavailableError(
      "Could not generate the M-Pesa security credential from the configured certificate.",
      { cause: error },
    );
  }
}

export function getSecurityCredential(configuration = config) {
  return generateSecurityCredential(configuration);
}
