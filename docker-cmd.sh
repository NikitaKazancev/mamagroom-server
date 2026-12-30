#!/bin/sh
set -eu

npm run migrate-deploy
exec node dist/src/main.js
