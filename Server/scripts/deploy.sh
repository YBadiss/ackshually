#!/bin/bash
# Uploads the server and the answer engine it imports (no build step: Node 24 runs the TypeScript directly) to the
# droplet and (re)starts it under PM2 from the new directory. Keeps the 3 latest deploys.
# Layout: $DIR/Server/src (the server) and $DIR/Engine/src; both get their runtime dependencies (pg; PDFium and
# Tesseract as WebAssembly) installed on the droplet from their lockfiles, with install scripts off.
set -euo pipefail
cd "$(dirname "$0")/.."

SERVER="${DEPLOY_USER:-ackshually}@${DEPLOY_HOST:-167.71.143.97}"
BASE=/var/www/ackshually
ENV_FILE="${ACKSHUALLY_ENV_FILE:-/home/ackshually/secrets/ackshually-server.env}"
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
# Big rulebooks are shrunk with MuPDF (src/shrink.ts); without it they're kept as they come.
if ! (mutool clean 2>&1 || true) | grep -q subsample-dpi; then
  echo "Warning: no mutool with image subsampling: big rulebooks won't be shrunk (Server/scripts/install-mupdf.sh)" >&2
fi
CHECK

ssh "$SERVER" "mkdir -p $DIR/Server $DIR/Engine $BASE/data"
scp -rq src scripts package.json package-lock.json "$SERVER:$DIR/Server/"
scp -rq ../Engine/src ../Engine/package.json ../Engine/package-lock.json "$SERVER:$DIR/Engine/"
ssh "$SERVER" "for d in Server Engine; do (cd $DIR/\$d && npm ci --omit=dev --ignore-scripts --no-audit --no-fund --loglevel=error) || exit 1; done"
ssh "$SERVER" "ln -s $ENV_FILE $DIR/Server/.env && ln -sfn $DIR/Server $BASE/server"

# The secrets GitHub holds (the workflow's `env`) go into the env file; one that's empty or absent (a deploy by hand)
# leaves the file's own. They travel on stdin, never on a command line, and only their names are printed.
for v in DATABASE_URL RESEND_API_KEY EMAIL_FROM ADMIN_EMAILS SITE_URL APP_INSTALL_URL RESEND_WEBHOOK_SECRET REVIEW_EMAIL REVIEW_CODE BRAVE_API_KEY GOOGLE_TTS_API_KEY GEMINI_API_KEY; do
  if [ -n "${!v:-}" ]; then printf '%s=%s\n' "$v" "${!v}"; fi
done | ssh "$SERVER" "bash $DIR/Server/scripts/set-env.sh $ENV_FILE"

# PORT and DATA_FOLDER are set here; node --env-file never overrides variables already in the environment.
ssh "$SERVER" "pm2 delete $NAME >/dev/null 2>&1 || true; cd $DIR/Server && \
  PORT=$PORT DATA_FOLDER=$BASE/data NODE_ENV=production ALERTS=1 pm2 start src/main.ts --name $NAME --interpreter node \
    --node-args='--env-file=$DIR/Server/.env --disable-warning=ExperimentalWarning' && pm2 save"
ssh "$SERVER" "sleep 2 && pm2 logs $NAME --lines 10 --nostream && curl -fsS -o /dev/null -w 'Health check: HTTP %{http_code}\n' http://127.0.0.1:$PORT/health"

ssh "$SERVER" "cd $BASE && ls -d server-[0-9]* | sort -t- -k2 -n | head -n -3 | xargs -r -t rm -rf --"
