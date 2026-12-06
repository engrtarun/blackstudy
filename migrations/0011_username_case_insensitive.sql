-- Case-insensitive uniqueness for handles. Usernames keep their display case
-- (e.g. EngrTarunDilwal), but login, profile URLs, mentions and availability
-- checks all compare on lower(username). SQLite's lower() is ASCII-only, which
-- matches the allowed [A-Za-z0-9_-] username alphabet.
CREATE UNIQUE INDEX IF NOT EXISTS `users_username_lower_unique` ON `users` (lower(`username`));
