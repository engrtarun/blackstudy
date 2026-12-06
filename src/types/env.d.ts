// Extra bindings that are not declared in wrangler.jsonc. `wrangler types`
// generates the DB/ASSETS/WORKER_SELF_REFERENCE entries; this file only adds
// the secrets and vars supplied through `.dev.vars` and `wrangler secret put`.
interface CloudflareEnv {
  ADMIN_PASSWORD?: string;
  ADMIN_SESSION_SECRET?: string;
  RATE_LIMIT_SALT?: string;
  TURNSTILE_SECRET_KEY?: string;
  TURNSTILE_SITE_KEY?: string;
  NEXT_PUBLIC_SITE_URL?: string;
  // Must match the downloader service. Set with `wrangler secret put`.
  DOWNLOAD_SIGNING_SECRET?: string;
  // Optional external media CDN for user article uploads (defaults to D1 storage).
  MEDIA_STORAGE_PROVIDER?: string;
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_UPLOAD_PRESET?: string;
  IMAGEKIT_PRIVATE_KEY?: string;
  IMAGEKIT_URL_ENDPOINT?: string;
  // Optional Google OAuth for "Continue with Google" sign-in.
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  // Optional Resend API email transport for Gmail drop alerts.
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
}
