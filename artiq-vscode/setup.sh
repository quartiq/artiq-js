#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"

. "${NVM_DIR:-$HOME/.nvm}/nvm.sh" --no-use
nvm install

npm --prefix ../sipyco-js install
npm --prefix ../sipyco-js run format
npm --prefix ../sipyco-js run lint
npm --prefix ../sipyco-js run check
npm --prefix ../sipyco-js run build
npm --prefix ../sipyco-js test

npm --prefix ../artiq-js install
npm --prefix ../artiq-js run format
npm --prefix ../artiq-js run lint
npm --prefix ../artiq-js run check
npm --prefix ../artiq-js run build

npm install
npm run format
npm run lint
npm run check
npm run build

npm run build:tests
npm test
