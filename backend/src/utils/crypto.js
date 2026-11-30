import crypto from "node:crypto";

export function generateOpaqueToken(bytes = 48) {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function safeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function randomUuid() {
  return crypto.randomUUID();
}

export const RESET_CODE_LENGTH = 6;
export const EMAIL_VERIFICATION_CODE_LENGTH = 6;

export function generateResetCode() {
  return String(crypto.randomInt(0, 10 ** RESET_CODE_LENGTH)).padStart(
    RESET_CODE_LENGTH,
    "0",
  );
}

export function hashResetCode(userId, code) {
  return hashToken(`${userId}:${String(code).trim()}`);
}

export function generateEmailVerificationCode() {
  return String(crypto.randomInt(0, 10 ** EMAIL_VERIFICATION_CODE_LENGTH)).padStart(
    EMAIL_VERIFICATION_CODE_LENGTH,
    "0",
  );
}

export function hashEmailVerificationCode(userId, code, pepper) {
  if (!pepper) throw new TypeError("Verification code pepper is required.");
  return crypto
    .createHmac("sha256", pepper)
    .update(`email-verification:${userId}:${String(code).trim()}`)
    .digest("hex");
}
