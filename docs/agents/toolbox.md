# The toolbox

What to reach for, and how. Every entry is a decision that was made once,
paid for, and should not be made again.

Read this before touching the Windows 98 skin, the build, the release, or
the deployment. It exists because each of these cost a wrong turn first.

---

## 1. The one rule that prevents most of the damage

**This app's tests assert on rendered HTML.** A test says `^<svg width="13"
height="13" viewBox="0 0 24 24" ...>` and means it. Any change to an
element's attributes, their order, its class string, or the tree around it
breaks tests that have nothing to do with what you are doing.

So, before changing anything that renders:

```bash
node --experimental-strip-types --test components/SidebarIcons.test.mjs
# or whichever file owns the component
```

If a change makes a test fail, **the change is wrong, not the test** —
unless you are deliberately changing the markup, in which case the test's
expected string changes with it, in the same commit.

---

## 2. The structure and the palette are two axes

The build's body is Windows 98's; the colours are a separate choice.

```
[data-skin="win98"]     app/win98-structure.css   the construction
[data-theme="win98"]     app/win98.css            one palette
```

`data-skin` is set on `<html>` and is never taken away, so the
construction is the same under every palette. **Do not put a structural
rule under a `[data-theme="…"]` selector** — that is what made the
construction disappear when another palette was chosen, and it is also
what hid the Win98 file icons under a different palette.

The structure reads the app's own colour variables, so it needs no
colour of its own. When a rule wants a colour, derive it:

```css
--skin-bevel-light: color-mix(in srgb, #ffffff 55%, var(--bg-panel));
--skin-bevel-dark:  color-mix(in srgb, #000000 45%, var(--border));
```

A hard-coded `#404040` in the structure is a bug: it is the dark edge of
a bevel, and on a dark palette it has to be the other way round.

## 2. Changing what an icon looks like

### The trap

There are three ways to swap an icon, and the first two look right and
break a dozen tests.

| Approach | Result |
|---|---|
| Wrap the `<svg>` in a `<span>` and put an `<img>` beside it | Breaks every test that asserts the element's tag or its position. ~20 assertions across `SessionTree.test.mjs`, `SidebarMenu.test.mjs`, `NewSessionContextBar.test.mjs`. |
| Add a `data-*` attribute to the `<svg>` | Breaks tests anchored on the attribute list: the new attribute sits between `stroke-linejoin="round"` and `aria-hidden="true">`, and the anchor no longer matches. |
| Put the picture **inside** the same `<svg>` as an `<image>` child | **This is the way.** The `<svg>`'s own attributes and its place in the tree never change; only a child is added. |

### How it is done

`components/SidebarIcons.tsx`:

```tsx
<svg width={size} height={size} viewBox="0 0 24 24" fill="none"
     stroke="currentColor" strokeWidth={strokeWidth}
     strokeLinecap="round" strokeLinejoin="round"
     className={className}
     {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
  {children}
  {win98 && (
    <image className="icon-win98" href={`${WIN98_ICON_ROOT}/${win98}.png`}
           x="0" y="0" width="24" height="24"
           preserveAspectRatio="xMidYMid meet" />
  )}
</svg>
```

The theme then hides the strokes and shows the picture (`app/win98.css`):

```css
html[data-theme="win98"] svg:has(.icon-win98) > path,
html[data-theme="win98"] svg:has(.icon-win98) > circle { stroke: transparent; fill: transparent; }
html[data-theme="win98"] .icon-win98 { display: inline; }
```

**Hide the strokes with `stroke: transparent`, never with `display: none`.**
`display: none` takes the `<path>` out of the DOM, and a test that asserts
`</path></svg>` stops matching.

### Not `next/image`

`next/image` is undefined in the server-rendered tree the unit tests read
("Element type is invalid: expected a string … but got: object"), and it
injects a `<link rel="preload">` per image, which breaks tests anchored on
the start of the document. Use a plain `<img>` with `loading="lazy"` when
an `<img>` is what is wanted.

### Sizes

- **Toolbar icons** are drawn at 14px: take the `.ico`'s **16×16** frame.
  A 32×32 frame scaled down to 14px is mush.
- **File icons** are drawn at 32px (Explorer's large-icon view): take the
  **32×32** frame.

`scripts/build-win98-icons.mjs` does this; `extract()` has the two
branches.

---

## 3. Colours and contrast

### The tool

`app/status-color-contrast.test.mjs` parses `app/globals.css` and checks,
for every theme, that `--danger` / `--warning` / `--success` clear WCAG AA
(4.5:1) on `--bg`, `--bg-panel`, `--tool-bg`, `--assistant-bg`, and on the
diff tints over those.

Run it after any colour change:

```bash
node --experimental-strip-types --test app/status-color-contrast.test.mjs
```

It reads the **stylesheet**, so a colour set in an inline style is
invisible to it. A banner built from hardcoded `rgba(239,68,68,0.07)` is
not covered by the check — which is why the banner should use the tokens
instead.

### The rule the check encodes

Windows 98's own status colours **do not pass** on 98's own grey:
`#a80000` reaches only 4.33:1 on `#c0c0c0`. Every status colour was
therefore darkened one step. The same applies to any new colour: check it
against the panel ground, not against white.

### Also check the live page

`e2e/themes.mjs` measures the contrast of the real rendered page for every
theme, at three widths, and also checks that each palette persists across
a reload, that the swatches fit, and that the system preference is
followed. **It is the strongest check in the repo and it covers the whole
theme list** — when a theme is added, this is what proves it.

Run it (see §7 for the harness), and expect it to fail on a theme whose
default changed: it asserts that `auto` resolves to the system's scheme.

### "auto" means the system, and the default is a separate thing

Two different ideas, and they must not be conflated:

- **`auto`** — the system's own light or dark. This is what the upstream
  means by it, and it is what `e2e/themes.mjs` asserts.
- **the default** — what a browser with *no stored preference* gets. This
  build's is `win98` (`DEFAULT_THEME` in `lib/theme.ts`).

So `readStoredPreference()` returns `DEFAULT_THEME` when nothing is stored,
and `resolveTheme("auto")` returns the system's scheme. The init script
does the same before the first paint. A user who picks "System" stores
`"auto"` and gets the system, as they expect.

**Do not make `auto` resolve to `DEFAULT_THEME`.** It reads as if it works,
but it breaks the e2e's meaning of "auto" and the system preference stops
being followed.

Two consequences of a default that is not "auto", both of which the e2e
found:

- **Picking the palette that is already showing writes nothing.**
  `setThemePreference` returns early when the preference is unchanged, so
  nothing is stored. The e2e's "the stored value is the id" assertion
  has to allow an empty storage for that one palette.
- **The default's name has to fit its swatch.** The swatch grid is fifteen
  columns wide; on a 320px phone each tile is about 19px, and a name that
  is one pixel too wide overflows. The theme's grid drops to five columns
  on a narrow window.

### The e2e's themes check was failing before this build

`e2e/themes.mjs` does not pass on the upstream checkout: at 320px the
"High contrast light" and "High contrast dark" names overflow their
tiles. It passes here because the theme's grid drops to five columns on a
narrow window, which gives every name room.

**Run it when anything about the theme changes.** It is the only check
that covers all fifteen palettes at once, against the real page.

---

## 4. Building

### `npm run build` is turbopack here

The upstream package.json asked for `next build --webpack`. That build
needs more heap than this machine gives (4.2 GB by default) and dies with
`FATAL ERROR: Reached heap limit`. The script is now:

```json
"build": "next build --turbopack",
"build:webpack": "next build --webpack"
```

If a build fails on memory, raise the ceiling rather than switching
bundlers back:

```bash
NODE_OPTIONS="--max-old-space-size=10240" node_modules/.bin/next build --turbopack
```

**Never build during development.** `next build` writes to `.next/` and
breaks `npm run dev`.

---

## 5. The icons

### The tool

```bash
git clone https://github.com/trapd00r/win95-winxp_icons vendor/win95-winxp_icons
npm run build:icons
```

`vendor/` is gitignored, so a fresh clone has no icon sources and the
build script will say so.

### The two maps

`scripts/build-win98-icons.mjs` holds two tables:

- `FILE_ICONS` — the file-type icons, written to `public/icons/win98/`,
  named after the Catppuccin icon they replace
- `UI_ICONS` — the toolbar icons, written to `public/icons/win98/ui/`

Change a map, rerun the script, and the PNGs follow. The PNGs themselves
are committed; the script is how they are reproduced.

### The tool for looking

When a choice has to be made between several candidate icons, **render
them and look at them** rather than guessing from names. Build a contact
sheet: a small HTML page that shows each candidate at its real size and
four times larger, then screenshot it. The names are misleading
(`w98_certificate_no` is a red cross; `w98_shell_window2` is a plain
window).

---

## 6. Releasing

### This build is not on npm

The package is `pi-web-win98`, on its own `1.x` version line, and it is
not published to a registry. Its updates come from its GitHub releases.

**Never reintroduce an npm publish step.** The upstream workflow's trusted
publisher is bound to the upstream repository; a fork that pushed a tag
would try to publish a package that is not its own, to a registry it has no
claim on.

### The version line is plain numbers

`isNewerStableVersion` (in `lib/app-update.ts` and `bin/pi-web-update.js`)
accepts `x.y.z` only. A tagged version like `1.0.0-win98.1` reads as
*not a stable version* and never counts as an update, and
`getPiWebReleaseUrl` returns null for it, which breaks the update check
and the release link.

**Use `1.0.0`, `1.0.1`, ….** Not `0.21.0-win98.1` (it impersonates the
upstream's numbering) and not a prerelease tag.

### The launcher

`scripts/windows/build-launcher.ps1` builds `PiWeb98.exe` from
`scripts/windows/PiWeb98.cs` with the .NET Framework compiler that ships
with Windows, and `SetExeIcon.cs` writes the Win98 Explorer icon into it.

The launcher **calls the guardian script** rather than starting the server
itself, so the one-click path and the scheduled path cannot drift apart,
and it checks the port first, so running it twice does not start a second
server.

**Do not put the launch logic in the executable.** The guardian script
holds the password, the allowed hosts and the port; a second copy of that
logic is a second thing to forget to update.

### What the release contains

`.github/workflows/publish.yml` builds with turbopack and packs
`.next` (without `cache`), `bin`, `public`, `package.json`,
`package-lock.json` and `next.config.ts`, with production dependencies
only. The `.next/cache` is the largest part of a build and the runtime
never reads it.

---

## 7. Running and deploying

### Ports

| Port | What |
|---|---|
| 30141 | The stock pi-web, installed as a global npm package |
| 30144 | This build, in `P:\Github\Tool\pi-web-win98` |

**The stock one is not ours. Never start, stop, or restart it.** The
guardian script is careful about this: it matches processes by the install
directory, not by the word "pi-web".

### The guardian

`P:\Github\Tool\scripts\start-piweb-win98.ps1` starts the build if the
port is free, and the scheduled task `PiWeb-Win98-Guard` runs it every ten
minutes. `PiWeb-Win98-AutoStart` runs it at logon.

**Check `Enabled` on both tasks after creating them.** A task registered
with `Register-ScheduledTask` can come up disabled, and the symptom is
silent: the service is up now but nothing restarts it.

### Starting a detached server from PowerShell

`Start-Process` **with output redirection waits for the child**, and the
server never exits, so the script hangs. `Start-Process` **without**
redirection returns immediately and the server keeps running:

```powershell
$proc = Start-Process -FilePath $NODE `
    -ArgumentList @($bin, '-H', '0.0.0.0', '-p', "$Port", '--no-open') `
    -WorkingDirectory $InstallDir -WindowStyle Hidden -PassThru
```

`cmd /c start` is worse: its quoting is easy to get wrong and the child
dies with the shell.

### The one-click launcher

`P:\Github\Tool\scripts\PiWeb98.exe` (source `PiWeb98.cs`) is the desktop
shortcut: it starts the build and opens the browser.

It **calls the guardian script**, so the two paths cannot drift apart, and
it checks the port first, so running it twice does not start a second
server. It is built with the .NET Framework compiler that ships with
Windows:

```powershell
& 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe' -nologo `
  -target:winexe -out:PiWeb98.exe `
  -reference:System.Windows.Forms.dll -reference:System.Drawing.dll PiWeb98.cs
```

`-target:winexe` gives it no console window. `SetExeIcon.cs` writes an
icon into it the same way, through `UpdateResource`.

**Two gotchas**, both paid for:

- `MessageBox` collides with the type name when `System.Windows.Forms` is
  imported; write it out in full.
- `FileVersionInfo`'s properties are read-only and it has no `Save`; the
  file's version information cannot be written from .NET this way. The
  icon is what matters, and that does work.

### Deploying

```powershell
powershell -NoProfile -ExecutionPolicy Bypass `
  -File "P:\Github\Tool\scripts\deploy-piweb-win98.ps1" -NoBuild
```

It copies the build into the install directory and restarts the service.
Without `-NoBuild` it also runs the build, which takes a long time.

---

## 8. Testing

| What | How |
|---|---|
| One unit test file | `node --experimental-strip-types --test components/SessionTree.test.mjs` |
| All unit tests | `npm test` |
| Types | `node_modules/.bin/tsc --noEmit` |
| Lint | `npm run lint` |
| Browser behaviour | `npm run test:e2e` (see `e2e/README.md`) |
| A theme's colours | `node --experimental-strip-types --test app/status-color-contrast.test.mjs` |

### The baseline on Windows

Some of the upstream's tests fail on Windows, and they fail because the
checkout has CRLF line endings while the assertions expect LF. This is
not a regression and not worth fixing: the upstream's own tests are Unix
oriented.

**The measure is "no new failures", not "no failures".** Before a change:

```bash
npm test 2>&1 | grep "✖" | sort > /tmp/before.txt
# make the change
npm test 2>&1 | grep "✖" | sort > /tmp/after.txt
diff /tmp/before.txt /tmp/after.txt
```

Note that `✖` is a multi-byte character; `grep "✖"` under a non-UTF-8
locale can miss it. Use `grep -a`.

Some tests are also timing-dependent and fail intermittently on their own
(`lib/mcp-host.test.mjs`, `lib/git-changes.test.mjs`). Run the suspect
file three times before believing it.

---

## 9. Checking a change in the browser

Playwright is installed. The pattern that works:

```js
const { chromium } = require("U:/WindowsXPPI-Web/node_modules/playwright");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("response", (r) => { if (r.status() === 404) failed.push(r.url()); });
await page.goto("http://127.0.0.1:30144/", { waitUntil: "networkidle" });
```

**Wait for the thing you are checking, not for a fixed delay.** The tree
renders its rows a moment after the shell does, so a check that runs too
early sees an empty page and reports a false failure.

**Clear the stored theme when testing the default**, or the previous
choice is still in effect:

```js
await page.evaluate(() => localStorage.removeItem("pi-theme"));
await page.reload({ waitUntil: "networkidle" });
```

### Getting the script to run

- A `.mjs` file **inside the repository** resolves `playwright` and
  `jiti`; one in `%TEMP%` does not.
- `import { chromium } from "playwright"` fails in an ESM file
  (CommonJS): `import playwright from "playwright"; const { chromium } = playwright;`
- `node --experimental-strip-types` cannot import a `.tsx` file. Put the
  check in a `.test.mjs` file, where the repo's own harness already does it.

---

## 10. Working with the upstream

The upstream is the `upstream` remote; this fork is `origin`.

```bash
git fetch upstream
git rebase upstream/main
git push origin main
```

Rebase rather than merge: a merge leaves the history with a fork point
that makes the next rebase harder.

### Where the changes live, and why it matters

| The skin | Where |
|---|---|
| The theme itself | `app/win98.css` — a file the upstream does not touch |
| The icons | `public/icons/win98/` — new files |
| The icon build | `scripts/build-win98-icons.mjs` — a new file |
| The theme's registration | `lib/theme.ts`, `hooks/useTheme.ts`, `app/layout.tsx`, four message files — **one line each** |

The upstream's churn is concentrated in `app/globals.css` (72 commits in
90 days) and `app/settings.css` (50). **Keep the skin out of those files.**
That is what makes a rebase cheap.

The changes inside the app's own components are small and additive:
`components/FileIcons.tsx` (+2, a CSS variable), `components/ModelSelector.tsx`
(+11, an icon), `components/ProviderIcon.tsx` (+80, a new map), and
`components/SidebarIcons.tsx` (the `<image>` child).

When a rebase conflicts, **keep the upstream's logic and re-apply the
Win98 rule**; never take the upstream's file wholesale over the skin's.

---

## 11. The record of what went wrong

Kept so that the same turn is not taken twice.

| Attempt | Why it failed |
|---|---|
| `<img>` in a wrapper span for the icons | Broke ~20 assertions on the markup |
| `data-win98` on the `<svg>` | Broaks assertions anchored on the attribute list |
| A class token (`win98-plus`) | Same |
| `next/image` for the icons | Undefined in the server-rendered tree the tests read; also injects preload links |
| `display: none` to hide the strokes | Takes the `<path>` out of the DOM |
| Version `0.21.0-win98.1` | Not a stable version to the parser; the release URL and the update check break |
| `npm run build` (webpack) | Out of heap |
| `Start-Process` with output redirection | Waits for the server, which never exits |
| `cmd /c start` to detach it | The quoting is wrong and the child dies with the shell |
| `Register-ScheduledTask` and assuming it is enabled | It can come up disabled; nothing restarts the service |
| Making `auto` resolve to the default theme | It breaks the e2e's meaning of "auto" and the system preference stops being followed |
| An accent colour checked only against the panel | It also has to clear AA on the hover and selection grounds, which are darker; `#0000d0` was 4.20:1 on the hover ground |

## 12. The scheduled tasks

Two tasks run this build, and both need checking after they are created
or changed:

| Task | When |
| --- | --- |
| `PiWeb-Win98-AutoStart` | At logon |
| `PiWeb-Win98-Guard` | Every ten minutes |

**A task registered with `Register-ScheduledTask` can come up disabled**,
and the symptom is silent: the service is up now, and nothing restarts it
after a crash or a reboot.

```powershell
Get-ScheduledTask | Where-Object TaskName -like 'PiWeb*' |
  Select-Object TaskName, @{n='Enabled';e={$_.Settings.Enabled}}
```

Register them the way the stock tasks are registered, or the difference
will bite:

```powershell
$principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Highest
$settings  = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew
```

`RunLevel: Limited` and the default `DisallowStartIfOnBatteries` are both
wrong for a task that has to keep a service alive on a laptop.

**Registering a task needs an elevated shell.** A non-elevated
`Register-ScheduledTask` fails with `Access is denied`, so the tasks
cannot be repaired from an ordinary session.
`P:\Github\Tool\scripts\register-piweb-tasks.ps1` puts both builds' tasks
back and checks that they came up enabled.

**They can be removed from outside.** A cleanup that runs with
administrative rights will remove them, and nothing in the repository
notices — the service is simply never restarted again. Check them after
anything that touches the machine's scheduled tasks.

