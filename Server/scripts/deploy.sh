#!/bin/bash
# Uploads the server and the answer engine it imports (no build step: Node 24 runs the TypeScript directly) to the
# droplet and (re)starts it under PM2 from the new directory. Keeps the 3 latest deploys.
# Layout: $DIR/Server/src (the server) and $DIR/Engine (src + its one runtime dependency, PDFium as WebAssembly,
# installed on the droplet from the lockfile with install scripts off).
set -euo pipefail
cd "$(dirname "$0")/.."

SERVER="${DEPLOY_USER:-deploy}@${DEPLOY_HOST:-167.71.143.97}"
BASE=/var/www/ackshually
ENV_FILE="${ACKSHUALLY_ENV_FILE:-/home/deploy/secrets/ackshually-server.env}"
NAME=ackshually-server
PORT=3002
timestamp=$(date +%s)
DIR="$BASE/server-$timestamp"

# Node >= 24 (type stripping, node:sqlite) and an env file with the secrets; data lives outside deploy directories.
ssh "$SERVER" bash -s -- "$ENV_FILE" <<'CHECK'
set -euo pipefail
env_file=$1
node -e 'if (Number(process.versions.node.split(".")[0]) < 24) { console.error(`Node ${process.version} is too old: need >= 24`); process.exit(1) }'
[ -f "$env_file" ] || { echo "Env file $env_file not found (see Server/.env.example)" >&2; exit 1; }
for v in ANTHROPIC_API_KEY; do
  grep -qE "^$v=." "$env_file" || { echo "$v is not set in $env_file" >&2; exit 1; }
done
# Find Online runs on Opus in production only (owner's rule, 2026-12-02); the code's default is Sonnet. An env file
# that already names a search model is left alone.
if ! grep -qE "^SEARCH_MODEL=" "$env_file"; then
  printf '\n# Find Online in production (scripts/deploy.sh)\nSEARCH_MODEL=claude-opus-5-5\n' >> "$env_file"
  echo "Added SEARCH_MODEL=claude-opus-5-5 to $env_file"
fi
# Big rulebooks are shrunk with MuPDF (src/shrink.ts); without it they're kept as they come.
if ! (mutool clean 2>&1 || true) | grep -q subsample-dpi; then
  echo "Warning: no mutool with image subsampling: big rulebooks won't be shrunk (Server/scripts/install-mupdf.sh)" >&2
fi
CHECK

ssh "$SERVER" "mkdir -p $DIR/Server $DIR/Engine $BASE/data"
scp -rq src scripts package.json "$SERVER:$DIR/Server/"
scp -rq ../Engine/src ../Engine/package.json ../Engine/package-lock.json "$SERVER:$DIR/Engine/"
ssh "$SERVER" "cd $DIR/Engine && npm ci --omit=dev --ignore-scripts --no-audit --no-fund --loglevel=error"
ssh "$SERVER" "ln -s $ENV_FILE $DIR/Server/.env && ln -sfn $DIR/Server $BASE/server"

# PORT and DATA_FOLDER are set here; node --env-file never overrides variables already in the environment.
ssh "$SERVER" "pm2 delete $NAME >/dev/null 2>&1 || true; cd $DIR/Server && \
  PORT=$PORT DATA_FOLDER=$BASE/data NODE_ENV=production pm2 start src/main.ts --name $NAME --interpreter node \
    --node-args='--env-file=$DIR/Server/.env --disable-warning=ExperimentalWarning' && pm2 save"
ssh "$SERVER" "sleep 2 && pm2 logs $NAME --lines 10 --nostream && curl -fsS -o /dev/null -w 'Health check: HTTP %{http_code}\n' http://127.0.0.1:$PORT/health"

ssh "$SERVER" "cd $BASE && ls -d server-[0-9]* | sort -t- -k2 -n | head -n -3 | xargs -r -t rm -rf --"
