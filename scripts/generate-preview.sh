#!/bin/bash
# Generate preview thumbnails for pagoda gardens.
# Usage: ./scripts/generate-preview.sh [collection] [garden-id]
# Example: ./scripts/generate-preview.sh new-four snow-crane-retreat

set -e
cd "$(dirname "$0")/.."

COLLECTION="${1:-new-four}"
GARDEN="${2:-}"

if [ -z "$GARDEN" ]; then
    python3 scripts/generate-preview.py --collection "$COLLECTION"
else
    python3 scripts/generate-preview.py --collection "$COLLECTION" --garden "$GARDEN"
fi
