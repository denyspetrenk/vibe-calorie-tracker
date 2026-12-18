#!/bin/sh
set -e

# Make sure bind-mounted /data is writable by the unprivileged `node` user.
mkdir -p /data/videos
chown -R node:node /data 2>/dev/null || true

exec su-exec node "$@"
