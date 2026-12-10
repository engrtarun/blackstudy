ALTER TABLE diary_entries ADD COLUMN visibility TEXT NOT NULL DEFAULT 'private';
--> statement-breakpoint
CREATE INDEX diary_entries_visibility_idx ON diary_entries(user_id, visibility, entry_date);
