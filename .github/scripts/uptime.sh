#!/usr/bin/env bash
# What's wrong with ackshually.app, seen from outside: one line per problem, nothing when all is well.
# The lines end up in a public issue: no addresses of people, no answers from the server.
set -uo pipefail

SITE=${SITE:-https://ackshually.app}
OLD=${OLD:-https://ackshually.badyass.xyz}
TRIES=${TRIES:-3}
WAIT=${WAIT:-30}

# page <what> <url> <text it must have>
page() {
  local code body
  body=$(mktemp)
  code=$(curl -sS --max-time 20 -o "$body" -w '%{http_code}' "$2" 2>/dev/null) || code=${code:-000}
  if [ "$code" = 000 ]; then echo "- $1: no answer"
  elif [ "$code" != 200 ]; then echo "- $1: status $code"
  elif ! grep -q "$3" "$body"; then echo "- $1: not the page we expect"
  fi
  rm -f "$body"
}

check() {
  page 'The website' "$SITE/up" ok
  page 'The sign-in page' "$SITE/sign-in" '<form'
  page 'The server (answers, accounts)' "$SITE/health" ok
  page 'The address older iPhone apps use' "$OLD/health" ok
  # Only when the server answers: otherwise it's the line above, twice.
  if [ "$(curl -s --max-time 20 -o /dev/null -w '%{http_code}' "$SITE/health?alerts")" = 503 ]; then
    echo "- Something is wrong on the server, and its email about it could not be sent"
  fi
  local host=${SITE#https://}
  if [ "$host" != "$SITE" ] && cert=$(openssl s_client -connect "$host:443" -servername "$host" </dev/null 2>/dev/null) &&
    ! openssl x509 -noout -checkend $((10 * 86400)) <<<"$cert" >/dev/null 2>&1; then
    echo "- The certificate ends in less than 10 days: its renewal doesn't work"
  fi
}

# A hiccup isn't an outage: only what's still wrong at the last try.
for ((i = 1; ; i++)); do
  wrong=$(check)
  [ -z "$wrong" ] && exit 0
  [ "$i" -ge "$TRIES" ] && break
  sleep "$WAIT"
done
echo "$wrong"
