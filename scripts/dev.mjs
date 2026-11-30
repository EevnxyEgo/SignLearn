import { spawn, execSync } from "node:child_process";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";

const root = path.resolve(import.meta.dirname, "..");
const isWindows = os.platform() === "win32";

function killStaleProcessOnPort(port) {
  try {
    const pids = execSync(`lsof -ti:${port}`, { encoding: "utf-8" })
      .trim()
      .split("\n")
      .filter(Boolean);
    for (const pid of pids) {
      try {
        process.kill(Number(pid), "SIGTERM");
        console.log(`[cleanup] Killed stale process PID ${pid} on port ${port}`);
      } catch {
      }
    }
  } catch {
  }
}

const services = [
  { name: "frontend", port: parseInt(process.env.PORT || "4789", 10) },
  { name: "backend", port: 4788 },
  { name: "ai", port: 8000 },
];

for (const { port } of services) {
  killStaleProcessOnPort(port);
}

await new Promise((r) => setTimeout(r, 500));

const venvBin = path.join(root, "ai", ".venv", isWindows ? "Scripts" : "bin");
const uvicorn = path.join(venvBin, isWindows ? "uvicorn.exe" : "uvicorn");

if (!existsSync(uvicorn)) {
  console.error(`Virtual environment AI tidak ditemukan di: ${uvicorn}`);
  console.error("Ikuti langkah penyiapan di ai/README.md lebih dulu.");
  process.exit(1);
}

const npmRun = (workspace) =>
  spawn("npm", ["--prefix", workspace, "run", "dev"], {
    cwd: root,
    stdio: "inherit",
    env: process.env,
    shell: isWindows,
  });

const cacheDir = path.join(os.tmpdir(), "signlearn-cache");

const childProcesses = [
  npmRun("backend"),
  spawn(uvicorn, ["app.main:app", "--app-dir", "ai", "--host", "127.0.0.1", "--port", "8000"], {
    cwd: root,
    stdio: "inherit",
    env: {
      ...process.env,
      MPLCONFIGDIR: path.join(cacheDir, "matplotlib"),
      XDG_CACHE_HOME: cacheDir,
    },
  }),
  npmRun("frontend"),
];

let stopping = false;

function stop(exitCode = 0) {
  if (stopping) return;
  stopping = true;
  for (const proc of childProcesses) {
    if (!proc.killed) proc.kill("SIGTERM");
  }
  setTimeout(() => process.exit(exitCode), 100);
}

for (const proc of childProcesses) {
  proc.on("error", (error) => {
    console.error(error.message);
    stop(1);
  });
  proc.on("exit", (code, signal) => {
    if (!stopping) {
      console.error(`Layanan pengembangan berhenti (${signal || code}).`);
      stop(code || 1);
    }
  });
}

process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
