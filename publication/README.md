# PersonalWeb release

The production Worker `mainpersonalweb` serves the website, including the Gardens collections, Inkcheck and GPU League. Pushes to `main` trigger Cloudflare Builds. Use this checkout as the source for site changes. The Pi services and their databases have separate lifecycles.

## Editing the site

- Change files in their usual locations. Add new public assets to `publication/public-files.txt` by exact relative path. Keep it sorted. Remove obsolete entries together with their files.
- Keep secrets, notes, private CVs, model runs, transcripts and development files outside the list. Only the reviewed public meeting briefs belong in `aiside/meetings/`.
- Wrangler runs `node scripts/build-public.mjs`, which generates a fresh `dist/site` from the allowlist. The old root asset exclusions are no longer the publication boundary. Never set the assets directory to the project root.
- PDFs stay out of Git. The build checks the ten previously published documents against `published-pdfs.json`. Clean builds fetch missing PDFs from the public site or the pre-migration version and fail on mismatches. New PDFs need public hosting and an approved SHA-256 entry before a clean build.
- The homepage contains one static Inkcheck link. Retain the CSP rules in `_headers` for Inkcheck and the Nano scenes. Keep the two D1 bindings, rate limits and Worker-first paths in `wrangler.jsonc`. GPU League requires the office grant. Its routes and views are in `src/gpu-league*.js`. Leave `keep_names` disabled because Rosa embeds browser functions from the compiled bundle.

## Verification

Run this from a clean checkout with Node 22.13+ and Wrangler 4. Collect the active version ID with `wrangler deployments status` before publishing.

```sh
node --test tests/*.test.mjs
wrangler deploy --dry-run --outdir dist/bundle
WORKER_BUNDLE="$PWD/dist/bundle/worker.js" VOCABULARY_WORKER="$PWD/dist/bundle/worker.js" node --test tests/release.test.mjs tests/vocabulary.test.mjs
```

For changes affecting routes or bindings, upload an inactive version with `wrangler versions upload`. Check its version URL first. After pushing, verify the live Worker, homepage, affected pages, sign-in redirects and public asset hashes. Roll back to a recorded known-good version with `wrangler versions deploy <version-id>@100%` if needed. Avoid rolling back across the migration without also restoring the four original zone routes recorded in the local release notes.
