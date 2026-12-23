ALTER TABLE source_revisions ADD COLUMN series text NOT NULL DEFAULT 'MANUAL',
 ADD COLUMN numbering text NOT NULL DEFAULT '';
CREATE TABLE packet_releases(
 team_id uuid REFERENCES teams, series text, release text,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(team_id,series,release)
);
CREATE TABLE case_entries(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), team_id uuid NOT NULL REFERENCES teams,
 author uuid NOT NULL REFERENCES app_users, kind text NOT NULL,
 mark uuid REFERENCES annotations, point uuid REFERENCES case_entries,
 title text NOT NULL, body text NOT NULL, shared boolean NOT NULL,
 version int NOT NULL DEFAULT 1, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX case_by_team ON case_entries(team_id,created_at);
CREATE UNIQUE INDEX unique_link ON case_entries(mark,point) WHERE kind='LINK';
ALTER TABLE packet_releases ADD COLUMN file_id uuid;
ALTER TABLE annotations ADD COLUMN preceding uuid REFERENCES annotations;
CREATE UNIQUE INDEX one_reconciliation ON annotations(source_id,preceding) WHERE preceding IS NOT NULL;
CREATE UNIQUE INDEX one_side_override ON case_entries(mark) WHERE kind='OTHER_SIDE';
