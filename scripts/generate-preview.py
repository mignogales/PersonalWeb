#!/usr/bin/env python3
"""
Generate preview/thumbnail images for pagoda garden scenes.

Usage:
    python3 scripts/generate-preview.py [--collection qwen3.8-27b|qwen3.8-flash|nano] [--garden <id>] [--output <dir>]

Requirements:
    pip install playwright
    playwright install chromium

The script:
1. Starts a local HTTP server serving the repo
2. For each garden in the specified collection, navigates to the individual viewer URL
3. Waits for the Three.js scene to render
4. Captures a screenshot at 960x640 (matching catalog thumbnail dimensions)
5. Saves to apps/gardens/previews/<collection>/<preview-id>.png

Examples:
    # Generate previews for all Qwen 3.8 27B pagodas
    python3 scripts/generate-preview.py --collection qwen3.8-27b

    # Generate preview for a specific garden
    python3 scripts/generate-preview.py --collection qwen3.8-27b --garden snow-crane-retreat

    # Generate with custom output directory
    python3 scripts/generate-preview.py --collection nano --output /tmp/previews
"""

import argparse
import asyncio
import json
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import threading

try:
    from playwright.async_api import async_playwright
except ImportError:
    print("Error: playwright is not installed. Run: pip install playwright && playwright install chromium")
    sys.exit(1)

ROOT = Path(__file__).resolve().parents[1]
GARDENS_DIR = ROOT / "apps" / "gardens"
DETAILED_DIR = ROOT / "apps" / "detailed-gardens"
PREVIEWS_DIR = GARDENS_DIR / "previews"

# Standard thumbnail dimensions (matches catalog.json img width/height)
THUMBNAIL_WIDTH = 960
THUMBNAIL_HEIGHT = 640

# Render wait time (ms) - Three.js scenes need time to initialize
RENDER_WAIT_MS = 5000


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        super().end_headers()


async def capture_preview(browser, base_url: str, collection: str, garden_id: str, output_path: Path):
    """Capture a single garden preview."""
    manifest_path = f"/apps/detailed-gardens/{collection}/manifest.json"
    viewer_url = (
        f"{base_url}/apps/detailed-gardens/"
        f"?individual=1&preview=1&embed=1"
        f"&manifest={manifest_path}"
        f"&garden={garden_id}"
    )

    page = await browser.new_page(viewport={"width": THUMBNAIL_WIDTH, "height": THUMBNAIL_HEIGHT})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))

    try:
        await page.goto(viewer_url, wait_until="networkidle")

        # Wait for the scene to be ready (status shows "Ready")
        await page.wait_for_function(
            "document.querySelector('#status')?.textContent.includes('Ready')",
            timeout=30000
        )

        # Extra wait for Three.js to finish rendering frames
        await page.wait_for_timeout(RENDER_WAIT_MS)

        # Check for errors
        if errors:
            raise RuntimeError(f"Page errors: {errors}")

        output_path.parent.mkdir(parents=True, exist_ok=True)
        await page.screenshot(path=str(output_path))
        print(f"  ✓ {garden_id} -> {output_path.relative_to(ROOT)}")
    finally:
        await page.close()


async def generate_previews(collection: str, garden_filter: str | None, output_dir: Path | None):
    """Generate previews for all gardens in a collection."""
    manifest_path = DETAILED_DIR / collection / "manifest.json"
    if not manifest_path.exists():
        print(f"Error: manifest not found: {manifest_path}")
        return 1

    with open(manifest_path) as f:
        manifest = json.load(f)

    gardens = manifest["parcels"]
    preview_prefix = {"qwen3.8-flash": "flash-", "nano": "nano-"}.get(collection, "")
    if garden_filter:
        gardens = [
            g for g in gardens
            if g["id"] == garden_filter
            or (
                preview_prefix
                and g["id"].startswith(preview_prefix)
                and g["id"][len(preview_prefix):] == garden_filter
            )
        ]
        if not gardens:
            print(f"Error: garden '{garden_filter}' not found in {collection}")
            return 1

    # Determine output directory
    if output_dir:
        target_dir = output_dir
    else:
        target_dir = PREVIEWS_DIR / collection
    target_dir.mkdir(parents=True, exist_ok=True)

    # Start HTTP server
    handler = partial(QuietHandler, directory=str(ROOT))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = server.server_port
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base_url = f"http://127.0.0.1:{port}"

    print(f"Serving on {base_url}")
    print(f"Generating {len(gardens)} preview(s) for collection '{collection}'...\n")

    try:
        async with async_playwright() as pw:
            browser = await pw.chromium.launch(
                headless=True,
                args=[
                    "--enable-unsafe-swiftshader",
                    "--use-angle=swiftshader",
                    "--disable-dev-shm-usage",
                ],
            )

            for garden in gardens:
                garden_id = garden["id"]
                preview_id = garden_id
                if preview_prefix and garden_id.startswith(preview_prefix):
                    preview_id = garden_id[len(preview_prefix):]
                output_path = target_dir / f"{preview_id}.png"
                try:
                    await capture_preview(browser, base_url, collection, garden_id, output_path)
                except Exception as e:
                    print(f"  ✗ {garden_id}: {e}")

            await browser.close()
    finally:
        server.shutdown()

    print(f"\nDone. Previews saved to {target_dir.relative_to(ROOT) if target_dir.is_relative_to(ROOT) else target_dir}")
    return 0


def main():
    parser = argparse.ArgumentParser(
        description="Generate preview/thumbnail images for pagoda garden scenes",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__
    )
    parser.add_argument(
        "--collection",
        choices=["qwen3.8-27b", "qwen3.8-flash", "nano"],
        default="qwen3.8-27b",
        help="Collection to generate previews for (default: qwen3.8-27b)"
    )
    parser.add_argument(
        "--garden",
        help="Generate preview for a specific garden ID only"
    )
    parser.add_argument(
        "--output",
        type=Path,
        help="Custom output directory (default: apps/gardens/previews/<collection>/)"
    )

    args = parser.parse_args()
    return asyncio.run(generate_previews(args.collection, args.garden, args.output))


if __name__ == "__main__":
    sys.exit(main())
