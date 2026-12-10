#!/bin/sh
set -eu
cd "$(dirname "$0")"

# Never patch or compile a symlink into a shared checkout.
for package in sipyco-js artiq-js artiq-web; do
  if [ ! -d "node_modules/$package" ] || [ -L "node_modules/$package" ]; then
    echo "Expected an installed copy of $package; check install-links=true." >&2
    exit 1
  fi
done

apply_patch() {
  package="$1"
  patch="playground/patches/$2"
  destination="playground/node_modules/$package"

  if git -C .. apply --reverse --check -p2 \
    --directory="$destination" "$patch" 2>/dev/null; then
    echo "$package: already patched"
  else
    git -C .. apply -p2 --directory="$destination" "$patch"
    echo "$package: patched"
  fi
}

# Unwind dependent patches before checking their baselines.
destination="playground/node_modules/artiq-web"

for name in artiq-web-repository-controls artiq-web-ccb artiq-web-workspaces; do
  patch="playground/patches/$name.patch"

  if git -C .. apply --reverse --check -p2 \
    --directory="$destination" "$patch" 2>/dev/null; then
    git -C .. apply --reverse -p2 \
      --directory="$destination" "$patch"
  fi
done

apply_patch sipyco-js sipyco-transport.patch
apply_patch artiq-web artiq-web-shell.patch
apply_patch artiq-web artiq-web-workspaces.patch
apply_patch artiq-web artiq-web-repository.patch
apply_patch artiq-web artiq-web-repository-controls.patch
apply_patch artiq-web artiq-web-ccb.patch

./node_modules/.bin/tsc -p node_modules/sipyco-js/tsconfig.json
./node_modules/.bin/tsc -p node_modules/artiq-js/tsconfig.json

if [ ! -f ../artiq-webmaster/public/runtime.bin ]; then
  echo
  echo "ARTIQ runtime is missing. Run: npm run runtime"
  echo "Requires Nix and ARM build support; a cold build can be substantial."
fi
