-- Only the application server connects to this schema. It is outside the public Data API.
BEGIN;
SELECT pg_advisory_xact_lock(417810,1);
-- A pre-provisioned owner only needs CREATE inside its own schema.
DO $setup$
BEGIN
  IF to_regnamespace('sheetsprout') IS NULL THEN
    CREATE SCHEMA sheetsprout;
  END IF;
END
$setup$;
REVOKE ALL ON SCHEMA sheetsprout FROM PUBLIC;
CREATE TABLE IF NOT EXISTS sheetsprout.learners (
  id uuid PRIMARY KEY,
  email text UNIQUE,
  member uuid UNIQUE,
  version integer NOT NULL DEFAULT 0 CHECK (version >= 0),
  record json NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE sheetsprout.learners ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON sheetsprout.learners FROM PUBLIC;
COMMIT;
