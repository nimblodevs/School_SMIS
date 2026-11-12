import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { env } from "./env.js";

const configDirectory = dirname(fileURLToPath(import.meta.url));

export default {
  environment: env.MPESA_ENVIRONMENT,
  certificatePath:
    env.MPESA_CERTIFICATE_PATH ??
    resolve(configDirectory, "../certs", `${env.MPESA_ENVIRONMENT}.cer`),
  initiatorName: env.MPESA_INITIATOR_NAME,
  initiatorPassword: env.MPESA_INITIATOR_PASSWORD,
};
