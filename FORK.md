# This repository — fork notes

`djcristi/nbt-aacp` is a **fork of [valinet/nbt-aacp](https://github.com/valinet/nbt-aacp)**, `main` at
`94fa753f` (release `v2026.12.28.182-94fa753f`). It keeps the upstream history and the upstream
`.github/workflows/build.yml`; changes made here live as commits on top of `main`.

## Branches

| Branch | Based on | What is in it |
|---|---|---|
| `main` | `valinet/nbt-aacp` `main` `94fa753f` | the nbt-aacp source tree (C/C++ QNX: `src/`, `scripts/`, `installer/`) + this fork's commits (e.g. this file, patches ported from other forks) |
| `apps-main` | `Kammelleon/myNBT-iD4-Apps` `main` `3002883` + `766d3ed` ("ci: retry macOS builds when GitHub assigns no runner") | the myNBT iD4 Apps project tree (`apps/`, `manager/`, `platform/`). Full Kammelleon history is preserved; new apps commits go on top of it |
| `apps-macos-port` | `apps-main` work branch `0a774ab` ("ci: retry macOS builds…") | Apps Manager for macOS (9 commits ahead of Kammelleon `main` `3002883` / 5 behind), work in `work/notes/415-apps-manager-macos-fork.md` |
| tag `apps-before-nbt` | `766d3ed` | snapshot of the apps `main` before the branch move |

`main` and the `apps-*` branches hold **two different projects** (nbt-aacp vs myNBT-iD4-Apps) and are never
merged; they only share a GitHub fork network:
`JayJay3071/nbt-android-auto` → `valinet/nbt-aacp` → `Kammelleon/myNBT-iD4-Apps`.

## Why the branches look like this

GitHub allows one fork per account per fork network. The earlier `djcristi/myNBT-iD4-Apps` fork (fork of
Kammelleon) was replaced by this fork of `valinet/nbt-aacp`; its branches were moved here unchanged
(`apps-main`, `apps-macos-port`, tag `apps-before-nbt`). Backup of the old refs:
`backup-apps-fork-2026-12-28.bundle` (local, outside the repository).

## Building

Same as upstream: `docs/DEVELOPMENT.md` — Windows host with QNX SDP 6.5.0, `python scripts/build_all.py`;
CI in `.github/workflows/build.yml` (GitHub-hosted `windows-latest`). This fork needs its own private
`local.7z` (QNX toolchain + licence + `hmi-libs` from the car) in repository secrets; the files are not
committed here.

## Releases and tags (shared repo: nbt + apps)

The repository hosts two projects in different branches, so tags and releases share one list:

| Project | Branch | Tag / release | Notes |
|---|---|---|---|
| nbt-aacp (this fork) | `main` | upstream scheme `v<date>.<run>-<sha8>` (e.g. `v2026.12.29.183-...`) | `build.yml` publishes them as **pre-releases only**. Never promote one to "Latest" or make it a stable release here. |
| myNBT-iD4-Apps | `apps-macos-port` (CI `macos-manager.yml` publishes `vX.Y.Z`) and `apps-main` (base, no publish) | **Kammelleon scheme `v1.3.x`** / `v1.3.4`, `v1.3.5`... | The Apps updater reads `/releases/latest` and accepts only exact `vX.Y.Z` tags, so keep the NBT releases as pre-releases (they are ignored by it). |

Secrets: NBT uses `VM_ARCHIVE_URL` + `RES_7Z_PASSWORD`; the Apps workflow uses only the default `GITHUB_TOKEN` (`contents: write`). Do not mix them.
Branches: `main` = nbt-aacp only; `apps-macos-port` = Apps Manager for macOS work + its releases; `apps-main` = Kammelleon base (sync deliberately, no publish). Cross-touches: only this doc and the retry workflow (`macos-manager-retry.yml`) live on `main` outside the nbt tree.
