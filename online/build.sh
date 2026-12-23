set -e
node_modules/.bin/esbuild "$1" --loader:.sql=text --bundle --format=esm --platform=node --target=node24 --external:pg-native --banner:js="import {createRequire} from 'node:module'; const require=createRequire(import.meta.url);" --outfile=out/index.mjs
cd out
zip -q -r -FS ../../online.zip .
