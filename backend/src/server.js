import app from "./app.js";
import { env } from "./config/env.js";
import { testConnection, closePool } from "./config/database.js";
import { verifyMailTransport } from "./services/mailer.js";

async function start() {
  const db = await testConnection();

  if (!db.ok) {
    console.error(`[db] Koneksi gagal: ${db.message}`);
    process.exit(1);
  }
  console.log(`[db] ${db.message}`);

  verifyMailTransport().then(({ ok, message }) => {
    console[ok ? "log" : "warn"](`[mail] ${message}`);
  });

  const server = app.listen(env.port, () => {
    console.log(`[server] SignLearn API — http://localhost:${env.port}${env.apiPrefix}`);
    console.log(`[server] Environment: ${env.nodeEnv}`);
  });

  let shuttingDown = false;

  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`\n[server] ${signal} diterima — menutup dengan rapi…`);

    server.close(async () => {
      await closePool();
      console.log("[server] Selesai.");
      process.exit(0);
    });

    setTimeout(() => {
      console.error("[server] Batas waktu penutupan terlampaui — keluar paksa.");
      process.exit(1);
    }, 10_000).unref();
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

process.on("unhandledRejection", (reason) => {
  console.error("[server] Unhandled rejection:", reason);
});

process.on("uncaughtException", (err) => {
  console.error("[server] Uncaught exception:", err);
  process.exit(1);
});

start().catch((err) => {
  console.error("[server] Gagal start:", err);
  process.exit(1);
});
