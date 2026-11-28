import "server-only";

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

function getEncryptionKey(): Buffer {
  const configured = process.env.TOKEN_ENCRYPTION_KEY;
  if (!configured) throw new Error("TOKEN_ENCRYPTION_KEY must be configured.");

  if (/^[a-fA-F0-9]{64}$/.test(configured)) return Buffer.from(configured, "hex");

  try {
    const base64 = Buffer.from(configured, "base64");
    if (base64.length === 32 && base64.toString("base64") === configured.replace(/=+$/, "").padEnd(base64.toString("base64").length, "=")) return base64;
  } catch {
    // Fall through to a deterministic 32-byte key for plain 32-character secrets.
  }

  if (Buffer.byteLength(configured, "utf8") === 32) return Buffer.from(configured, "utf8");
  return createHash("sha256").update(configured, "utf8").digest();
}

export function encrypt(text: string): string {
  if (typeof text !== "string") throw new TypeError("Encrypted text must be a string.");

  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, getEncryptionKey(), iv, { authTagLength: AUTH_TAG_LENGTH });
  const ciphertext = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return [iv.toString("base64"), authTag.toString("base64"), ciphertext.toString("base64")].join(".");
}

export function decrypt(payload: string): string {
  const parts = payload.split(".");
  if (parts.length !== 3) throw new Error("Invalid encrypted token payload.");

  const [ivPart, tagPart, ciphertextPart] = parts;
  const iv = Buffer.from(ivPart, "base64");
  const authTag = Buffer.from(tagPart, "base64");
  const ciphertext = Buffer.from(ciphertextPart, "base64");
  if (iv.length !== IV_LENGTH || authTag.length !== AUTH_TAG_LENGTH) throw new Error("Invalid encrypted token payload.");

  const decipher = createDecipheriv(ALGORITHM, getEncryptionKey(), iv, { authTagLength: AUTH_TAG_LENGTH });
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}
