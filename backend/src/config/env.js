import dotenv from "dotenv";
import crypto from "node:crypto";

dotenv.config();

const isProduction = process.env.NODE_ENV === "production";

const num = (value, fallback) => {
  if (value === undefined || value === null || String(value).trim() === "") {
    return fallback;
  }
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const port = (value, fallback) => {
  const n = num(value, fallback);
  return Number.isInteger(n) && n >= 1 && n <= 65535 ? n : fallback;
};

const bool = (value, fallback = false) =>
  typeof value === "string"
    ? ["true", "1", "yes", "on"].includes(value.toLowerCase())
    : fallback;

const list = (value) =>
  (value || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

const errors = [];
const warnings = [];

const DEV_SECRET_FALLBACK = "dev-only-insecure-secret-do-not-use-in-production";

function readSecret(key, envValue) {
  if (envValue) {
    if (envValue.length < 32) {
      errors.push(
        `${key} terlalu pendek (${envValue.length} karakter, minimal 32).`,
      );
    }
    if (envValue === DEV_SECRET_FALLBACK) {
      errors.push(
        `${key} masih memakai nilai contoh. Ganti dengan secret acak.`,
      );
    }
    return envValue;
  }

  if (isProduction) {
    errors.push(`${key} wajib diisi di produksi.`);
    return "";
  }

  warnings.push(
    `${key} tidak diatur — memakai secret acak sementara. Sesi akan hilang saat restart.`,
  );
  return crypto.randomBytes(48).toString("hex");
}

const accessSecret = readSecret(
  "JWT_ACCESS_SECRET",
  process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET,
);

if (!process.env.DATABASE_URL) {
  errors.push(
    "DATABASE_URL wajib diisi — backend tidak dapat berjalan tanpa database PostgreSQL.",
  );
}

const corsOrigins = list(process.env.CORS_ORIGINS);
if (isProduction && corsOrigins.length === 0) {
  errors.push(
    "CORS_ORIGINS wajib diisi di produksi — cookie kredensial menolak origin wildcard.",
  );
}

const cloudinaryCredentials = [
  process.env.CLOUDINARY_CLOUD_NAME,
  process.env.CLOUDINARY_API_KEY,
  process.env.CLOUDINARY_API_SECRET,
].filter((value) => Boolean(value?.trim()));
const cloudinaryFolder = (process.env.CLOUDINARY_FOLDER || "signlearn")
  .trim()
  .replace(/[^a-zA-Z0-9/_-]/g, "")
  .replace(/\/{2,}/g, "/")
  .replace(/^\/+|\/+$/g, "");

if (cloudinaryCredentials.length > 0 && cloudinaryCredentials.length < 3) {
  errors.push(
    "Konfigurasi Cloudinary tidak lengkap. CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, dan CLOUDINARY_API_SECRET harus diisi bersama.",
  );
}
if (isProduction && cloudinaryCredentials.length !== 3) {
  errors.push("Kredensial Cloudinary wajib diisi di produksi agar upload gambar tersedia.");
}
if (!/[a-zA-Z0-9]/.test(cloudinaryFolder)) {
  errors.push("CLOUDINARY_FOLDER harus memuat minimal satu huruf atau angka.");
}

const imageMaxBytes = num(process.env.UPLOAD_IMAGE_MAX_BYTES, 5 * 1024 * 1024);
if (!Number.isInteger(imageMaxBytes) || imageMaxBytes < 1024) {
  errors.push("UPLOAD_IMAGE_MAX_BYTES harus berupa bilangan bulat minimal 1024 byte.");
}

const paymentProvider = (
  process.env.PAYMENT_PROVIDER || (process.env.MIDTRANS_SERVER_KEY ? "midtrans" : "mock")
).trim().toLowerCase();
if (!["mock", "midtrans"].includes(paymentProvider)) {
  errors.push("PAYMENT_PROVIDER harus bernilai mock atau midtrans.");
}
const mockPaymentsEnabled = bool(process.env.ALLOW_MOCK_PAYMENTS, !isProduction);
if (paymentProvider === "midtrans" && isProduction && !process.env.MIDTRANS_SERVER_KEY) {
  errors.push("MIDTRANS_SERVER_KEY wajib diisi ketika PAYMENT_PROVIDER=midtrans di produksi.");
}
if (paymentProvider === "mock" && isProduction && !mockPaymentsEnabled) {
  warnings.push(
    "Checkout mock nonaktif di produksi. Isi gateway nyata atau setel ALLOW_MOCK_PAYMENTS=true hanya untuk deployment demo.",
  );
}

const emailVerificationEnabled = bool(process.env.EMAIL_VERIFICATION_ENABLED, true);
const emailVerificationTtlMinutes = num(process.env.EMAIL_VERIFICATION_TTL_MINUTES, 15);
const emailVerificationMaxAttempts = num(process.env.EMAIL_VERIFICATION_MAX_ATTEMPTS, 5);
const emailVerificationResendCooldownSeconds = num(
  process.env.EMAIL_VERIFICATION_RESEND_COOLDOWN_SECONDS,
  60,
);
if (
  !Number.isInteger(emailVerificationTtlMinutes) ||
  emailVerificationTtlMinutes < 5 ||
  emailVerificationTtlMinutes > 60
) {
  errors.push("EMAIL_VERIFICATION_TTL_MINUTES harus bilangan bulat antara 5 dan 60.");
}
if (
  !Number.isInteger(emailVerificationMaxAttempts) ||
  emailVerificationMaxAttempts < 3 ||
  emailVerificationMaxAttempts > 10
) {
  errors.push("EMAIL_VERIFICATION_MAX_ATTEMPTS harus bilangan bulat antara 3 dan 10.");
}
if (
  !Number.isInteger(emailVerificationResendCooldownSeconds) ||
  emailVerificationResendCooldownSeconds < 30 ||
  emailVerificationResendCooldownSeconds > 3600
) {
  errors.push(
    "EMAIL_VERIFICATION_RESEND_COOLDOWN_SECONDS harus bilangan bulat antara 30 dan 3600.",
  );
}
if (isProduction && emailVerificationEnabled && !process.env.SMTP_HOST) {
  errors.push("SMTP_HOST wajib diisi di produksi ketika verifikasi email registrasi aktif.");
}

export const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV || "development",
  isProduction,
  isTest: process.env.NODE_ENV === "test",
  port: port(process.env.PORT, 4000),
  apiPrefix: process.env.API_PREFIX || "/api/v1",
  frontendUrl: process.env.FRONTEND_URL || "http://localhost:4789",
  midtrans: {
    serverKey: process.env.MIDTRANS_SERVER_KEY || "",
    isProduction: bool(process.env.MIDTRANS_IS_PRODUCTION, false),
  },
  payment: {
    provider: paymentProvider,
    mockEnabled: paymentProvider === "mock" && mockPaymentsEnabled,
  },

  cloudinary: {
    enabled: cloudinaryCredentials.length === 3,
    cloudName: process.env.CLOUDINARY_CLOUD_NAME?.trim() || "",
    apiKey: process.env.CLOUDINARY_API_KEY?.trim() || "",
    apiSecret: process.env.CLOUDINARY_API_SECRET?.trim() || "",
    folder: cloudinaryFolder,
  },

  upload: {
    imageMaxBytes,
  },

  database: {
    url: process.env.DATABASE_URL,
    poolMax: num(process.env.DB_POOL_MAX, 10),
    ssl: bool(process.env.DB_SSL, true),
    sslRejectUnauthorized: bool(process.env.DB_SSL_REJECT_UNAUTHORIZED, false),
  },

  jwt: {
    accessSecret,
    accessTtlSeconds: num(process.env.JWT_ACCESS_TTL_SECONDS, 15 * 60),
    issuer: process.env.JWT_ISSUER || "signlearn",
    audience: process.env.JWT_AUDIENCE || "signlearn-web",
  },

  refreshToken: {
    ttlDays: num(process.env.REFRESH_TTL_DAYS, 7),
    cookieName: process.env.REFRESH_COOKIE_NAME || "slr_rt",
    bytes: 48,
  },

  cookie: {
    secure: bool(process.env.COOKIE_SECURE, isProduction),
    sameSite: process.env.COOKIE_SAME_SITE || (isProduction ? "strict" : "lax"),
    domain: process.env.COOKIE_DOMAIN || undefined,
  },

  security: {
    bcryptRounds: num(process.env.BCRYPT_ROUNDS, 12),
    maxFailedLogins: num(process.env.MAX_FAILED_LOGINS, 5),
    lockoutMinutes: num(process.env.LOCKOUT_MINUTES, 15),
    passwordResetTtlMinutes: num(process.env.PASSWORD_RESET_TTL_MINUTES, 15),
    passwordResetMaxAttempts: num(process.env.PASSWORD_RESET_MAX_ATTEMPTS, 5),
    emailVerificationEnabled,
    emailVerificationTtlMinutes,
    emailVerificationMaxAttempts,
    emailVerificationResendCooldownSeconds,
  },

  mail: {
    enabled: Boolean(process.env.SMTP_HOST),
    host: process.env.SMTP_HOST || "",
    port: num(process.env.SMTP_PORT, 587),
    secure: bool(process.env.SMTP_SECURE, num(process.env.SMTP_PORT, 587) === 465),
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
    from: process.env.MAIL_FROM || "SignLearn <no-reply@signlearn.local>",
  },

  corsOrigins,

  ai: {
    subtitleEnabled: bool(process.env.AI_SUBTITLE_ENABLED, false),
    quizGeneratorEnabled: bool(process.env.AI_QUIZ_GENERATOR_ENABLED, false),
  },

  rateLimit: {
    windowMs: num(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
    max: num(process.env.RATE_LIMIT_MAX, 100),
  },
});

for (const w of warnings) console.warn(`[config] ${w}`);

if (errors.length > 0) {
  console.error("\n[config] Konfigurasi tidak valid — proses dihentikan:\n");
  for (const e of errors) console.error(`  ✗ ${e}`);
  console.error("\nLihat .env.example untuk daftar lengkap.\n");
  process.exit(1);
}
