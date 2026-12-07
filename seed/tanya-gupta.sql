-- Tanya Gupta — verified creator account (reference: @engrtarundilwal).
-- Local apply:
--   bunx wrangler d1 execute blackstudy --local --file=seed/tanya-gupta.sql
-- Re-running is safe: the unique lower(username) index makes INSERT OR IGNORE
-- a no-op once the account exists.
--
-- The account inbox is attached, but the password hash is deliberately not in
-- this file: never commit credential material. Set the password out of band
-- (admin UI at /admin/users, or an ad-hoc PBKDF2 hash applied with wrangler).
-- Until a password or Google ID exists, sign-in for this account is disabled and
-- the daily publisher writes server-side by author id.

INSERT OR IGNORE INTO users (
  id,
  name,
  username,
  email,
  phone,
  password_hash,
  google_id,
  avatar_url,
  bio,
  website,
  location,
  social_links,
  verified_badge,
  follower_offset,
  role,
  created_at,
  updated_at
) VALUES (
  '8c1f4a2e-6b3d-4f7a-9e21-5a0c8d3b7e42',
  'Tanya Gupta',
  'tanyagupta',
  'blackstudy.tanyagupta@gmail.com',
  NULL,
  NULL,
  NULL,
  '/avatars/tanya-gupta.jpg',
  'Delhi · M.Tech
I read the 40-page chapter so you can read the 4-minute version.
Study guides daily at 7am.',
  NULL,
  'Delhi, India',
  '{}',
  1,
  9300,
  'member',
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
);
