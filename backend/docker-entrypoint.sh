#!/bin/sh
set -e

echo "Waiting for Postgres and pushing schema..."
until node_modules/.bin/prisma db push --accept-data-loss 2>/dev/null; do
  echo "Postgres not ready, retrying in 2s..."
  sleep 2
done

echo "Schema ready, starting app..."
exec node dist/src/main
