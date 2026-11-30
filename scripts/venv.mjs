import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";

export const ROOT = path.resolve(import.meta.dirname, "..");
export const IS_WINDOWS = os.platform() === "win32";

const VENV_BIN = path.join(ROOT, "ai", ".venv", IS_WINDOWS ? "Scripts" : "bin");

/** Resolves an executable inside ai/.venv, exiting with a hint when it is missing. */
export function requireVenvExecutable(name) {
  const executable = path.join(VENV_BIN, IS_WINDOWS ? `${name}.exe` : name);
  if (!existsSync(executable)) {
    console.error(`Tidak ditemukan di virtualenv AI: ${executable}`);
    console.error("Ikuti langkah penyiapan di ai/README.md lebih dulu.");
    process.exit(1);
  }
  return executable;
}

/** Environment for Python tools, with caches redirected to the temp directory. */
export function pythonEnv() {
  const cacheDir = path.join(os.tmpdir(), "signlearn-cache");
  return {
    ...process.env,
    MPLCONFIGDIR: path.join(cacheDir, "matplotlib"),
    XDG_CACHE_HOME: cacheDir,
  };
}
