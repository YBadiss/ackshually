#!/bin/bash
# Uploads the web version to the droplet, next to the server it calls, and (re)starts it under PM2. No build step: Node
# runs the TypeScript, and the scripts for browsers are made on first use. Keeps the 3 latest deploys.
set -euo pipefail
cd "$(dirname "$0")/.."

SERVER="${DEPLOY_USER:-ackshually}@${DEPLOY_HOST:-167.71.143.97}"
BASE=/var/www/ackshually
NAME=ackshually-web
PORT=3003
DIR="$BASE/web-$(date +%s)"

ssh "$SERVER" "mkdir -p $DIR/Web $DIR/design"
scp -rq app server.ts package.json package-lock.json tsconfig.json "$SERVER:$DIR/Web/"
scp -q ../design/tokens.css "$SERVER:$DIR/design/"
ssh "$SERVER" "cd $DIR/Web && npm ci --omit=dev --ignore-scripts --no-audit --no-fund --loglevel=error"

# It starts on a spare port first: a version that can't run never replaces the one that does.
ssh "$SERVER" bash -s -- "$DIR/Web" <<'TRY'
set -euo pipefail
cd "$1"
PORT=3013 NODE_ENV=production node --max-old-space-size=256 --import remix/node-tsx server.ts & pid=$!
trap 'kill $pid 2>/dev/null || true' EXIT
for _ in $(seq 30); do
  if curl -fsS -o /dev/null http://127.0.0.1:3013/sign-in 2>/dev/null; then echo "The new version answers"; exit 0; fi
  sleep 1
done
echo "The new version doesn't answer" >&2; exit 1
TRY

ssh "$SERVER" "pm2 delete $NAME >/dev/null 2>&1 || true; cd $DIR/Web && \
  PORT=$PORT TRUST_PROXY=1 NODE_ENV=production pm2 start server.ts --name $NAME --interpreter node \
    --node-args='--max-old-space-size=256 --import remix/node-tsx' && pm2 save"
ssh "$SERVER" "for _ in \$(seq 20); do curl -fsS -o /dev/null http://127.0.0.1:$PORT/sign-in 2>/dev/null && echo 'Up' && exit 0; sleep 1; done; pm2 logs $NAME --lines 30 --nostream; exit 1"

ssh "$SERVER" "cd $BASE && ls -d web-[0-9]* | sort -t- -k2 -n | head -n -3 | xargs -r -t rm -rf --"
