// Build the Win98 icon sets for the pi-web fork.
//
// Source: trapd00r/win95-winxp_icons (the w98_*.ico files), which ships the
// icons Windows 98 itself shipped. The .ico files carry a 16x16 and a 32x32
// frame; the 32x32 frame is Windows 98's large-icon rendering, and it is the
// one that survives being drawn at Pi Web's 14px.
//
// Two sets are built:
//
//   public/icons/win98/     the file icons, named after the Catppuccin icon
//                            they replace, so components/FileIcons.tsx can
//                            swap one directory for another
//   public/icons/win98/ui/  the toolbar icons, named after the icon they
//                            stand for, so components/SidebarIcons.tsx can
//                            name them
//
// Usage: node scripts/build-win98-icons.mjs [sourceDir]

import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const sourceDir = process.argv[2] ?? join(repoRoot, "vendor", "win95-winxp_icons", "icons");
const outDir = join(repoRoot, "public", "icons", "win98");
const uiDir = join(outDir, "ui");

// Pi Web's file icon name -> the Windows 98 icon that stands in for it.
//
// Windows 98 shipped no per-language file icons (that came with Windows XP),
// so several of these share one generic icon on purpose: the set is meant
// to look like 98, not to be a language picker.
const FILE_ICONS = {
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

// The toolbar icons -> the Windows 98 icon that stands in for the action.
// A few of these are a near match rather than an exact one: 98 drew no
// pushpin, so a pinned row takes the red tack that Outlook's own messages
// carried.
const UI_ICONS = {
  plus: "w98_address_book_pad",
  more: "w98_directory_open_file_mydocs",
  archive: "w98_directory_zipper",
  restore: "w98_directory_open_history",
  pin: "w98_message_empty_tack",
  "pin-off": "w98_outlook_express_tack_drive",
  chevron: "w98_outlook_express_tack_folder",
  branch: "w98_diskettes_copy",
  fork: "w98_address_book_card_copy",
  "new-tab": "w98_shell_window6",
  trash: "w98_certificate_no",
  pencil: "w98_write_red",
  dot: "w98_shell_window2",
  "dot-outline": "w98_shell_window1",
  check: "w98_graphedit_file_2",
  close: "w98_regedit",
  folder: "w98_directory_open",
  file: "w98_write_file",
  "folder-plus": "w98_directory_business_calendar",
  "folder-open": "w98_directory_business_calendar",
  terminal: "w98_ms-dos",
  clock: "w98_time_and_date",
  search: "w98_magnifying_glass",
  upload: "w98_mailbox_world",
  download: "w98_download",
  refresh: "w98_certificate_gear",
  changes: "w98_certificate_envelope_key",
  eye: "w98_file_eye",
  message: "w98_message_file",
  mention: "w98_address_book_pad_users",
};

if (!existsSync(sourceDir)) {
  console.error(`source icons not found: ${sourceDir}`);
  console.error("clone https://github.com/trapd00r/win95-winxp_icons into vendor/ first");
  process.exit(1);
}

mkdirSync(uiDir, { recursive: true });

const available = new Set(readdirSync(sourceDir));
const missing = [];

/** Pull one frame out of an .ico and write it as a PNG. */
function extract(file, target, preferLarge) {
  // Python's Pillow reads the .ico's own frames. A file icon is drawn at
  // 32px in Explorer's large-icons view and reads better from the large
  // frame; a toolbar icon is drawn at 14px, and Windows 98 drew those at
  // 16px, so the small frame stays sharp where the large one would blur.
  const script = `
from PIL import Image
im = Image.open(r${JSON.stringify(join(sourceDir, file))})
prefer_large = ${preferLarge ? "True" : "False"}
if prefer_large and (32, 32) in im.ico.sizes():
    size = (32, 32)
elif (16, 16) in im.ico.sizes():
    size = (16, 16)
else:
    size = (32, 32)
im.ico.getimage(size).convert("RGBA").save(r${JSON.stringify(target)})
`;
  execFileSync("python3", ["-c", script], { stdio: ["ignore", "ignore", "pipe"] });
}

for (const [name, source] of Object.entries(FILE_ICONS)) {
  const file = `${source}.ico`;
  if (!available.has(file)) {
    missing.push(`${name} -> ${file}`);
    continue;
  }
  extract(file, join(outDir, `${name}.png`), true);
}

for (const [name, source] of Object.entries(UI_ICONS)) {
  const file = `${source}.ico`;
  if (!available.has(file)) {
    missing.push(`ui/${name} -> ${file}`);
    continue;
  }
  extract(file, join(uiDir, `${name}.png`), false);
}

if (missing.length > 0) {
  console.error("missing sources:");
  for (const entry of missing) console.error(`  ${entry}`);
  process.exit(1);
}

const fileCount = readdirSync(outDir).filter((file) => file.endsWith(".png")).length;
const uiCount = readdirSync(uiDir).filter((file) => file.endsWith(".png")).length;
console.log(`wrote ${fileCount} file icons and ${uiCount} toolbar icons`);
