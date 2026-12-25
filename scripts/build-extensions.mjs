import { copyFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const browsers = ["chromium", "firefox"];
const sharedFiles = [
  "background.js",
  "content/autofill.js",
  "popup/help.html",
  "popup/popup.html",
  "popup/popup.css",
  "popup/popup.js",
];

for (const browser of browsers) {
  for (const file of sharedFiles) {
    await copyFile(
      path.join(rootDir, "shared", file),
      path.join(rootDir, browser, file)
    );
  }
}

console.log("Built shared files for Chromium and Firefox.");
