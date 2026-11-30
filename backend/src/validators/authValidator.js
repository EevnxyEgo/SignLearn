import { validatePassword } from "./passwordPolicy.js";
import { err, isBlank, oneOf, title } from "./rules.js";
import { PROFILES } from "./userValidator.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SIX_DIGITS = /^[0-9]{6}$/;

function validateEmail(email) {
  if (!email || typeof email !== "string" || !email.trim()) {
    return [err("email", "Email wajib diisi.")];
  }
  const value = email.trim();
  if (value.length > 190) {
    return [err("email", "Email maksimal 190 karakter.")];
  }
  if (!EMAIL_RE.test(value)) {
    return [err("email", "Format email tidak valid.")];
  }
  return [];
}

function validateName(name) {
  const value = typeof name === "string" ? name : "";
  return title(value, { required: true, field: "name", label: "Nama lengkap", min: 2, max: 120 });
}

function validateCode(code, label) {
  const value = String(code ?? "").trim();
  if (!value) return [err("code", `${label} wajib diisi.`)];
  return SIX_DIGITS.test(value) ? [] : [err("code", `${label} terdiri dari 6 angka.`)];
}

export function validateRegister(body = {}) {
  return [
    ...validateName(body.name),
    ...validateEmail(body.email),
    ...validatePassword(body.password, { email: body.email, name: body.name }),
    ...oneOf(body.profile, "profile", PROFILES, "Profil"),
  ];
}

export function validateLogin(body = {}) {
  const errors = [];

  if (!body.email || !String(body.email).trim()) {
    errors.push(err("email", "Email wajib diisi."));
  }
  if (!body.password) {
    errors.push(err("password", "Kata sandi wajib diisi."));
  }
  if (body.remember !== undefined && typeof body.remember !== "boolean") {
    errors.push(err("remember", "Pilihan Ingat saya harus berupa boolean."));
  }

  return errors;
}

export function validateVerifyEmail(body = {}) {
  return [...validateEmail(body.email), ...validateCode(body.code, "Kode verifikasi")];
}

export function validateResendEmailVerification(body = {}) {
  return validateEmail(body.email);
}

export function validateForgotPassword(body = {}) {
  return validateEmail(body.email);
}

export function validateResetPassword(body = {}) {
  return [
    ...(isBlank(body.email) ? [err("email", "Email wajib diisi.")] : []),
    ...validateCode(body.code, "Kode reset"),
    ...validatePassword(body.password),
  ];
}

export function validateChangePassword(body = {}) {
  const errors = [];

  if (!body.currentPassword) {
    errors.push(err("currentPassword", "Kata sandi saat ini wajib diisi."));
  }
  errors.push(...validatePassword(body.newPassword).map((e) => ({ ...e, field: "newPassword" })));
  if (body.currentPassword && body.newPassword && body.currentPassword === body.newPassword) {
    errors.push(err("newPassword", "Kata sandi baru harus berbeda dari kata sandi saat ini."));
  }

  return errors;
}
