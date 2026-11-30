import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";
import { ERROR_CODES } from "../constants/errorCodes.js";

function limitHandler(message) {
  return (req, res) => {
    res.status(429).json({
      success: false,
      status: 429,
      code: ERROR_CODES.RATE_LIMITED,
      message,
    });
  };
}

function make({ windowMs, max, message, keyGenerator, skipSuccessfulRequests = false }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests,
    keyGenerator,
    handler: limitHandler(message),
    skip: () => env.isTest,
  });
}

export const globalLimiter = make({
  windowMs: env.rateLimit.windowMs,
  max: env.rateLimit.max,
  message: "Terlalu banyak permintaan. Coba lagi beberapa saat lagi.",
});

export const loginLimiter = make({
  windowMs: 15 * 60 * 1000,
  max: 5,
  skipSuccessfulRequests: true,
  message: "Terlalu banyak percobaan masuk. Coba lagi dalam 15 menit.",
});

export const loginEmailLimiter = make({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    const email = String(req.body?.email || "")
      .toLowerCase()
      .trim();
    if (email) return `email:${email}`;

    const ip = req.ip || "unknown";
    return ip.includes(":") ? `ip:${ip.split(":").slice(0, 4).join(":")}::/64` : `ip:${ip}`;
  },
  message: "Terlalu banyak percobaan masuk untuk akun ini. Coba lagi dalam 15 menit.",
});

export const registerLimiter = make({
  windowMs: 60 * 60 * 1000,
  max: 3,
  message: "Terlalu banyak pendaftaran dari perangkat ini. Coba lagi dalam 1 jam.",
});

export const emailVerificationLimiter = make({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyGenerator: (req) => {
    const email = String(req.body?.email || "")
      .toLowerCase()
      .trim();
    return email ? `verify:${email}` : `verify-ip:${req.ip || "unknown"}`;
  },
  message: "Terlalu banyak percobaan verifikasi. Minta kode baru dalam 15 menit.",
});

export const emailVerificationResendLimiter = make({
  windowMs: 60 * 60 * 1000,
  max: 3,
  keyGenerator: (req) => {
    const email = String(req.body?.email || "")
      .toLowerCase()
      .trim();
    return email ? `verify-resend:${email}` : `verify-resend-ip:${req.ip || "unknown"}`;
  },
  message: "Terlalu banyak permintaan kode verifikasi. Coba lagi dalam 1 jam.",
});

export const paymentCheckoutLimiter = make({
  windowMs: 60 * 60 * 1000,
  max: 10,
  keyGenerator: (req) => `checkout:${req.user?.id ?? req.ip ?? "unknown"}`,
  message: "Terlalu banyak transaksi dibuat. Coba lagi dalam 1 jam.",
});

export const forgotPasswordLimiter = make({
  windowMs: 60 * 60 * 1000,
  max: 3,
  message: "Terlalu banyak permintaan reset kata sandi. Coba lagi dalam 1 jam.",
});

export const forgotPasswordEmailLimiter = make({
  windowMs: 60 * 60 * 1000,
  max: 3,
  keyGenerator: (req) => {
    const email = String(req.body?.email || "")
      .toLowerCase()
      .trim();
    return email ? `forgot:${email}` : `forgot-ip:${req.ip || "unknown"}`;
  },
  message: "Terlalu banyak permintaan reset untuk email ini. Coba lagi dalam 1 jam.",
});

// Keyed by IP, so the budget must cover a whole classroom behind one NAT.
export const refreshLimiter = make({
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: "Terlalu banyak permintaan penyegaran sesi.",
});

export const imageUploadLimiter = make({
  windowMs: 15 * 60 * 1000,
  max: 30,
  keyGenerator: (req) => `upload:${req.user.id}`,
  message: "Terlalu banyak upload gambar. Coba lagi dalam 15 menit.",
});
