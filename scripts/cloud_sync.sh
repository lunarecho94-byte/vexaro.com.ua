#!/bin/bash
# ==============================================================================
# VEXARO — catalog sync + Telegram autopost, run by GitHub Actions every 20 min
# (.github/workflows/catalog-sync.yml). Replaces the launchd job on the owner's Mac.
#
# main branch      -> src/data/products.json, meta.json (a push redeploys the site on Railway)
# sync-state branch -> arrivals_state.json, telegram_posted.json (no redeploy)
# ==============================================================================
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_DIR"

export VEXARO_STATE_DIR="${VEXARO_STATE_DIR:-$PROJECT_DIR/.state}"
POST_LIMIT="${POST_LIMIT:-3}"
TS="$(TZ=Europe/Kyiv date '+%Y-%m-%d %H:%M:%S')"

git config user.name "VEXARO Sync Bot"
git config user.email "sync@vexaro.com.ua"

push_with_retry() {
    local dir="$1" branch="$2"
    for attempt in 1 2 3 4 5; do
        if git -C "$dir" push origin "HEAD:$branch"; then
            return 0
        fi
        echo "Push to $branch rejected (attempt $attempt), rebasing on latest..."
        git -C "$dir" pull --rebase origin "$branch"
        sleep $((attempt * 3))
    done
    echo "ERROR: could not push to $branch"
    return 1
}

echo "=== [$TS] VEXARO catalog sync ==="
python3 -u scripts/sync_catalog.py --download

if [ -n "$(git status --porcelain src/data/)" ]; then
    echo "Catalog changed, publishing to main (triggers Railway redeploy)..."
    git add src/data/products.json src/data/meta.json
    if [ -f src/data/supplier-index.json ]; then git add src/data/supplier-index.json; fi
    git commit -m "Auto-sync footwear catalog [$TS]"
    push_with_retry "$PROJECT_DIR" main
else
    echo "No catalog changes."
fi

echo "=== Telegram autopost (limit $POST_LIMIT) ==="
python3 -u scripts/post_to_telegram.py "$POST_LIMIT" || echo "WARNING: Telegram autopost failed"

# Persist state on the sync-state branch, even if posting failed half-way
git -C "$VEXARO_STATE_DIR" config user.name "VEXARO Sync Bot"
git -C "$VEXARO_STATE_DIR" config user.email "sync@vexaro.com.ua"
git -C "$VEXARO_STATE_DIR" add -A
if ! git -C "$VEXARO_STATE_DIR" diff --cached --quiet; then
    git -C "$VEXARO_STATE_DIR" commit -m "sync state [$TS]"
    push_with_retry "$VEXARO_STATE_DIR" sync-state
fi

echo "=== Done ==="
