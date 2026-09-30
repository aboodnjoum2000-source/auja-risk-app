#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"
node scripts/setup.mjs
exec node --env-file-if-exists=.env server/index.ts
