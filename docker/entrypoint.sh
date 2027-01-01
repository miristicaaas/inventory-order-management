#!/bin/sh
set -e

# APP_KEY dibuat sekali lalu disimpan di volume, supaya API dan worker memakai kunci yang sama.
if [ -z "$APP_KEY" ]; then
    KEY_FILE=/app/storage/app/app.key
    [ -s "$KEY_FILE" ] || (umask 077 && php artisan key:generate --show --no-ansi > "$KEY_FILE")
    APP_KEY=$(cat "$KEY_FILE")
    export APP_KEY
fi

if [ "$1" = "php-fpm" ]; then
    php artisan migrate --force
    [ "$DEMO_DATA" != "true" ] || php artisan db:seed --force
fi

exec "$@"
