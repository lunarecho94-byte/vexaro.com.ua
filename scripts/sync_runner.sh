#!/bin/bash
# ==============================================================================
# VEXARO — local sync is DISABLED (2026-12-12).
# Catalog sync and Telegram autoposting now run in GitHub Actions every 20 minutes:
#   .github/workflows/catalog-sync.yml -> scripts/cloud_sync.sh
# This stub stays so the old launchd job / sync_daemon.sh on the Mac exit harmlessly.
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
echo "[$(date '+%Y-%m-%d %H:%M:%S')] Local sync disabled: it runs in GitHub Actions now." >> "$SCRIPT_DIR/sync.log"
exit 0
