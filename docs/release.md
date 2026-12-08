# Release Checklist

This repo publishes two artifacts for each release:

- **GitHub Release**: `Faixiang/pi-web`, with a tarball and a zip of the built
  app, produced by GitHub Actions (`.github/workflows/publish.yml`) when a `v*`
  tag is pushed
- **Docker image**: `ghcr.io/Faixiang/pi-web`, tagged `<version>`, `<major>.<minor>`
  and `latest`, published by the same workflow on the same tag (see
  [docker.md](./docker.md))

**It is not on npm.** The package is named `pi-web-win98` and marked
`private`, so it cannot be published to a registry, and the update check
reads this repository's releases instead. There is no npm token, no trusted
publisher and nothing to rotate.

> The upstream project publishes to npm under its own name; this build does
> not, and never should — see [Relationship to upstream](../README.md).

Use this checklist from a clean `main` checkout.

## 0. One-time Setup

Nothing to configure for npm. The GitHub Release needs no secret: the
workflow uses the repository's built-in `GITHUB_TOKEN`.

For the Docker image, make sure the repository's packages can be written by
its Actions (Settings → Actions → General → Workflow permissions → Read and
write permissions).

## 1. Preflight

```bash
git fetch origin
git status --short --branch
git log --oneline --decorate -5
git rev-list --left-right --count main...origin/main
gh auth status
node -e "const p=require('./package.json'); console.log(p.name, p.version)"
gh run list --branch main --workflow ci.yml --limit 1
```

Expected:

- `git status` is clean: `npm version` refuses a dirty tree.
- `main` and `origin/main` are aligned (`0	0`), and every commit meant for
  this release is on `origin/main`. A commit merged only locally has had no
  CI run: push `main` first and wait for CI.
- GitHub is authenticated as an account that can push and create releases.
- CI on the commit you are releasing passed. The publish workflow only
  builds; it does not lint or test.

Nothing is built locally, so a running dev server on 30141 is safe, and a
local `.next/server/route-cache/` cannot leak into the release: CI builds
from a fresh checkout.

Before bumping, confirm the next version is free (replace `<version>`):

```bash
git ls-remote --tags origin v<version>                                            # expect empty
gh release view v<version>                                                        # expect not found
```

## 2. Bump, Commit and Tag

Patch release:

```bash
npm run release
```

The release script runs:

```bash
npm version patch -m "Release v%s"
```

It bumps `package.json` and `package-lock.json`, commits them as
`Release v<version>`, and creates the annotated tag `v<version>`. Nothing
leaves your machine yet.

For a minor (or major) release, name the bump yourself:

```bash
npm version minor -m "Release v%s"
```

Choosing the bump: look at `git log --oneline v<previous>..HEAD`. A batch of
`feat:` commits (new UI, new commands, new settings) is a minor; only fixes
and small adjustments is a patch. Decide before pushing, since a published
version cannot be reused.

Check the result before pushing:

```bash
git show --stat HEAD
git tag --points-at HEAD
```

## 3. Push: CI Builds the Release and the Image

```bash
git push origin main v<version>
```

Push the release tag by name. Do not use `git push --tags`: the local
checkout holds tags fetched from contributor forks that are not on origin,
and `--tags` publishes them.

The tag starts the Release workflow (`publish.yml`). Its `check-tag` job
fails the run at once if the tag is not `v` + the `package.json` version;
after it, two jobs run side by side:

- `release` builds with turbopack, packs the app without the build cache,
  and attaches a tarball and a zip to the GitHub Release.
- `container` builds `linux/amd64` and `linux/arm64` images and pushes them
  to GHCR. The arm64 half runs under QEMU and takes the longest.

Follow it:

```bash
gh run list --workflow publish.yml --limit 1
gh run watch <run-id> --exit-status
```

The same push to `main` also redeploys the demo (`demo-pages.yml`), since
the release commit changes `package.json`.

Notes:

- `gh run watch` can return a non-zero exit while the run is still going.
  Check `gh run view <run-id>` before treating it as a failure.

- The Release notes are generated from the commits by the workflow
  (`generate_release_notes`). Edit them on the Release page if they need
  more than a list.

### The workflow failed

- A passing cause (a GitHub outage): `gh run rerun <run-id>`.
- A code or config fix: land it on `main`, then move the tag to the fixed
  commit and push it again:

```bash
git tag -d v<version>
git push origin :refs/tags/v<version>
git tag -a v<version> -m "Release v<version>"
git push origin main v<version>
```

### Pushed the tag too early

If the tag went out before the release was ready, cancel the run:

```bash
gh run cancel <run-id>
```

Then either move the tag once the fix is on `main`, as above, or release the
next patch instead. The second leaves an unpublished `v<version>` tag on
origin: base the next release notes on the last version that was released,
and say there that the skipped tag was never released.

## 4. Install It

The release carries the built app. To run it:

```bash
tar xzf pi-web-win98-v<version>.tar.gz
cd package
npm ci --omit=dev
node bin/pi-web.js
```

On the machine that runs it every day, the install is a directory and the
guardian:

```
P:\Github\Tool\pi-web-win98\          the built app
P:\Github\Tool\scripts\deploy-piweb-win98.ps1    build and install it
P:\Github\Tool\scripts\start-piweb-win98.ps1    start it, and keep it up
```

Two scheduled tasks use the second script: `PiWeb-Win98-AutoStart` at
logon, and `PiWeb-Win98-Guard` every ten minutes. **Check that both are
enabled** — a task registered with `Register-ScheduledTask` can come up
disabled, and the symptom is silent: the service is up now and nothing
restarts it.

See [agents/toolbox.md](./agents/toolbox.md) §7 for the details.

## 5. Update the Running Copy

```bash
cd /u/WindowsXPPI-Web
git fetch origin
git rebase upstream/main      # if the upstream has moved
git pull origin main
powershell -NoProfile -ExecutionPolicy Bypass `
  -File "P:\Github\Tool\scripts\deploy-piweb-win98.ps1"
```

The deploy script copies the build into the install directory and restarts
the service. Without `-NoBuild` it also runs the build, which takes a long
time.

## 6. Release Notes

The workflow generates them from the commits. The upstream's format, kept
here for the same purpose:

### 中文

#### 新增

#### 修复

#### 改进

#### 内部调整

### English

#### Added

#### Fixed

#### Improved

#### Internal
