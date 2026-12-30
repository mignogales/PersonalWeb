# AGENTS.md — PersonalWeb

## Pagoda Gardens (`apps/detailed-gardens/`)

8 Three.js nano pagoda scenes served at `personal.miguelnogales.com/apps/gardens/`.

### Files
- `vision-trial/`: jade-cloud-monastery.html, moonwater-pavilion.html, ember-maple-sanctuary.html, wisteria-cascade.html
- `new-four/`: snow-crane-retreat.html, amber-dune-temple.html, obsidian-rain-sanctuary.html, coral-tide-pavilion.html

### Detail standard (unified across all 8)
- **Brackets**: 3-tier stepped design (dougong) — widest at bottom, narrowest at top, stacked above the eave beam
- **Roof tile rows**: 6 concentric square rings per roof at fractions [0.85, 0.70, 0.55, 0.40, 0.25, 0.10], 8 segments per side
- **Roof edges**: gold trim, corner spheres, radial ribs
- **Colors**: intentionally distinct per garden theme (jade green, moonwater blue, ember red, wisteria purple, snow white, amber gold, obsidian dark, coral)

### Deployment
- Repo: `https://github.com/mignogales/PersonalWeb`
- Push to `main` triggers production deployment via Cloudflare
- Working copy also at `Documents/Codex/2026-10-26/can/work/site/public/apps/detailed-gardens/`

### Tech
Three.js r180, InstancedMesh for brackets/ribs/tiles, custom roof height function `roofHeight(u,v,base)`
