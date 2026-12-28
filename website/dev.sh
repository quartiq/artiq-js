#!/usr/bin/env bash
set -euo pipefail

website_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
preview_dir=$(mktemp -d)
trap 'rm -rf "$preview_dir"' EXIT

npm --prefix "$website_dir/../artiq-web" run assets

ln -s "$website_dir"/* "$preview_dir/"
ln -s "$website_dir/../artiq-web/src/assets/artiq-web.svg" \
  "$preview_dir/artiq-web.svg"

python3 -m http.server "${1:-8000}" \
  --bind 127.0.0.1 \
  --directory "$preview_dir"
