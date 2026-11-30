// Starts backend, AI service and frontend together: npm run dev
import { execSync, spawn } from "node:child_process";
import process from "node:process";
import { setTimeout as delay } from "node:timers/promises";

import { IS_WINDOWS, pythonEnv, requireVenvExecutable, ROOT } from "./venv.mjs";

const PORTS = [Number(process.env.PORT || 4789), 4788, 8000];

// Frees ports held by a previous session that was killed abruptly.
// Relies on `lsof`, so it only runs on macOS and Linux.
function freePort(port) {
  if (IS_WINDOWS) return;
  let pids = [];
  try {
    pids = execSync(`lsof -ti:${port}`, { encoding: "utf-8" }).trim().split("\n").filter(Boolean);
  } catch {
    return;
  }
  for (const pid of pids) {
    try {
      process.kill(Number(pid), "SIGTERM");
      console.log(`[cleanup] Menghentikan proses lama PID ${pid} pada port ${port}`);
    } catch {
      // The process exited between lsof and kill.
    }
  }
}

PORTS.forEach(freePort);
await delay(500);

const uvicorn = requireVenvExecutable("uvicorn");

const npmDev = (workspace) =>
  spawn("npm", ["--prefix", workspace, "run", "dev"], {
    cwd: ROOT,
    stdio: "inherit",
    shell: IS_WINDOWS,
  });

const children = [
  npmDev("backend"),
  spawn(uvicorn, ["app.main:app", "--app-dir", "ai", "--host", "127.0.0.1", "--port", "8000"], {
    cwd: ROOT,
    stdio: "inherit",
    env: pythonEnv(),
  }),
  npmDev("frontend"),
];

let stopping = false;

function stop(exitCode = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (!child.killed) child.kill("SIGTERM");
  }
  setTimeout(() => process.exit(exitCode), 100);
}

for (const child of children) {
  child.on("error", (error) => {
    console.error(error.message);
    stop(1);
  });
  child.on("exit", (code, signal) => {
    if (stopping) return;
    console.error(`Layanan pengembangan berhenti (${signal || code}).`);
    stop(code || 1);
  });
}

process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
