-- Shared diary types (multi-user collab vs 1-on-1 partner), book covers, and membership table.
ALTER TABLE shared_diary_books ADD COLUMN book_type TEXT NOT NULL DEFAULT 'partner';
ALTER TABLE shared_diary_books ADD COLUMN cover_mime_type TEXT;
ALTER TABLE shared_diary_books ADD COLUMN cover_data_base64 TEXT;

CREATE TABLE IF NOT EXISTS shared_diary_members (
  id TEXT PRIMARY KEY NOT NULL,
  book_id TEXT NOT NULL REFERENCES shared_diary_books(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL,
  accepted_at TEXT,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS shared_diary_members_book_user_idx
  ON shared_diary_members(book_id, user_id);

CREATE INDEX IF NOT EXISTS shared_diary_members_user_status_idx
  ON shared_diary_members(user_id, status, updated_at);

-- Backfill existing 2-member shared diaries into shared_diary_members safely.
INSERT OR IGNORE INTO shared_diary_members (id, book_id, user_id, status, created_at, accepted_at, updated_at)
SELECT
  lower(hex(randomblob(16))),
  id,
  invited_user_id,
  status,
  created_at,
  accepted_at,
  updated_at
FROM shared_diary_books;
