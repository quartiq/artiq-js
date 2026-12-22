#!/usr/bin/env bash
set -euo pipefail

master_host=localhost

if [[ "${1:-}" == "--master" ]]; then
  master_host="${2:?Missing hostname after --master}"
  shift 2
fi
if ! command -v nix >/dev/null; then
  echo "Nix is required. Run this in your usual ARTIQ environment." >&2
  exit 1
fi

comtools_source=$(
  nix --extra-experimental-features 'nix-command flakes' eval \
    --impure --raw --expr '
      (builtins.getFlake
        "git+https://git.m-labs.hk/M-Labs/artiq-comtools.git?ref=master"
      ).outPath
    '
)

exec nix --extra-experimental-features 'nix-command flakes' shell \
  "path:$comtools_source#artiq-comtools" \
  --command bash -c '
    targets=$1
    master=$2
    shift 2

    exec artiq_wsproxy \
      --allowed-targets <(
        awk -v host="$master" '"'"'
          /^localhost:/ { $0 = host substr($0, 10) }
          { print }
        '"'"' "$targets"
      ) \
      "$@"
  ' bash "$comtools_source/examples/wsproxy_targets.cfg" "$master_host" "$@"
