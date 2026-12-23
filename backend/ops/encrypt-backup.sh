#!/bin/bash
set -euo pipefail
umask 077
# Stream directly into OpenSSL. Neither the dump nor the decryption key is written here.
encrypt(){
  openssl cms -encrypt -binary -aes-256-gcm -outform DER -recip "${BACKUP_CERT:-/app/backup-recipient.pem}" \
    -keyopt rsa_padding_mode:oaep -keyopt rsa_oaep_md:sha256 -out "$1"
}
case "$1" in
 database)
  export PGHOST="$NEON_HOST" PGDATABASE="${NEON_DATABASE:-neondb}" PGUSER="$NEON_USER" PGPASSWORD="$NEON_PASSWORD"
  export PGSSLMODE="${PGSSLMODE:-verify-full}" PGSSLROOTCERT=/etc/ssl/certs/ca-certificates.crt PGCONNECT_TIMEOUT=12
  pg_dump -Fc --no-owner --no-privileges -n cockymock --exclude-table-data=cockymock.sessions \
    --exclude-table-data=cockymock.login_links --exclude-table-data=cockymock.access_mail \
    --exclude-table-data=cockymock.calendar_tokens --exclude-table-data=cockymock.notices | encrypt "$2"
  ;;
 file) encrypt "$2";;
 *) exit 2;;
esac
