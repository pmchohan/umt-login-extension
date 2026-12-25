# Repository Agent Guide

This repository contains a shared-source browser extension for Chromium and Firefox.

## Docs Map

- `README.md`: setup, usage, privacy, and package-building instructions.
- `shared/`: canonical background, content-script, and popup sources.
- `chromium/`: Chromium manifest and generated extension files.
- `firefox/`: Firefox manifest and generated extension files.
- `scripts/`: source synchronization and ZIP packaging commands.
- `builds/`: generated, gitignored browser ZIPs.
- There is no separate `docs/` tree; keep concise project guidance in the root README.

## Docs Rules

- Keep `README.md` accurate when build commands, package paths, user-facing behavior, or data handling change.
- Keep instructions concise and task-oriented; do not duplicate this file in other directories.
- Keep this file standalone and free of Markdown links.

## Programming Conventions

- Edit shared behavior in `shared/`; do not hand-edit generated copies in `chromium/` or `firefox/`.
- After shared-source changes, run `node scripts/build-extensions.mjs` or the end-to-end `node scripts/build-zips.mjs`.
- Keep browser-specific settings in each package's manifest. Firefox data-collection declarations belong only in `firefox/manifest.json`.
- Keep Firefox data declarations aligned with actual data flows. The legacy Firefox consent fallback is stored locally and enforced before autofill or OCR.
- Portal credentials require a student ID and portal password; LMS credentials require a student ID and LMS password or the shared-password option. OCR requires a Groq API key. Activation requires at least one complete mode.
- Credentials and API keys must not appear in logs. CAPTCHA images and the Groq API key are sent to Groq only when OCR runs.
- Keep content-script changes scoped to the configured UMT login pages and preserve the matching URL rules in both manifests.
- Validate JavaScript with `node --check`, parse changed manifests as JSON, and run `npx -y web-ext lint --source-dir firefox` for Firefox package changes.
