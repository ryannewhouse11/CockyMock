CREATE TABLE source_revisions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id uuid NOT NULL,
    team_id uuid NOT NULL REFERENCES teams,
    title text NOT NULL,
    release text NOT NULL,
    source_text text NOT NULL,
    first_line integer NOT NULL CHECK (first_line > 0),
    page integer NOT NULL CHECK (page > 0),
    created_by uuid NOT NULL REFERENCES app_users,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (team_id, document_id, release)
);
CREATE INDEX sources_team ON source_revisions(team_id,created_at);
CREATE TABLE annotations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    source_id uuid NOT NULL REFERENCES source_revisions,
    author uuid NOT NULL REFERENCES app_users,
    start_offset integer NOT NULL CHECK(start_offset>=0),
    end_offset integer NOT NULL CHECK(end_offset>start_offset),
    quote text NOT NULL,
    categories text NOT NULL,
    perspective text NOT NULL CHECK(perspective IN ('PLAINTIFF','DEFENSE')),
    note text NOT NULL,
    visibility text NOT NULL CHECK(visibility IN ('PRIVATE','PENDING','TEAM','DECLINED')),
    reviewed_by uuid REFERENCES app_users,
    original_id uuid REFERENCES annotations,
    updated_by uuid REFERENCES app_users,
    version integer NOT NULL DEFAULT 1,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX annotations_by_source ON annotations(source_id, visibility, author);
CREATE UNIQUE INDEX single_submission ON annotations(original_id) WHERE visibility IN ('PENDING','TEAM');
