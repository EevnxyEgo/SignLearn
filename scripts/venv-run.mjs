// Runs an executable from ai/.venv on any OS: node scripts/venv-run.mjs <executable> [args...]
import { spawn } from "node:child_process";
import process from "node:process";

import { pythonEnv, requireVenvExecutable, ROOT } from "./venv.mjs";

const [name, ...args] = process.argv.slice(2);

if (!name) {
  console.error("Pemakaian: node scripts/venv-run.mjs <executable> [argumen…]");
  process.exit(1);
}

const child = spawn(requireVenvExecutable(name), args, {
  cwd: ROOT,
  stdio: "inherit",
  env: pythonEnv(),
});

child.on("error", (error) => {
  console.error(error.message);
  process.exit(1);
});
child.on("exit", (code, signal) => process.exit(signal ? 1 : (code ?? 0)));
