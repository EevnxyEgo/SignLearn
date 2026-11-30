import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";
import { ERROR_CODES } from "../constants/errorCodes.js";
import { generateOpaqueToken, hashToken, randomUuid } from "../utils/crypto.js";
import { withTransaction } from "../config/database.js";
import * as refreshRepo from "../repositories/refreshTokenRepository.js";

export function signAccessToken(user) {
  return jwt.sign(
    { email: user.email, role: user.role, ver: Number(user.authVersion ?? 0) },
    env.jwt.accessSecret,
    {
      subject: String(user.id),
      expiresIn: env.jwt.accessTtlSeconds,
      issuer: env.jwt.issuer,
      audience: env.jwt.audience,
      algorithm: "HS256",
    },
  );
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.jwt.accessSecret, {
    issuer: env.jwt.issuer,
    audience: env.jwt.audience,
    algorithms: ["HS256"],
  });
}

function refreshExpiryDate() {
  return new Date(Date.now() + env.refreshToken.ttlDays * 24 * 60 * 60 * 1000);
}

export async function issueRefreshToken(userId, context = {}, client) {
  const token = generateOpaqueToken(env.refreshToken.bytes);
  const familyId = randomUuid();
  const expiresAt = refreshExpiryDate();

  await refreshRepo.insert(
    {
      userId,
      tokenHash: hashToken(token),
      familyId,
      expiresAt,
      rememberMe: Boolean(context.rememberMe),
      userAgent: context.userAgent,
      ipAddress: context.ipAddress,
    },
    client,
  );

  return { token, familyId, expiresAt, rememberMe: Boolean(context.rememberMe) };
}

export async function rotateRefreshToken(rawToken, context = {}) {
  const tokenHash = hashToken(rawToken);
  const existing = await refreshRepo.findByHash(tokenHash);

  if (!existing) {
    throw ApiError.unauthorized("Sesi tidak valid.", ERROR_CODES.TOKEN_INVALID);
  }

  if (existing.rotatedAt || existing.revokedAt) {
    await refreshRepo.revokeFamily(existing.familyId);
    console.warn(
      `[security] Refresh token dipakai ulang — family ${existing.familyId} dicabut (user ${existing.userId}).`,
    );
    throw ApiError.unauthorized(
      "Sesi tidak valid. Silakan masuk kembali.",
      ERROR_CODES.TOKEN_REUSED,
    );
  }

  if (existing.expiresAt <= new Date()) {
    throw ApiError.unauthorized("Sesi sudah berakhir.", ERROR_CODES.TOKEN_EXPIRED);
  }

  const token = generateOpaqueToken(env.refreshToken.bytes);
  const expiresAt = refreshExpiryDate();

  await withTransaction(async (client) => {
    await refreshRepo.markRotated(existing.id, client);
    await refreshRepo.insert(
      {
        userId: existing.userId,
        tokenHash: hashToken(token),
        familyId: existing.familyId,
        expiresAt,
        rememberMe: existing.rememberMe,
        userAgent: context.userAgent,
        ipAddress: context.ipAddress,
      },
      client,
    );
  });

  return {
    userId: existing.userId,
    token,
    expiresAt,
    rememberMe: existing.rememberMe,
  };
}

export async function revokeRefreshToken(rawToken) {
  if (!rawToken) return 0;
  return refreshRepo.revokeByHash(hashToken(rawToken));
}

export async function revokeAllSessions(userId, client) {
  return refreshRepo.revokeAllForUser(userId, client);
}

export async function listSessions(userId) {
  return refreshRepo.listActiveForUser(userId);
}
