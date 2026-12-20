/**
 * Patches the local Electron.app bundle so the dock shows "Sequill"
 * instead of "Electron" during development.
 *
 * Runs automatically via the "postinstall" script in package.json.
 * Only applies on macOS; no-ops silently on other platforms. Electron no longer downloads
 * itself on install, so this downloads it first (`install-electron`) to have a bundle to patch.
 */

import { execFileSync, execSync } from "child_process";
import { existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const plist = join(
  root,
  "node_modules/electron/dist/Electron.app/Contents/Info.plist",
);

if (process.platform !== "darwin") process.exit(0);

try {
  execFileSync(process.execPath, [join(root, "node_modules/electron/install.js")], {
    stdio: "inherit",
  });
} catch (e) {
  console.warn("patch-electron-name: couldn't download Electron —", e.message);
}

if (!existsSync(plist)) {
  console.warn("patch-electron-name: Electron.app not found, skipping.");
  process.exit(0);
}

const set = (key, value) =>
  execSync(`/usr/libexec/PlistBuddy -c "Set :${key} ${value}" "${plist}"`);

try {
  set("CFBundleName", "Sequill");
  set("CFBundleDisplayName", "Sequill");
  console.log("patch-electron-name: Electron.app renamed to Sequill ✓");
} catch (e) {
  console.error("patch-electron-name: failed —", e.message);
}
