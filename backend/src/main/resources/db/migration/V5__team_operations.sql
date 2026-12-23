CREATE TABLE appointments (
 user_id uuid REFERENCES app_users, starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL,
 PRIMARY KEY(user_id, starts_at), CHECK (ends_at > starts_at)
);
ALTER TABLE memberships ADD COLUMN access_until timestamptz;
CREATE OR REPLACE VIEW active_memberships AS
SELECT m.user_id, m.team_id, m.role, t.name
FROM memberships m JOIN teams t ON m.team_id=t.id JOIN app_users u ON u.id=m.user_id
WHERE u.disabled_at IS NULL AND m.revoked_at IS NULL AND m.joined_at <= now()
 AND (m.access_until IS NULL OR now()<m.access_until)
 AND t.starts_at<=now() AND t.ends_at>now();
CREATE TABLE preferences(
 person uuid PRIMARY KEY REFERENCES app_users, photo bytea, reminders boolean NOT NULL DEFAULT true,
 quiet_from integer NOT NULL DEFAULT 22, quiet_to integer NOT NULL DEFAULT 8,
 CHECK(quiet_from BETWEEN 0 AND 23 AND quiet_to BETWEEN 0 AND 23)
);
CREATE TABLE calendar_tokens(
 person uuid REFERENCES app_users,team uuid REFERENCES teams, digest text UNIQUE NOT NULL, PRIMARY KEY(person,team)
);
CREATE TABLE sessions_planned(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), team uuid NOT NULL REFERENCES teams, creator uuid REFERENCES app_users,
 title text NOT NULL, category text NOT NULL, starts timestamptz NOT NULL, ends timestamptz NOT NULL,
 venue text NOT NULL, zoom text, agenda text NOT NULL, series uuid NOT NULL, cancelled boolean DEFAULT false,
 CHECK(ends>starts)
);
CREATE INDEX schedule_by_team ON sessions_planned(team,starts);
CREATE TABLE participation(
 event uuid REFERENCES sessions_planned, person uuid REFERENCES app_users, rsvp text, reason text,
 attendance text, remote boolean NOT NULL DEFAULT false, recorded_by uuid REFERENCES app_users,
 PRIMARY KEY(event,person)
);
CREATE TABLE availability(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),team uuid NOT NULL REFERENCES teams,person uuid NOT NULL REFERENCES app_users,
 day int NOT NULL CHECK(day BETWEEN 1 AND 7),specific date, begins time NOT NULL, ends time NOT NULL, available boolean NOT NULL,
 CHECK(ends>begins)
);
CREATE TABLE tasks(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),team uuid NOT NULL REFERENCES teams,creator uuid NOT NULL REFERENCES app_users,
 title text NOT NULL, instructions text NOT NULL, due timestamptz NOT NULL, minutes int NOT NULL,
 dependency uuid REFERENCES tasks,event uuid REFERENCES sessions_planned,reviewers uuid[] NOT NULL,created timestamptz NOT NULL DEFAULT now(),
 removed timestamptz
);
CREATE TABLE deliveries(
 task uuid REFERENCES tasks,person uuid REFERENCES app_users,stage text NOT NULL DEFAULT 'Assigned',
 draft text NOT NULL DEFAULT '',submitted timestamptz,submitted_text text,approved_text text,approved_at timestamptz,
 extension timestamptz,requested timestamptz,reason text,feedback text,late boolean DEFAULT false,
 version int NOT NULL DEFAULT 1,PRIMARY KEY(task,person)
);
CREATE TABLE task_log(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,task uuid NOT NULL,person uuid NOT NULL,actor uuid NOT NULL REFERENCES app_users,
 at timestamptz NOT NULL DEFAULT now(),operation text NOT NULL,snapshot jsonb NOT NULL,
 FOREIGN KEY(task,person) REFERENCES deliveries
);
CREATE TABLE notices(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),team uuid NOT NULL REFERENCES teams,person uuid NOT NULL REFERENCES app_users,
 event uuid REFERENCES sessions_planned,subject text NOT NULL,due timestamptz NOT NULL,expires timestamptz NOT NULL,
 attempts int NOT NULL DEFAULT 0, sent timestamptz
);
CREATE INDEX pending_notices ON notices(due) WHERE sent IS NULL;
CREATE TABLE audit_events(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,actor uuid REFERENCES app_users,team uuid REFERENCES teams,
 action text NOT NULL, target uuid,at timestamptz NOT NULL DEFAULT now());
CREATE TABLE backup_runs(started timestamptz PRIMARY KEY DEFAULT clock_timestamp(),finished timestamptz, state text NOT NULL);
