-- Admin-owned integration registry. Rows record endpoints and the name of the
-- env var that holds a credential, never the credential itself.
CREATE TABLE `integrations` (
  `id` text PRIMARY KEY NOT NULL,
  `name` text NOT NULL,
  `kind` text NOT NULL,
  `endpoint` text NOT NULL,
  `description` text DEFAULT '' NOT NULL,
  `auth_env` text,
  `enabled` integer DEFAULT true NOT NULL,
  `status` text DEFAULT 'unknown' NOT NULL,
  `last_checked_at` text,
  `last_error` text,
  `notes` text DEFAULT '' NOT NULL,
  `created_at` text NOT NULL,
  `updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `integrations_name_idx` ON `integrations` (`name`);
--> statement-breakpoint
CREATE INDEX `integrations_kind_idx` ON `integrations` (`kind`,`name`);
--> statement-breakpoint
CREATE INDEX `integrations_enabled_idx` ON `integrations` (`enabled`);
--> statement-breakpoint
INSERT OR IGNORE INTO `integrations` (`id`, `name`, `kind`, `endpoint`, `description`, `auth_env`, `enabled`, `status`, `notes`, `created_at`, `updated_at`) VALUES
  ('integration-blackstudy-mcp', 'BlackStudy MCP', 'mcp', '/mcp', 'Main MCP endpoint for creator tools and OAuth clients.', NULL, 1, 'unknown', 'Served by the app. Test with a GET; a 405 means the endpoint is alive.', strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('integration-creator-mcp', 'Creator MCP', 'mcp', '/mcp/creator', 'Creator workspace MCP with authoring and publishing tools.', NULL, 1, 'unknown', 'Served by the app.', strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('integration-public-api', 'Public API', 'api', '/api/v1', 'Read API for articles, subjects, resources and exams.', NULL, 1, 'unknown', 'Served by the app.', strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('integration-openapi', 'OpenAPI description', 'api', '/openapi.json', 'Machine-readable description of the public API.', NULL, 1, 'unknown', 'Served by the app.', strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('integration-cloudflare', 'Cloudflare', 'api', 'https://api.cloudflare.com/client/v4', 'Pages, Workers, D1, R2, KV and analytics reads for the ops console.', 'CLOUDFLARE_API_TOKEN', 1, 'unknown', 'Credential is a Worker secret. The registry stores only the env var name.', strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('integration-brevo', 'Brevo', 'api', 'https://api.brevo.com/v3', 'Transactional email for sign-in codes and drop alerts.', 'BREVO_API_KEY', 1, 'unknown', 'Optional transport. Set EMAIL_PROVIDER to choose it.', strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('integration-gemini', 'Gemini', 'api', 'https://generativelanguage.googleapis.com', 'Diary AI requests when a member opts in.', 'GEMINI_API_KEY', 1, 'unknown', 'The key stays in the Worker secret.', strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('integration-turnstile', 'Turnstile', 'api', 'https://challenges.cloudflare.com/turnstile/v0/siteverify', 'Bot check on sign-up and sensitive forms.', 'TURNSTILE_SECRET_KEY', 1, 'unknown', 'Site key is public; the secret never leaves the Worker.', strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('integration-google-oauth', 'Google OAuth', 'api', 'https://oauth2.googleapis.com', 'Continue with Google sign-in.', 'GOOGLE_CLIENT_ID', 1, 'unknown', 'The client secret is stored separately.', strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('integration-video-downloader', 'Video downloader', 'api', 'https://blackstudy-video-downloader.onrender.com', 'Fallback download service for video pages.', 'VIDEO_DOWNLOAD_URL', 1, 'unknown', 'External host. The signed download URL stays server-side.', strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now'));
