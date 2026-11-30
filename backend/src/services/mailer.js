import nodemailer from "nodemailer";
import { env } from "../config/env.js";

let transport = null;

function getTransport() {
  if (!env.mail.enabled) return null;
  if (transport) return transport;

  transport = nodemailer.createTransport({
    host: env.mail.host,
    port: env.mail.port,
    secure: env.mail.secure,
    auth: env.mail.user ? { user: env.mail.user, pass: env.mail.pass } : undefined,
  });
  return transport;
}

export async function verifyMailTransport() {
  const mailer = getTransport();
  if (!mailer) {
    return { ok: false, message: "SMTP belum dikonfigurasi — email dicetak ke konsol." };
  }
  try {
    await mailer.verify();
    return { ok: true, message: `SMTP siap (${env.mail.host}:${env.mail.port}).` };
  } catch (error) {
    return { ok: false, message: `SMTP tidak dapat dipakai: ${error.message}` };
  }
}

export function resetTransportForTests() {
  transport = null;
}

export async function sendMail({ to, subject, text, html }) {
  const mailer = getTransport();

  if (!mailer) {
    console.info(
      `[mail] SMTP belum dikonfigurasi — email TIDAK dikirim.\n` +
        `       kepada : ${to}\n` +
        `       subjek : ${subject}\n` +
        `${text
          .split("\n")
          .map((line) => `       | ${line}`)
          .join("\n")}`,
    );
    return { delivered: false, reason: "smtp_not_configured" };
  }

  try {
    await mailer.sendMail({ from: env.mail.from, to, subject, text, html });
    return { delivered: true };
  } catch (error) {
    console.error(`[mail] gagal mengirim ke ${to}: ${error.message}`);
    return { delivered: false, reason: error.message };
  }
}

const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );

export function sendPasswordResetCode({ to, name, code, expiresMinutes }) {
  const greeting = name ? `Halo ${name},` : "Halo,";
  const spaced = String(code).split("").join(" ");

  const text = [
    greeting,
    "",
    "Ini kode untuk mengatur ulang kata sandi SignLearn kamu:",
    "",
    `    ${spaced}`,
    "",
    `Kode berlaku ${expiresMinutes} menit dan hanya bisa dipakai sekali.`,
    "",
    "Kalau kamu tidak meminta ini, abaikan saja email ini — kata sandimu",
    "tidak berubah selama kode di atas tidak dipakai.",
    "",
    "Jangan bagikan kode ini kepada siapa pun, termasuk yang mengaku dari",
    "SignLearn. Kami tidak pernah menanyakannya.",
    "",
    "— SignLearn",
  ].join("\n");

  const html = `
    <div style="font-family:system-ui,-apple-system,'Segoe UI',sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#1A2332">
      <p style="margin:0 0 16px">${escapeHtml(greeting)}</p>
      <p style="margin:0 0 20px">Ini kode untuk mengatur ulang kata sandi SignLearn kamu:</p>
      <p style="margin:0 0 20px;font-size:32px;font-weight:800;letter-spacing:10px;text-align:center;padding:16px;background:#EAF3FF;border-radius:12px;color:#2F6FE4">
        ${escapeHtml(code)}
      </p>
      <p style="margin:0 0 16px">Kode berlaku <strong>${escapeHtml(expiresMinutes)} menit</strong> dan hanya bisa dipakai sekali.</p>
      <p style="margin:0 0 16px;color:#5A6B82;font-size:14px">
        Kalau kamu tidak meminta ini, abaikan saja email ini — kata sandimu tidak
        berubah selama kode di atas tidak dipakai.
      </p>
      <p style="margin:0;color:#5A6B82;font-size:14px">
        Jangan bagikan kode ini kepada siapa pun, termasuk yang mengaku dari
        SignLearn. Kami tidak pernah menanyakannya.
      </p>
    </div>
  `.trim();

  return sendMail({
    to,
    subject: `Kode reset kata sandi SignLearn: ${code}`,
    text,
    html,
  });
}

export function sendRegistrationVerificationCode({ to, name, code, expiresMinutes }) {
  const greeting = name ? `Halo ${name},` : "Halo,";
  const spaced = String(code).split("").join(" ");
  const text = [
    greeting,
    "",
    "Selamat datang di SignLearn. Gunakan kode berikut untuk memverifikasi akunmu:",
    "",
    `    ${spaced}`,
    "",
    `Kode berlaku ${expiresMinutes} menit dan hanya bisa dipakai sekali.`,
    "",
    "Kalau kamu tidak membuat akun ini, abaikan email ini.",
    "Jangan bagikan kode kepada siapa pun.",
    "",
    "— SignLearn",
  ].join("\n");

  const html = `
    <div style="font-family:system-ui,-apple-system,'Segoe UI',sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#1A2332">
      <p style="margin:0 0 16px">${escapeHtml(greeting)}</p>
      <p style="margin:0 0 20px">Selamat datang di SignLearn. Verifikasi akunmu dengan kode berikut:</p>
      <p style="margin:0 0 20px;font-size:32px;font-weight:800;letter-spacing:10px;text-align:center;padding:16px;background:#EAF3FF;border-radius:12px;color:#2F6FE4">
        ${escapeHtml(code)}
      </p>
      <p style="margin:0 0 16px">Kode berlaku <strong>${escapeHtml(expiresMinutes)} menit</strong> dan hanya bisa dipakai sekali.</p>
      <p style="margin:0;color:#5A6B82;font-size:14px">Kalau kamu tidak membuat akun ini, abaikan email ini. Jangan bagikan kode kepada siapa pun.</p>
    </div>
  `.trim();

  return sendMail({
    to,
    subject: `Kode verifikasi akun SignLearn: ${code}`,
    text,
    html,
  });
}
