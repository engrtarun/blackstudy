CREATE TABLE shared_diary_books (
  id TEXT PRIMARY KEY NOT NULL,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  invited_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'Our Diary',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'revoked')),
  created_at TEXT NOT NULL,
  accepted_at TEXT,
  updated_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX shared_diary_owner_idx ON shared_diary_books(owner_user_id, updated_at);
--> statement-breakpoint
CREATE INDEX shared_diary_invited_idx ON shared_diary_books(invited_user_id, status, updated_at);
--> statement-breakpoint
CREATE TABLE shared_diary_entries (
  id TEXT PRIMARY KEY NOT NULL,
  book_id TEXT NOT NULL REFERENCES shared_diary_books(id) ON DELETE CASCADE,
  author_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  mood TEXT,
  tags TEXT NOT NULL DEFAULT '[]',
  media_links TEXT NOT NULL DEFAULT '[]',
  entry_date TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX shared_diary_entries_book_date_idx ON shared_diary_entries(book_id, entry_date);
--> statement-breakpoint
CREATE INDEX shared_diary_entries_author_idx ON shared_diary_entries(author_user_id, updated_at);
