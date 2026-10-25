CREATE TABLE "school_contact_emails" (
	"email" text PRIMARY KEY NOT NULL,
	"source_type" text NOT NULL,
	"source_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "school_contact_emails_source_unique" ON "school_contact_emails" USING btree ("source_type","source_id");
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (
    SELECT lower(btrim(email))
    FROM (
      SELECT school_email AS email FROM schools
      UNION ALL
      SELECT branch_admin_email AS email FROM school_branches
    ) contact_emails
    WHERE btrim(email) <> ''
    GROUP BY lower(btrim(email))
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Resolve duplicate school and branch contact emails before applying this migration.';
  END IF;
END $$;
--> statement-breakpoint
INSERT INTO school_contact_emails (email, source_type, source_id)
SELECT lower(btrim(school_email)), 'schools', id
FROM schools
WHERE btrim(school_email) <> ''
UNION ALL
SELECT lower(btrim(branch_admin_email)), 'school_branches', id
FROM school_branches
WHERE btrim(branch_admin_email) <> '';
--> statement-breakpoint
CREATE FUNCTION sync_school_contact_email_registry() RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  contact_email text;
  previous_email text;
  contact_source text := TG_TABLE_NAME;
  contact_id uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM school_contact_emails
    WHERE source_type = contact_source AND source_id = OLD.id;
    RETURN OLD;
  END IF;

  contact_id := NEW.id;
  IF TG_TABLE_NAME = 'schools' THEN
    contact_email := lower(btrim(NEW.school_email));
    IF TG_OP = 'UPDATE' THEN
      previous_email := lower(btrim(OLD.school_email));
    END IF;
  ELSE
    contact_email := lower(btrim(NEW.branch_admin_email));
    IF TG_OP = 'UPDATE' THEN
      previous_email := lower(btrim(OLD.branch_admin_email));
    END IF;
  END IF;

  IF TG_OP = 'UPDATE' AND previous_email IS NOT DISTINCT FROM contact_email THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    DELETE FROM school_contact_emails
    WHERE source_type = contact_source AND source_id = OLD.id;
  END IF;

  IF contact_email <> '' THEN
    INSERT INTO school_contact_emails (email, source_type, source_id)
    VALUES (contact_email, contact_source, contact_id)
    ON CONFLICT (email) DO NOTHING;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'School and branch contact email addresses must be unique.'
        USING ERRCODE = '23505', CONSTRAINT = 'school_contact_emails_unique';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER schools_contact_email_registry_sync
BEFORE INSERT OR UPDATE ON schools
FOR EACH ROW EXECUTE FUNCTION sync_school_contact_email_registry();
--> statement-breakpoint
CREATE TRIGGER school_branches_contact_email_registry_sync
BEFORE INSERT OR UPDATE ON school_branches
FOR EACH ROW EXECUTE FUNCTION sync_school_contact_email_registry();
--> statement-breakpoint
CREATE TRIGGER schools_contact_email_registry_delete
BEFORE DELETE ON schools
FOR EACH ROW EXECUTE FUNCTION sync_school_contact_email_registry();
--> statement-breakpoint
CREATE TRIGGER school_branches_contact_email_registry_delete
BEFORE DELETE ON school_branches
FOR EACH ROW EXECUTE FUNCTION sync_school_contact_email_registry();