BEGIN;

CREATE SCHEMA IF NOT EXISTS legacy_archive;
REVOKE ALL ON SCHEMA legacy_archive FROM PUBLIC;

DO $$
BEGIN
  IF to_regclass('public."Todo"') IS NULL THEN
    RETURN;
  END IF;

  LOCK TABLE public."Todo" IN SHARE ROW EXCLUSIVE MODE;
  CREATE TABLE IF NOT EXISTS legacy_archive."Todo" (LIKE public."Todo" INCLUDING ALL);
  INSERT INTO legacy_archive."Todo"
    SELECT * FROM public."Todo"
    ON CONFLICT (id) DO NOTHING;

  IF EXISTS (
    (TABLE public."Todo" EXCEPT ALL TABLE legacy_archive."Todo")
    UNION ALL
    (TABLE legacy_archive."Todo" EXCEPT ALL TABLE public."Todo")
  ) THEN
    RAISE EXCEPTION 'The legacy Todo archive does not match the live table';
  END IF;
END
$$;

COMMIT;
