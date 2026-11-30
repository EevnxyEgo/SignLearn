import { closePool, query } from "../../src/config/database.js";
import * as userRepository from "../../src/repositories/userRepository.js";
import { hashPassword } from "../../src/services/authService.js";

const BASE = (process.env.API_URL || "http://localhost:4788").replace(/\/$/, "");
export const API = `${BASE}${process.env.API_PREFIX || "/api/v1"}`;
export const HEALTH_URL = `${BASE}/api/health`;

export const c = {
  ok: (s) => `\x1b[32m${s}\x1b[0m`,
  no: (s) => `\x1b[31m${s}\x1b[0m`,
  dim: (s) => `\x1b[90m${s}\x1b[0m`,
  b: (s) => `\x1b[1m${s}\x1b[0m`,
};

const tally = { passed: 0, failed: 0, failures: [] };

export function check(label, condition, detail = "") {
  if (condition) {
    tally.passed++;
    console.log(`  ${c.ok("PASS")}  ${label}${detail ? c.dim("  " + detail) : ""}`);
  } else {
    tally.failed++;
    tally.failures.push(label);
    console.log(`  ${c.no("FAIL")}  ${label}${detail ? c.dim("  " + detail) : ""}`);
  }
}

export function section(title) {
  console.log(c.b(`\n  ${title}`));
}

export function summary(title) {
  console.log(c.b(`\n  Ringkasan — ${title}`));
  const line = `  ${tally.passed}/${tally.passed + tally.failed} lolos`;
  console.log(tally.failed ? `${line}${c.no(`, ${tally.failed} gagal`)}` : line);

  if (tally.failed) {
    console.log(c.dim("\n  Yang gagal:"));
    for (const f of tally.failures) console.log(c.dim(`    · ${f}`));
  }
  console.log("");
  return tally.failed === 0;
}

export class Jar {
  constructor() {
    this.cookies = new Map();
  }

  absorb(response) {
    for (const line of response.headers.getSetCookie?.() ?? []) {
      const [pair] = line.split(";");
      const idx = pair.indexOf("=");
      const name = pair.slice(0, idx).trim();
      const value = pair.slice(idx + 1).trim();
      if (value === "") this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }

  header() {
    return [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
  }
}

export async function call(path, { method = "GET", body, token, jar } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  if (jar?.cookies.size) headers.Cookie = jar.header();

  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  jar?.absorb(res);

  let json = null;
  try {
    json = await res.json();
  } catch {}

  return { status: res.status, body: json, data: json?.data ?? null };
}

export async function requireServer() {
  const health = await fetch(HEALTH_URL)
    .then((r) => r.json())
    .catch(() => null);
  check(
    "server merespons",
    health?.status === "ok",
    health ? `env=${health.environment}` : "tidak dapat dihubungi",
  );

  if (!health) {
    console.log(
      `\n  ${c.no("Server tidak dapat dihubungi.")} Jalankan 'npm run dev' lebih dulu.\n`,
    );
    process.exit(1);
  }
  return health;
}

export const TEST_PASSWORD = "Kupu2#Terbang";

export async function registerUser(label = "user") {
  const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const email = `${label}+${stamp}@signlearn.test`;
  const jar = new Jar();

  const user = await userRepository.create({
    name: `Uji ${label}`,
    email,
    passwordHash: await hashPassword(TEST_PASSWORD),
    profile: "general",
    role: "user",
  });
  await userRepository.markEmailVerified(user.id);

  const res = await call("/auth/login", {
    method: "POST",
    jar,
    body: { email, password: TEST_PASSWORD },
  });

  if (res.status !== 200) {
    await query("DELETE FROM users WHERE id = $1", [user.id]);
    throw new Error(`login fixture gagal (${res.status}): ${JSON.stringify(res.body)}`);
  }

  return {
    email,
    jar,
    id: user.id,
    token: res.data.accessToken,
    user: res.data.user,
  };
}

export async function grantPremiumFixture(userId) {
  const { rows } = await query(
    `INSERT INTO subscriptions (user_id, plan_id, start_date, end_date, status)
     SELECT $1, id, NOW(), NOW() + (duration_days || ' days')::interval, 'active'
       FROM subscription_plans
      WHERE status='active'
      ORDER BY price
      LIMIT 1
     RETURNING id`,
    [userId],
  );
  if (!rows[0]) throw new Error("paket Premium fixture tidak tersedia");
  return String(rows[0].id);
}

export function closeHarnessDatabase() {
  return closePool();
}

export async function loginAdmin() {
  const email = process.env.SEED_ADMIN_EMAIL || "admin@signlearn.local";
  const password = process.env.SEED_ADMIN_PASSWORD;

  if (!password) {
    console.log(`\n  ${c.no("SEED_ADMIN_PASSWORD belum diatur.")}`);
    console.log(c.dim("  Test admin membutuhkannya. Contoh:\n"));
    console.log(c.dim("    SEED_ADMIN_PASSWORD='...' npm run smoke:admin\n"));
    process.exit(1);
  }

  const jar = new Jar();
  const res = await call("/auth/login", { method: "POST", jar, body: { email, password } });

  if (res.status !== 200) {
    throw new Error(`login admin gagal (${res.status}): ${JSON.stringify(res.body)}`);
  }
  return { email, jar, id: res.data.user.id, token: res.data.accessToken, user: res.data.user };
}
