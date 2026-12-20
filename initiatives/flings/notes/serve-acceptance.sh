#!/usr/bin/env bash
# Start a disposable test server. Open the test pages in a managed browser.
set -euo pipefail
umask 077
notes="$(cd "$(dirname "$0")" && pwd -P)"
repo="$(git -C "$notes" rev-parse --show-toplevel)"
session="$(mktemp -d "${TMPDIR:-/tmp}/flings-acceptance.XXXXXXXX")"
trap 'rm -rf -- "$session"' EXIT
mkdir "$session/app" "$session/tools"

# Only committed files, without a developer database or secret.
git -C "$repo" archive HEAD:initiatives/flings/work/app | tar -x -C "$session/app"
git -C "$repo" archive HEAD package.json package-lock.json | tar -x -C "$session/tools"
(cd "$session/tools" && npm ci)
cd "$session/app"
npm ci
cp "$session/tools/node_modules/axe-core/axe.min.js" public/axe.min.js
cp "$notes/local-acceptance.js" public/local-acceptance.js
cat >public/acceptance.html <<'HTML'
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Flings local acceptance</title>
<style>body{font:15px system-ui;color:#17293e} pre{white-space:pre-wrap} iframe{border:1px solid #888}</style>
<h1>Flings local acceptance</h1>
<p id="phase">Waiting for test script…</p>
<pre id="report"></pre>
<iframe title="Local Flings fixture"></iframe>
<script src="/local-acceptance.js"></script>
</html>
HTML
node --input-type=module <<'JS'
import { writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
writeFileSync('.dev.vars', `FLINGS_MODE="local"
FLINGS_ORIGIN="http://localhost:5191"
FLINGS_SECRET="${randomBytes(48).toString('base64url')}"
`, { flag: 'wx', mode: 0o600 });
JS
export WRANGLER_SEND_METRICS=false BROWSER=none
node_modules/.bin/wrangler d1 migrations apply DB --local --config wrangler.local.jsonc
printf '%s\n' 'Use http://localhost:5191/acceptance and http://localhost:5191/acceptance?mode=retry'
node_modules/.bin/vinext dev --hostname localhost --port 5191
