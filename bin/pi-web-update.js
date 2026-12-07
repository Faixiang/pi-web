"use strict";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const fs = require("fs");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const path = require("path");

// This build is not published to npm, so its updates come from its GitHub
// releases rather than from a registry. The latest tag is the newest
// release the repository publishes.
const RELEASES_URL = "https://api.github.com/repos/Faixiang/pi-web/releases/latest";
const FETCH_TIMEOUT_MS = 10_000;
const MANUAL_COMMAND = "Download the latest release from https://github.com/Faixiang/pi-web/releases";

// Port of lib/app-update.ts (bin cannot import TypeScript).
function parseStableVersion(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) return null;
  const parts = match.slice(1).map(Number);
  return parts.every(Number.isSafeInteger) ? parts : null;
}

function isNewerStableVersion(candidate, current) {
  const candidateParts = parseStableVersion(candidate);
  const currentParts = parseStableVersion(current);
  if (!candidateParts || !currentParts) return false;
  for (let index = 0; index < candidateParts.length; index += 1) {
    if (candidateParts[index] !== currentParts[index]) {
      return candidateParts[index] > currentParts[index];
    }
  }
  return false;
}

async function fetchLatestVersion() {
  const response = await fetch(RELEASES_URL, {
    headers: { Accept: "application/vnd.github+json" },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`GitHub returned HTTP ${response.status}`);
  const { tag_name } = await response.json();
  const version = typeof tag_name === "string" && tag_name.startsWith("v") ? tag_name.slice(1) : "";
  if (!version || !parseStableVersion(version)) {
    throw new Error("GitHub returned an invalid version");
  }
  return version;
}

function realpathOrSelf(target, realpath = fs.realpathSync) {
  try {
    return realpath(target);
  } catch {
    return path.resolve(target);
  }
}

// "global": pkgDir is <npm root -g>/pi-web-win98; "npx": an npx cache; else "other".
function getInstallKind({ pkgDir, npmRoot, realpath = fs.realpathSync }) {
  const realPkgDir = realpathOrSelf(pkgDir, realpath);
  if (realPkgDir.split(/[\\/]/).includes("_npx")) return "npx";
  if (!npmRoot) return "other";
  const inGlobalRoot =
    path.basename(realPkgDir) === "pi-web-win98" &&
    realpathOrSelf(path.dirname(realPkgDir), realpath) === realpathOrSelf(npmRoot, realpath);
  return inGlobalRoot ? "global" : "other";
}

async function runUpdate({
  check,
  currentVersion,
  listRecords,
  formatRecord,
  fetchLatest = fetchLatestVersion,
  log = console.log,
  error = console.error,
}) {
  let latest;
  try {
    latest = await fetchLatest();
  } catch (fetchError) {
    error(`Could not check for updates: ${fetchError.message}`);
    return 1;
  }
  if (!isNewerStableVersion(latest, currentVersion)) {
    log(`pi-web ${currentVersion} is up to date.`);
    return 0;
  }
  log(`pi-web ${latest} is available (installed: ${currentVersion}).`);
  if (check) return 0;

  // A running `next start` has .next/ open; never replace it underneath.
  const running = await listRecords();
  if (running.length > 0) {
    error(`pi-web is running:\n${running.map(formatRecord).join("\n")}\nRun \`pi-web stop\` first, then update.`);
    return 1;
  }

  // This build is not published to npm, so there is nothing to install
  // over: the update is a release to download.
  error(`pi-web ${latest} is available. ${MANUAL_COMMAND}`);
  return 1;
}

module.exports = { getInstallKind, isNewerStableVersion, runUpdate };
