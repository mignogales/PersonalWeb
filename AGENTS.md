# AGENTS.md — PersonalWeb

## Deployment & Historical Versions
- Repo: `https://github.com/mignogales/PersonalWeb` — pushing to `main` triggers Cloudflare production deployment (`mainpersonalweb`). Follow `publication/README.md` and `publication/public-files.txt`.
- **Cloudflare preview URL pattern:** `https://<first8>-mainpersonalweb.miguelnogales-92b.workers.dev` (directory indexes like `/apps/gardens/` may be needed instead of `/apps/gardens/index.html`).
- **Known versions (from `project_memory.md` / records):**
  - Current production (2026-12-27): `f0ad3aab-710f-4016-a078-2300b0566ce9` (`96d81f4`), rollback `785c9b35-2d41-4031-bbf2-6e232493b50b` (`4900166`).
  - Historical Nov 5 release: `dd085d37-05e3-4306-969f-7f5f1c828149` — its exact `apps/gardens/` HTML/JS/catalogs live in that Cloudflare version, **not** in git. Check the preview URL directly before searching local worktrees/history.
- Do not read `.wrangler/config/default.toml` or extract OAuth tokens. Use `wrangler` directly or ask the user.

## Pagoda Gardens (`apps/detailed-gardens/` & `apps/gardens/`)
- Live page: `personal.miguelnogales.com/apps/gardens/`
- Directories: `vision-trial/` (first 4), `new-four/` (new 4), `flash/` (8 Qwen Flash pagodas, untouched since `ce17b17`, 2026-12-27), `nano/` (8 Mistral 5 Nano pagodas).
- **Nano set naming (avoid mix-ups):**
  - **Set A (standard names, added `ce17b17` Dec 27):** `jade-cloud-monastery`, `moonwater-pavilion`, `ember-maple-sanctuary`, `wisteria-cascade`, `snow-crane-retreat`, `amber-dune-temple`, `obsidian-rain-sanctuary`, `coral-tide-pavilion`.
  - **Set B (new names, added `88fed62`/`043f286` Dec 29):** `jade-terrace-pagoda`, `saffron-oasis-court`, `bamboo-whisper-terrace`, `moon-gate-jasmine-court`, `indigo-lotus-sanctum`, `golden-ginkgo-court`, `velvet-moss-amphitheater`, `silver-birch-bothy`.
- Detail standard (Three.js r180, InstancedMesh, `roofHeight(u,v,base)`): 3-tier stepped dougong brackets, 6 concentric roof tile rings `[0.85, 0.70, 0.55, 0.40, 0.25, 0.10]` (8 segments/side), gold trim, corner spheres, radial ribs.
- Alternate working copy: `Documents/Codex/2026-10-26/can/work/site/public/apps/detailed-gardens/`.

## Preview/Thumbnail Generation
- Script: `scripts/generate-preview.py` — generates PNG thumbnails (960x640) for pagoda gardens.
- Requirements: `pip install playwright && playwright install chromium`
- Usage:
  - All gardens in a collection: `python3 scripts/generate-preview.py --collection new-four`
  - Single garden: `python3 scripts/generate-preview.py --collection new-four --garden snow-crane-retreat`
  - Collections: `new-four`, `vision-trial`, `nano`, `flash`
- Output: `apps/gardens/previews/<collection>/<garden-id>.png`
- The script starts a temporary HTTP server, loads each garden via the individual viewer URL (`?individual=1&preview=1&embed=1&manifest=...&garden=...`), waits for Three.js to render, and captures a screenshot.
- After generating, update `apps/gardens/catalog.json` thumbnail references if paths changed, then commit and push.

## Off-limits & Context
- Read `project_memory.md` first (current state & evidence pointers); keep it short (150–250 words) and store detail in `memory/records/`.
- Leave unrelated local changes, secrets, private CV, and AIside transcripts untouched outside releases.
- Japanese trainer Mimi belongs to `japan-ear` (`~/Documents/Codex/2026-12-13/im`); preserve Pi routes `/mimi/` and `/mimi/v1`.
