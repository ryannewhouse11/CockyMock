#!/bin/bash
set -euo pipefail
umask 077
# Only an empty recovery database may be used.
: "${RECOVERY_KEY:?Set RECOVERY_KEY to the offline PEM path}"
: "${PGDATABASE:?Specify an isolated recovery database}"
[[ "$PGDATABASE" == cockymock_restore_* ]] || exit 2
test "$(psql -XAtc "SELECT count(*) FROM pg_namespace WHERE nspname='cockymock'")" = 0
d=$(mktemp -d)
trap 'rm -f "$d/database"; rmdir "$d"' EXIT
openssl cms -decrypt -binary -inform DER -inkey "$RECOVERY_KEY" -in "$1" -out "$d/database"
pg_restore --single-transaction --exit-on-error --no-owner --no-privileges -d "$PGDATABASE" "$d/database"
