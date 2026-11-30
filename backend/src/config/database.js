import pg from "pg";
import { env } from "./env.js";

const { Pool, types } = pg;

types.setTypeParser(20, (value) => value);

const pool = new Pool({
  connectionString: env.database.url,
  max: env.database.poolMax,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
  ssl: env.database.ssl
    ? { rejectUnauthorized: env.database.sslRejectUnauthorized }
    : false,
});

pool.on("error", (err) => {
  console.error("[db] idle client error:", err.message);
});

export function query(text, params) {
  return pool.query(text, params);
}

export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function testConnection() {
  try {
    const { rows } = await pool.query("SELECT NOW() AS now");
    return { ok: true, message: `Terhubung ke PostgreSQL (${rows[0].now.toISOString()})` };
  } catch (err) {
    return { ok: false, message: err.message };
  }
}

export async function closePool() {
  await pool.end();
}

export default pool;
