# Auja shared web deployment

The active service is Neon Function `auja` on the main branch of Neon project `dawn-cell-95705280`. Node.js 24. Use the function invocation URL as the only permitted origin in app.ts. Postgres connection is supplied by the platform. No public map access.

From the repository root use Node 24 and Python 3.

```sh
npm install
npm run build
npm run typecheck
node tests/deploy.mjs
python3 online/prepare.py
npm ci --prefix online
mkdir -p online/out
cp -r dist online/out/
(cd online && bash build.sh app.ts)
```

Deploy online.zip to the same function with the Neon connector. Retain the existing auja_state database. Do not recreate the owner or insert any bootstrap secret on updates. Check /health, /api/auth/me and /api/data before signing in. Anonymous data requests must return 401. Exercise login, /api/status, map load and logout. Confirm that the release script matches the HTML.

The primary compressed snapshot is row 1. Writers acquire a Postgres row lock before reading, and update the revision before commit. Rows 2–15 hold rotating daily copies on days with writes. Monitor the 16 MiB compressed state guard and free quota. Mobile data stays separate. Never include secrets, local SQL files or private signing keys in the archive.
