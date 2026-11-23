import { Algorithm, hash as rsHash, verify as rsVerify } from "@node-rs/argon2";

export const argon2id = Algorithm.Argon2id;

export function hash(value, options = {}) {
  return rsHash(value, {
    algorithm: options.type ?? Algorithm.Argon2id,
  });
}

export function verify(passwordHash, value) {
  return rsVerify(passwordHash, value);
}

export default {
  argon2id,
  hash,
  verify,
};
