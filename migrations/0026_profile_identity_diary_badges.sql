ALTER TABLE users ADD COLUMN avatar_url_secondary TEXT;
--> statement-breakpoint
ALTER TABLE users ADD COLUMN gender TEXT;
--> statement-breakpoint
ALTER TABLE users ADD COLUMN pronouns TEXT;
--> statement-breakpoint
ALTER TABLE users ADD COLUMN yellow_badge INTEGER NOT NULL DEFAULT 0;
