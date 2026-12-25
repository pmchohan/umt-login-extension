import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const buildsDir = path.join(rootDir, "builds");
const browsers = ["chromium", "firefox"];
const isWindows = process.platform === "win32";

await import("./build-extensions.mjs");
await mkdir(buildsDir, { recursive: true });

for (const browser of browsers) {
  await runWebExtBuild(browser);
}

function runWebExtBuild(browser) {
  const filename = `portal-autofill-${browser}.zip`;
  const args = [
    "--yes",
    "web-ext",
    "build",
    "--source-dir",
    browser,
    "--artifacts-dir",
    "builds",
    "--filename",
    filename,
    "--overwrite-dest",
  ];

  return new Promise((resolve, reject) => {
    const command = isWindows ? "cmd.exe" : "npx";
    const commandArgs = isWindows
      ? ["/d", "/s", "/c", `npx ${args.join(" ")}`]
      : args;
    const child = spawn(command, commandArgs, {
      cwd: rootDir,
      stdio: "inherit",
    });

    child.once("error", reject);
    child.once("close", (code, signal) => {
      if (code === 0) {
        resolve();
      } else {
        reject(
          new Error(
            `web-ext failed for ${browser} with ${
              signal ? `signal ${signal}` : `exit code ${code}`
            }`
          )
        );
      }
    });
  });
}
