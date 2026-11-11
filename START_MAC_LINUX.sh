#!/usr/bin/env bash
cd "$(dirname "$0")"
export PORT=8135
echo "Open http://localhost:8135"
node server.js
