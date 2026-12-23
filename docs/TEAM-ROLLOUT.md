# Team workspace rollout

The signed-in pilot uses the Spring Boot API. No executive appointment is seeded. Team membership and appointment dates control permissions. The owner has confirmed permission to host and archive licensed materials. Keep releases private.

## Browser checks

Use fictional captain and member accounts. Check Schedule for Eastern time, Zoom access and attendance, Assignments for revisions after approval, and Team for roster changes. Open Exams → Writing to create a private draft or team document. Deliberately save conflicting changes from two tabs and review the saved version before resolving. Training contains practice sets, Strategy and Competition. Check member visibility separately for each team.

## Recovery

Render needs BACKUP_BUCKET set to cockymock-backups plus BACKUP_ACCESS_KEY_ID and BACKUP_SECRET_ACCESS_KEY scoped to that private bucket. Use the same R2 account as primary storage. Keep the private key offline. Only the public encryption certificate belongs in the build. A separate bucket on the same account still shares account risk.

The running service checks every 15 minutes, beginning 20 seconds after startup. A verified run suppresses further backups for six hours. A sleeping instance can miss this target. Inspect backupCheck on /api/v1/health after deployment. Verified means uploaded bytes were read back and compared. Review failures and overdue runs. Do not treat this check as a restore drill.

Download a database/*.dump.cms object on a trusted recovery host with PostgreSQL 18 clients and OpenSSL 3. Set RECOVERY_KEY to the offline PEM path and configure PGHOST, PGUSER and PGDATABASE for an empty isolated cockymock_restore_ database. Run bash backend/ops/restore.sh with the encrypted dump path. Verify teams, release IDs, annotations, writing revisions and permissions. Revoke sessions and regenerate feeds after recovery. Sessions, tokens, pending notices and login messages are excluded.

For each restored packet, find its original object key with the .cms suffix in backup storage. Decrypt with openssl cms -decrypt -binary -inform DER -inkey "$RECOVERY_KEY" -in "$ARCHIVE" -out "$PRIVATE_OUTPUT" in a restricted offline directory. Verify the file before restoring it to an isolated private bucket under the original key. Do not point recovery tests at production.

For application rollback, redeploy the last known good image and retain the additive migrations. Never drop production tables to roll back a deployment. Check health and sign-in before resuming use.
