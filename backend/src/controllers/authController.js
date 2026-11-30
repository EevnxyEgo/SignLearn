import { asyncHandler } from "../utils/asyncHandler.js";
import { success, created } from "../utils/apiResponse.js";
import {
  REFRESH_COOKIE_NAME,
  refreshCookieOptions,
  clearRefreshCookieOptions,
} from "../config/cookies.js";
import * as authService from "../services/authService.js";
import * as tokenService from "../services/tokenService.js";
import { env } from "../config/env.js";

function requestContext(req) {
  return {
    userAgent: req.get("user-agent"),
    ipAddress: req.ip,
  };
}

function setRefreshCookie(res, token, rememberMe = false) {
  res.cookie(REFRESH_COOKIE_NAME, token, refreshCookieOptions(rememberMe));
}

function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE_NAME, clearRefreshCookieOptions());
}

function sessionPayload({ user, accessToken, expiresIn }) {
  return { user, accessToken, expiresIn, tokenType: "Bearer" };
}

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, profile } = req.body;

  const result = await authService.register(
    { name, email, password, profile },
    requestContext(req),
  );

  if (result.verificationRequired) {
    created(res, result, "Akun dibuat. Periksa email untuk kode verifikasi.");
    return;
  }

  setRefreshCookie(res, result.refreshToken, result.rememberMe);
  created(res, sessionPayload(result), "Pendaftaran berhasil.");
});

export const verifyEmail = asyncHandler(async (req, res) => {
  const result = await authService.verifyEmail(
    { email: req.body.email, code: req.body.code },
    requestContext(req),
  );
  setRefreshCookie(res, result.refreshToken, result.rememberMe);
  success(res, sessionPayload(result), "Email berhasil diverifikasi.");
});

export const resendEmailVerification = asyncHandler(async (req, res) => {
  await authService.resendEmailVerification(req.body.email);
  success(
    res,
    { resendCooldownSeconds: env.security.emailVerificationResendCooldownSeconds },
    "Bila akun masih menunggu verifikasi, kode baru telah dikirim.",
  );
});

export const login = asyncHandler(async (req, res) => {
  const { email, password, remember = false } = req.body;

  const result = await authService.login(
    { email, password, remember },
    requestContext(req),
  );

  setRefreshCookie(res, result.refreshToken, result.rememberMe);
  success(res, sessionPayload(result), "Berhasil masuk.");
});

export const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE_NAME];

  const result = await authService.refresh(token, requestContext(req));

  setRefreshCookie(res, result.refreshToken, result.rememberMe);
  success(res, sessionPayload(result), "Sesi diperbarui.");
});

export const logout = asyncHandler(async (req, res) => {
  await authService.logout(req.cookies?.[REFRESH_COOKIE_NAME]);

  clearRefreshCookie(res);
  success(res, null, "Berhasil keluar.");
});

export const logoutAll = asyncHandler(async (req, res) => {
  const revoked = await authService.logoutAll(req.user.id);

  clearRefreshCookie(res);
  success(res, { revokedSessions: revoked }, "Berhasil keluar dari semua perangkat.");
});

export const me = asyncHandler(async (req, res) => {
  const user = await authService.getCurrentUser(req.user.id);
  success(res, { user }, "Data pengguna berhasil diambil.");
});

export const listSessions = asyncHandler(async (req, res) => {
  const sessions = await tokenService.listSessions(req.user.id);
  success(res, { items: sessions }, "Daftar sesi aktif.");
});

export const forgotPassword = asyncHandler(async (req, res) => {
  await authService.requestPasswordReset(req.body.email);

  success(res, null, "Bila email terdaftar, kode reset telah dikirim.");
});

export const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword({
    email: req.body.email,
    code: req.body.code,
    password: req.body.password,
  });

  clearRefreshCookie(res);
  success(res, null, "Kata sandi berhasil diubah. Silakan masuk kembali.");
});

export const changePassword = asyncHandler(async (req, res) => {
  await authService.changePassword(req.user.id, {
    currentPassword: req.body.currentPassword,
    newPassword: req.body.newPassword,
  });

  clearRefreshCookie(res);
  success(res, null, "Kata sandi berhasil diubah. Silakan masuk kembali.");
});
