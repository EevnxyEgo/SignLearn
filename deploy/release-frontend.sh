#!/usr/bin/env bash
# Publishes the frontend as a new release behind Nginx and keeps the last few
# releases for rollback. Run from the repository root on the server:
#
#   deploy/release-frontend.sh               # build with Docker on the server
#   deploy/release-frontend.sh dist.tar.gz   # publish a build made elsewhere
#
# Building on a small VPS competes with the running services for memory; a
# prebuilt archive (see docs/DEPLOYMENT.md) avoids that.
set -euo pipefail

WEB_ROOT=/var/www/signlearn
KEEP_RELEASES=5
IMAGE=signlearn-frontend-build
RELEASE_DIR="$WEB_ROOT/releases/$(date +%Y%m%d-%H%M%S)"

staging=$(mktemp -d)
trap 'rm -rf "$staging"' EXIT

if [[ $# -gt 0 ]]; then
  tar -xzf "$1" -C "$staging"
else
  docker build -t "$IMAGE" ./frontend
  container=$(docker create "$IMAGE")
  docker cp "$container:/app/dist/." "$staging/"
  docker rm "$container" > /dev/null
  docker image rm "$IMAGE" > /dev/null
fi

if [[ ! -f "$staging/index.html" ]]; then
  echo "No index.html in the build; release aborted." >&2
  exit 1
fi

sudo install -d -m 755 "$RELEASE_DIR"
sudo cp -a "$staging/." "$RELEASE_DIR/"
sudo chown -R root:root "$RELEASE_DIR"
sudo find "$RELEASE_DIR" -type d -exec chmod 755 {} +
sudo find "$RELEASE_DIR" -type f -exec chmod 644 {} +
sudo ln -sfn "$RELEASE_DIR" "$WEB_ROOT/current"

find "$WEB_ROOT/releases" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' \
  | sort -r | tail -n +"$((KEEP_RELEASES + 1))" \
  | while read -r old; do sudo rm -rf "${WEB_ROOT:?}/releases/$old"; done

echo "Released $(basename "$RELEASE_DIR")"
