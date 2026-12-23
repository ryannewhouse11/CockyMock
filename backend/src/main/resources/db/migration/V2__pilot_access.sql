ALTER TABLE teams ADD COLUMN starts_at timestamptz,
                  ADD COLUMN ends_at timestamptz,
                  ADD CONSTRAINT valid_term CHECK (starts_at < ends_at);
ALTER TABLE memberships ADD COLUMN revoked_at timestamptz;
ALTER TABLE app_users ADD COLUMN disabled_at timestamptz,
                      ADD COLUMN pronouns text,
                      ADD COLUMN graduation_year integer,
                      ADD COLUMN phone text,
                      ADD COLUMN major text,
                      ADD COLUMN bio text,
                      ADD COLUMN linkedin text,
                      ADD COLUMN onboarded_at timestamptz;

-- Records without a term are closed. Set both dates before admitting a team.
CREATE VIEW active_memberships AS
SELECT m.user_id, m.team_id, m.role, t.name
FROM memberships m JOIN teams t ON m.team_id=t.id JOIN app_users u ON u.id=m.user_id
WHERE u.disabled_at IS NULL AND m.revoked_at IS NULL AND m.joined_at <= now()
  AND t.starts_at <= now() AND t.ends_at > now();

CREATE TABLE login_links (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    token_hash text UNIQUE NOT NULL,
    user_id uuid NOT NULL REFERENCES app_users,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL DEFAULT now() + interval '15 minutes',
    consumed_at timestamptz
);
CREATE INDEX login_links_user ON login_links(user_id, created_at);
CREATE INDEX login_links_expiry ON login_links(expires_at);

-- The worker mints a token at delivery time. The queue never holds a raw link.
CREATE TABLE access_mail (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES app_users,
    created_at timestamptz NOT NULL DEFAULT now(),
    next_attempt timestamptz NOT NULL DEFAULT now(),
    attempts integer NOT NULL DEFAULT 0,
    sent_at timestamptz
);
CREATE INDEX pending_access_mail ON access_mail(next_attempt) WHERE sent_at IS NULL;

-- An invitation grants eligibility for a fresh email challenge, never direct access.
CREATE VIEW eligible_invitations AS
SELECT i.id, u.id AS user_id, i.team_id, i.created_at
FROM invitations i JOIN app_users u ON lower(i.email)=lower(u.email)
JOIN active_memberships c ON c.user_id=i.invited_by_id AND c.team_id=i.team_id
WHERE i.revoked_at IS NULL AND i.accepted_at IS NULL AND i.expires_at>now()
AND u.disabled_at IS NULL AND c.role='CAPTAIN';
