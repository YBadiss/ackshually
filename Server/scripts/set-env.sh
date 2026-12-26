#!/bin/bash
# Sets variables in the server's env file, on the droplet: `NAME=value` lines on stdin replace the ones the file has, and
# every other line stays. Called by deploy.sh with the secrets of GitHub's production environment. Prints names only.
set -euo pipefail
file=$1
umask 077
[ -f "$file" ] || { echo "Env file $file not found" >&2; exit 1; }
tmp=$(mktemp "$file.tmp.XXXXXX")
trap 'rm -f "$tmp"' EXIT
cat "$file" > "$tmp"
while IFS= read -r line; do
  name=${line%%=*}
  value=${line#*=}
  [[ "$line" == *=* && "$name" =~ ^[A-Z][A-Z0-9_]*$ ]] || { echo "Not a NAME=value line" >&2; exit 1; }
  # Quoted, so node --env-file takes a # or a space as it is.
  case "$value" in *\'*) echo "$name has a quote in it" >&2; exit 1 ;; esac
  { grep -v "^$name=" "$tmp" || true; } > "$tmp.next"
  [ -z "$(tail -c1 "$tmp.next")" ] || echo >> "$tmp.next"
  printf "%s='%s'\n" "$name" "$value" >> "$tmp.next"
  mv "$tmp.next" "$tmp"
  echo "Set $name"
done
mv "$tmp" "$file"
trap - EXIT
