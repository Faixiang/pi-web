// Build the Win98 file-icon set for the pi-web fork.
//
// Source: trapd00r/win95-winxp_icons (the w98_*.ico files), which ships the
// icons Windows 98 itself shipped. The .ico files carry a 16x16 and a 32x32
// frame; the 32x32 frame is Windows 98's large-icon rendering, and it is the
// one that survives being drawn at Pi Web's 14px.
//
// Every icon is written as a PNG into public/icons/win98/, named after the
// Catppuccin icon it replaces, so components/FileIcons.tsx can swap one
// directory for another.
//
// Usage: node scripts/build-win98-icons.mjs [sourceDir]

import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const sourceDir = process.argv[2] ?? join(repoRoot, "vendor", "win95-winxp_icons", "icons");
const outDir = join(repoRoot, "public", "icons", "win98");

// Pi Web's icon name -> the Windows 98 icon that stands in for it.
//
// Windows 98 shipped no per-language file icons (that came with Windows XP),
// so several of these share one generic icon on purpose: the set is meant
// to look like 98, not to be a language picker.
const ICONS = {
  "_file": "w98_write_file",
  "_folder": "w98_directory_open",
  "_folder_open": "w98_directory_open",
  bash: "w98_executable_script",
  "bun-lock": "w98_directory_zipper",
  config: "w98_msconfig",
  css: "w98_html",
  database: "w98_cylinder_database",
  docker: "w98_certificate_gear",
  env: "w98_certificate_seal_lock",
  eslint: "w98_tune-up",
  git: "w98_directory_zipper",
  go: "w98_executable",
  graphql: "w98_globe_map",
  html: "w98_html",
  javascript: "w98_script_file_blue",
  "javascript-react": "w98_script_file_blue",
  json: "w98_notepad_file",
  lock: "w98_certificate_seal_lock",
  markdown: "w98_write_wordpad",
  "ms-word": "w98_write_wordpad",
  next: "w98_globe_map",
  "npm-lock": "w98_directory_zipper",
  pdf: "w98_write_file",
  python: "w98_script_file_teal",
  rust: "w98_executable",
  sass: "w98_html",
  terraform: "w98_directory_admin_tools",
  toml: "w98_notepad_file",
  "typescript-react": "w98_script_file_blue",
  typescript: "w98_script_file_blue",
  yaml: "w98_notepad_file",
};

if (!existsSync(sourceDir)) {
  console.error(`source icons not found: ${sourceDir}`);
  console.error("clone https://github.com/trapd00r/win95-winxp_icons into vendor/ first");
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });

const available = new Set(readdirSync(sourceDir));
const missing = [];
for (const [name, source] of Object.entries(ICONS)) {
  const file = `${source}.ico`;
  if (!available.has(file)) {
    missing.push(`${name} -> ${file}`);
    continue;
  }
  // Python's Pillow reads the .ico's own frames; the 32x32 one is the large
  // icon, which is the one worth keeping.
  const script = `
from PIL import Image
im = Image.open(r${JSON.stringify(join(sourceDir, file))})
size = (32, 32) if (32, 32) in im.ico.sizes() else (16, 16)
im.ico.getimage(size).convert("RGBA").save(r${JSON.stringify(join(outDir, `${name}.png`))})
`;
  execFileSync("python3", ["-c", script], { stdio: ["ignore", "ignore", "pipe"] });
}

if (missing.length > 0) {
  console.error("missing sources:");
  for (const entry of missing) console.error(`  ${entry}`);
  process.exit(1);
}

const written = readdirSync(outDir).filter((file) => file.endsWith(".png"));
console.log(`wrote ${written.length} icons to ${outDir}`);
