import { ApiError } from "../utils/ApiError.js";
import { ERROR_CODES } from "../constants/errorCodes.js";
import { verifyAccessToken } from "../services/tokenService.js";
import * as userRepository from "../repositories/userRepository.js";

function extractBearer(req) {
  const header = req.headers.authorization;
  if (!header || typeof header !== "string") return null;

  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) return null;

  return token.trim() || null;
}

async function currentUserFromToken(token) {
  const payload = verifyAccessToken(token);
  const user = await userRepository.findAuthStateById(payload.sub);

  if (!user) {
    throw ApiError.unauthorized("Sesi tidak valid.", ERROR_CODES.TOKEN_INVALID);
  }
  if (user.status !== "active") {
    throw ApiError.forbidden(
      user.status === "suspended"
        ? "Akun Anda ditangguhkan. Hubungi administrator."
        : "Akun Anda tidak aktif.",
      ERROR_CODES.ACCOUNT_SUSPENDED,
    );
  }
  if (Number(payload.ver ?? 0) !== user.authVersion) {
    throw ApiError.unauthorized(
      "Sesi telah dicabut. Silakan masuk kembali.",
      ERROR_CODES.TOKEN_INVALID,
    );
  }
  if (user.role === "user" && !user.emailVerified) {
    throw ApiError.forbidden(
      "Verifikasi alamat email sebelum melanjutkan.",
      ERROR_CODES.EMAIL_NOT_VERIFIED,
    );
  }

  return user;
}

export async function authenticate(req, _res, next) {
  const token = extractBearer(req);

  if (!token) {
    return next(
      ApiError.unauthorized(
        "Token autentikasi diperlukan.",
        ERROR_CODES.TOKEN_MISSING,
      ),
    );
  }

  try {
    req.user = await currentUserFromToken(token);
    return next();
  } catch (err) {
    return next(err);
  }
}

export async function optionalAuthenticate(req, _res, next) {
  const token = extractBearer(req);
  if (!token) {
    req.user = null;
    return next();
  }

  try {
    req.user = await currentUserFromToken(token);
  } catch (error) {
    return next(error);
  }

  return next();
}
