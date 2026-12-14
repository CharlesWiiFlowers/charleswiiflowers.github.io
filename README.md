# Cosmic Place

Personal portfolio and integrated editorial system for Carlos "Flowers" (`charleswiiflowers.github.io`), built with Vite, React, and TypeScript for static hosting on GitHub Pages.

## Architecture Overview

Cosmic Place combines three connected sections under a shared visual identity and navigation:

- **Portfolio (`/`)**: Hero profile, selected projects, about section, toolkit, current explorations, and social links driven by `src/assets/data.json`.
- **Knowledge Base (`/knowledge-base`, `/knowledge-base/:slug`)**: Public technical and educational publishing space backed by Git-versioned Markdown files with YAML frontmatter in `src/content/knowledge-base/`. Compiled at build time with `marked`, `highlight.js`, and `DOMPurify` — no database or backend required.
- **Mission Log (`/mission-log`)**: Private-first personal field journal split into two distinct views:
  - **Published Field Notes** (public): Reads exclusively from `src/data/published-mission-log.json`, containing only explicitly approved and committed entries.
  - **Local Private Workspace** (`/mission-log?view=local`): Stores private entries locally in the browser using **IndexedDB** (`cosmic-place-mission-log`). Private entries are never bundled into production builds or public JSON files.

## Knowledge Base Authoring

1. Create a new Markdown file in `src/content/knowledge-base/<slug>.md` (or export a starter draft from any Mission Log entry via **Create KB draft (.md)**).
2. Add YAML frontmatter at the top:

```markdown
---
title: "Your Article Title"
description: "Short summary shown in listings and previews."
date: "2026-12-14"
category: "Technical Article"
tags: [robotics, local-first]
draft: false
---

Write standard GitHub-flavored Markdown with fenced code blocks for syntax highlighting.
```

Default categories are `Technical Article`, `Tutorial & Guide`, `Experiment`, `Research Note`, and `Resource & Reference` (custom categories also work automatically). Files with `draft: true` are excluded from public listings.

## Mission Log Storage Model & Privacy Limitations

- Private Mission Log entries live strictly in your browser's **IndexedDB** (`entries` and `meta` object stores).
- Each entry preserves its `originalText` (manual edits append the previous text to `originalTextHistory`; AI enrichment never modifies `originalText`).
- Classifications (`Idea`, `Observation`, `Experiment`, `Experience`, `Reflection`, `Discovery`, `Other`) and tags can be extended directly from the UI without code changes.
- **Important privacy & durability limitations**:
  - Browser-local storage is **not** an authenticated cloud account and does **not** sync across devices or browsers.
  - Anyone with physical or OS-level access to your unlocked browser profile can view local entries.
  - **Clearing browser site data, uninstalling the browser, or using private/incognito windows without exporting a JSON backup will permanently destroy your private Mission Log records.**

## Backup & Restore

Open **Mission Log → Local Private Workspace → Backup & Restore**:

- **Export JSON backup**: Downloads a versioned JSON file (`cosmic-place-mission-log-backup-YYYY-MM-DD.json`) preserving entry IDs, timestamps, classifications, custom classifications, tags, original text, revision history, and AI metadata.
- **Import backup JSON**: Validates the JSON schema before modifying IndexedDB, reports new vs. conflicting IDs, and lets you choose:
  - **Merge (keep existing on conflict)** — safest non-destructive default.
  - **Merge (overwrite matching IDs)**.
  - **Replace all local entries** — requires explicit destructive confirmation.

## Optional AI Provider Configuration

Mission Log works completely offline without AI. If you want optional title generation (only when an entry has no title), classification suggestions, summaries, and tag suggestions:

1. Open **Mission Log → Local Private Workspace → AI Settings (Optional)**.
2. Enter an OpenAI-compatible **API Base URL** (e.g. `https://api.openai.com/v1`, OpenRouter, or local Ollama at `http://localhost:11434/v1`), **Model**, and **API Key** (not required for localhost Ollama).
3. Choose key storage: **Session only** (`sessionStorage`, default) or **Browser `localStorage`**.
4. Requests are sent directly from your browser to the configured endpoint; no key is ever committed to the repository.

## Selective Publication Workflow

Because GitHub Pages is static hosting, the browser cannot write directly to Git. Publishing a Mission Log entry is an explicit, review-first step:

1. Open an entry in **Local Private Workspace** and click **Prepare for publication**.
2. Review and edit the public version (`publicDraft`). Editing the public version never alters your private `originalText`.
3. Check the explicit public-release confirmation and click **Export `published-mission-log.json`**. The exported artifact contains only previously published entries plus the newly approved entry — never other private entries or private metadata.
4. Replace `src/data/published-mission-log.json` in the repository, commit, and push to `main`.

To turn a Mission Log entry into a full Knowledge Base article instead, click **Create KB draft (.md)** to download a separate Markdown file with `draft: true` without altering or removing the Mission Log entry.

## Local Development & Testing

```bash
npm ci
npm run dev      # Start Vite dev server
npm test         # Run Vitest unit & integration suite
npm run lint     # Run ESLint
npm run build    # Type-check and build production bundle into dist/
```

## GitHub Pages Deployment

Deployment is automated by `.github/workflows/main.yml` on pushes to `main`:

- **Root user/org site (`https://charleswiiflowers.github.io/`)**: `npm run build` uses `base: "/"` by default and emits both `dist/index.html` and `dist/404.html` so direct navigation and page refreshes on routes like `/knowledge-base/<slug>` work on GitHub Pages.
- **Repository subpath deployment (e.g. `https://<user>.github.io/<repo>/`)**: Build with `VITE_BASE_PATH=/<repo>/ npm run build`. All local asset URLs and React Router `basename` resolve against `import.meta.env.BASE_URL`.

## Site Configuration

Site-level theme options live in `src/data/config.json`:

- `theme.default`: theme for first-time visitors, as `<family>-<mode>` (e.g. `christmas-system`, `original-dark`).
- `theme.families`: which theme families appear in the Theme menu, in order. Each one gets Dark, Light, and System options.
- `families.<id>`: per-family label, browser `theme-color`, background particles (`stars` or `snow`, label, icon, colors), and ambient easter eggs (`ambientObjects`, ids from `src/ambient/registry.ts`).
- `particles.enabledByDefault`: whether background particles start on (reduced-motion users still start with them off).

Palette tokens for each family are in `src/index.css` (`html[data-season="<id>"]`).
