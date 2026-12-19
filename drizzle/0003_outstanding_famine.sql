-- Add CHECK constraint as NOT VALID so existing rows are not scanned under
-- an ACCESS EXCLUSIVE lock; scripts/migrate.ts validates it after this
-- migration commits (see VALIDATE CONSTRAINT steps there).
ALTER TABLE "inspections" ADD CONSTRAINT "inspections_kind_valid" CHECK ("inspections"."kind" IN ('pre_event', 'post_event')) NOT VALID;