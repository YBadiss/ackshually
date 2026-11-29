#!/bin/bash
# Builds MuPDF's mutool from source on the droplet and installs it to /usr/local/bin (src/shrink.ts shrinks big
# rulebooks with it). Not Ubuntu's mupdf-tools: 1.27 segfaults recompressing some books' images. One time, ~15 min on
# 1 CPU; run as a user with sudo: `ssh <host> 'bash -s' < Server/scripts/install-mupdf.sh`.
set -euo pipefail
VERSION=1.28.7
SHA256=4052527c5064dc15033f8c2d842665afd409be520c9f52945ef703e5dec9d3ea
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
cd "$dir"
curl -fsSLO "https://mupdf.com/downloads/archive/mupdf-$VERSION-source.tar.gz"
echo "$SHA256  mupdf-$VERSION-source.tar.gz" | sha256sum -c -
tar xzf "mupdf-$VERSION-source.tar.gz"
cd "mupdf-$VERSION-source"
nice -n 15 make -j"$(nproc)" build=release HAVE_X11=no HAVE_GLUT=no HAVE_WAYLAND=no HAVE_CURL=no tools >make.log 2>&1 || { tail -30 make.log; exit 1; }
sudo install -m 755 build/release/mutool /usr/local/bin/mutool
mutool -v
