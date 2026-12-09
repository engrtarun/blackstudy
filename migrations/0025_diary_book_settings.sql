CREATE TABLE IF NOT EXISTS diary_book_settings (
  user_id TEXT PRIMARY KEY NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'My Diary',
  cover_mime_type TEXT,
  cover_data_base64 TEXT,
  updated_at TEXT NOT NULL
);
