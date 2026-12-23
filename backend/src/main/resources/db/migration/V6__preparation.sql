CREATE TABLE strategy (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),team uuid NOT NULL REFERENCES teams,kind text NOT NULL,
 side text NOT NULL,title text NOT NULL,content jsonb NOT NULL,point uuid REFERENCES case_entries,
 mark uuid REFERENCES annotations,official boolean NOT NULL DEFAULT false,version int NOT NULL DEFAULT 1,
 author uuid NOT NULL REFERENCES app_users
);
CREATE UNIQUE INDEX official_per_side ON strategy(team,side) WHERE official;
CREATE TABLE manuscripts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),team uuid NOT NULL REFERENCES teams,author uuid NOT NULL REFERENCES app_users,
 kind text NOT NULL,side text NOT NULL,title text NOT NULL,presenter uuid REFERENCES app_users,
 editors uuid[] NOT NULL,shared boolean NOT NULL DEFAULT false,template boolean NOT NULL DEFAULT false,
 target int NOT NULL DEFAULT 0,approved int,version int NOT NULL DEFAULT 1,removed timestamptz,updated timestamptz DEFAULT now()
);
CREATE TABLE manuscript_versions (
 doc uuid REFERENCES manuscripts,version int NOT NULL,author uuid NOT NULL REFERENCES app_users,at timestamptz DEFAULT now(),
 blocks jsonb NOT NULL,PRIMARY KEY(doc,version)
);
CREATE TABLE collaborators (
 doc uuid REFERENCES manuscripts, person uuid REFERENCES app_users, block text NOT NULL,
 cursor_position int NOT NULL, seen timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(doc,person)
);
CREATE TABLE notes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),doc uuid NOT NULL REFERENCES manuscripts,author uuid NOT NULL REFERENCES app_users,
 parent uuid REFERENCES notes,body text NOT NULL,suggestion boolean NOT NULL,at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE rehearsals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),doc uuid NOT NULL REFERENCES manuscripts,person uuid NOT NULL REFERENCES app_users,
 block text NOT NULL,seconds int NOT NULL,at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE budgets(team uuid REFERENCES teams,side text,category text,seconds int NOT NULL,PRIMARY KEY(team,side,category));
ALTER TABLE teams ADD COLUMN alternate_exams boolean NOT NULL DEFAULT false;
CREATE TABLE assessments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),team uuid NOT NULL REFERENCES teams,author uuid NOT NULL REFERENCES app_users,
 title text NOT NULL,kind text NOT NULL,private boolean NOT NULL,assigned uuid[] NOT NULL,state text NOT NULL,
 questions jsonb NOT NULL,minutes int NOT NULL,attempt_limit int NOT NULL,shuffle boolean NOT NULL,
 created timestamptz DEFAULT now(),removed timestamptz
);
CREATE TABLE attempts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),quiz uuid NOT NULL REFERENCES assessments,person uuid NOT NULL REFERENCES app_users,
 started timestamptz DEFAULT now(),finished timestamptz,sequence int[] NOT NULL,responses jsonb,
 marks jsonb,feedback text,score numeric,grader uuid REFERENCES app_users
);
CREATE UNIQUE INDEX one_active_attempt ON attempts(quiz,person) WHERE finished IS NULL;
CREATE TABLE tournaments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),team uuid NOT NULL REFERENCES teams,title text NOT NULL,starts date NOT NULL,ends date NOT NULL,
 venue text NOT NULL,logistics text NOT NULL,checklist jsonb NOT NULL,version int NOT NULL DEFAULT 1,creator uuid REFERENCES app_users
);
CREATE TABLE lineups (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tournament uuid REFERENCES tournaments,team uuid NOT NULL REFERENCES teams,
 label text NOT NULL,side text NOT NULL,slots jsonb NOT NULL,alternative boolean NOT NULL,version int NOT NULL DEFAULT 1
);
CREATE TABLE ballots (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tournament uuid NOT NULL REFERENCES tournaments,lineup uuid NOT NULL REFERENCES lineups,
 judge text NOT NULL,opponent text NOT NULL,ours numeric NOT NULL,theirs numeric NOT NULL,
 individual jsonb NOT NULL,author uuid REFERENCES app_users,created timestamptz DEFAULT now()
);
CREATE TABLE reflections (
 tournament uuid REFERENCES tournaments,person uuid REFERENCES app_users,body text NOT NULL,PRIMARY KEY(tournament,person)
);
CREATE INDEX documents_by_team ON manuscripts(team,updated);
CREATE INDEX attempts_by_user ON attempts(person,quiz);
CREATE INDEX series_by_team ON tournaments(team,starts);
