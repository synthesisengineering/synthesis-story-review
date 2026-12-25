#!/bin/bash
set -euo pipefail
if [[ $# -ne 0 ]]; then
  echo "Usage: bash scripts/publish-site.sh" >&2
  echo "For a local build, run bash scripts/build-pages.sh EMPTY_OUTPUT_DIRECTORY." >&2
  exit 2
fi
SITE_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$SITE_ROOT"
stage="$(mktemp -d)"
bash scripts/build-pages.sh "$stage"
# Check the files we are about to upload. Never rebuild between this and the upload.
python3 -B scripts/check_tutorial.py "$stage/public"
cd "$stage"
"$SITE_ROOT/workers/email-in/node_modules/.bin/wrangler" pages deploy public --project-name=slopcheck --branch=main
