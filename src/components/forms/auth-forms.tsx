"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, Eye, EyeOff } from "lucide-react";
import {
  abandonSignupChallenge,
  loginUser,
  resendSignupOtp,
  signupUser,
  verifySignupOtp,
} from "@/lib/actions/user-auth";
import { idleState } from "@/lib/validation";
import { parseGmailOrPhone } from "@/lib/validation/articles";
import { FieldError, FormMessage, Honeypot } from "@/components/forms/form-parts";
import { SubmitButton } from "@/components/forms/submit-button";
import { TurnstileField, useTurnstileResetKey } from "@/components/forms/turnstile-field";

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  google_unconfigured:
    "Google Sign-In is temporarily unavailable. Use Gmail or phone below.",
  google_preview:
    "Google Sign-In works on the live site only. Use Gmail or phone here.",
  google_cancelled: "Google Sign-In was cancelled. Try again or use Gmail or phone below.",
  google_state: "Your Google Sign-In session expired. Please try again.",
  google_unverified: "Your Google account email is not verified.",
  gmail_only: "Only @gmail.com Google accounts are allowed.",
  google_failed: "Could not sign in with Google right now. Please try again.",
  google_account_conflict:
    "This Gmail is linked to more than one account. Sign in with your password or contact support.",
  banned: "This account has been suspended by moderation.",
  account_switch_expired: "That saved account session expired. Sign in again to add it back.",
};

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0" aria-hidden>
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.24 1.25-.96 2.31-2.04 3.02l3.3 2.56c1.92-1.77 3.03-4.38 3.03-7.48 0-.72-.06-1.41-.19-2.08H12z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.75 0 5.06-.91 6.75-2.46l-3.3-2.56c-.91.61-2.08.97-3.45.97-2.65 0-4.9-1.79-5.7-4.2H2.89v2.64A10 10 0 0 0 12 22z"
      />
      <path
        fill="#4A90E2"
        d="M6.3 13.75a5.97 5.97 0 0 1 0-3.5V7.61H2.89a10 10 0 0 0 0 8.78l3.41-2.64z"
      />
      <path
        fill="#FBBC05"
        d="M12 6.05c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.05 3.02 14.74 2 12 2a10 10 0 0 0-9.11 5.61l3.41 2.64c.8-2.41 3.05-4.2 5.7-4.2z"
      />
    </svg>
  );
}

function FieldLabel({
  htmlFor,
  active,
  children,
}: {
  htmlFor: string;
  active: boolean;
  children: React.ReactNode;
}) {
  if (!active) {
    return (
      <span aria-hidden="true" className="field-label mb-1 block text-[0.78rem]">
        {children}
      </span>
    );
  }
  return (
    <label htmlFor={htmlFor} className="field-label mb-1 block text-[0.78rem]">
      {children}
    </label>
  );
}

function GoogleSection({
  nextPath,
  googleEnabled,
  oauthError,
  allowAccountSwitch = false,
}: {
  nextPath: string;
  googleEnabled: boolean;
  oauthError?: string;
  allowAccountSwitch?: boolean;
}) {
  const errorText = oauthError ? OAUTH_ERROR_MESSAGES[oauthError] : undefined;

  if (!googleEnabled && !errorText) return null;

  return (
    <div className="space-y-2.5">
      {errorText ? (
        <div
          role="status"
          className="flex gap-2 rounded-md border border-[#6d3a30] bg-[#2a1714] px-3 py-2 text-xs text-[#f0c5ba]"
        >
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <p>{errorText}</p>
        </div>
      ) : null}

      {googleEnabled ? (
        <>
          <div className="flex items-center gap-2.5 text-[11px] uppercase tracking-[0.06em] text-muted">
            <span className="h-px flex-1 bg-line" />
            <span>or continue with</span>
            <span className="h-px flex-1 bg-line" />
          </div>

          <a
            href={`/api/auth/google?next=${encodeURIComponent(nextPath)}${allowAccountSwitch ? "&switch=1" : ""}`}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-md border border-line bg-card/90 px-4 text-sm font-medium text-paper transition-colors duration-150 hover:border-lime/60 hover:bg-forest"
          >
            <GoogleMark />
            <span>Continue with Google</span>
          </a>
        </>
      ) : null}
    </div>
  );
}

function suggestUsername(name: string) {
  return name
    .replace(/[^A-Za-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
}

export function LoginForm({
  nextPath,
  googleEnabled = false,
  oauthError,
  onSwitchToSignup,
  allowAccountSwitch = false,
  active = true,
}: {
  nextPath: string;
  googleEnabled?: boolean;
  oauthError?: string;
  onSwitchToSignup?: () => void;
  allowAccountSwitch?: boolean;
  active?: boolean;
}) {
  const [state, action, pending] = useActionState(loginUser, idleState);
  const [reveal, setReveal] = useState(false);
  // React 19 resets an uncontrolled form after a server action, which made a
  // failed sign-in wipe both fields. Keep them in state so a typo or a wrong
  // password only costs the field that actually needs fixing.
  const [identifierValue, setIdentifierValue] = useState("");
  const [passwordValue, setPasswordValue] = useState("");

  return (
    <form action={action} className="space-y-3" aria-busy={pending}>
      <input type="hidden" name="next" value={nextPath} />
      <FormMessage state={state} />

      <div>
        <FieldLabel htmlFor="login-identifier" active={active}>
          Gmail, phone or username
        </FieldLabel>
        <input
          id="login-identifier"
          name="identifier"
          type="text"
          required
          autoComplete="username"
          placeholder="name@gmail.com or username"
          className="field auth-field"
          value={identifierValue}
          onChange={(e) => setIdentifierValue(e.target.value)}
          aria-invalid={Boolean(state.errors?.identifier) || undefined}
          aria-describedby={state.errors?.identifier ? "login-identifier-error" : undefined}
        />
        <FieldError errors={state.errors} name="identifier" id="login-identifier-error" />
      </div>

      <div>
        <FieldLabel htmlFor="login-password" active={active}>
          Password
        </FieldLabel>
        <div className="relative">
          <input
            id="login-password"
            name="password"
            type={reveal ? "text" : "password"}
            required
            autoComplete="current-password"
            placeholder="Enter your password"
            className="field auth-field pr-11"
            value={passwordValue}
            onChange={(e) => setPasswordValue(e.target.value)}
            aria-invalid={Boolean(state.errors?.password) || undefined}
            aria-describedby={state.errors?.password ? "login-password-error" : undefined}
          />
          <button
            type="button"
            onClick={() => setReveal((v) => !v)}
            aria-label={reveal ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted transition-colors hover:text-paper"
          >
            {reveal ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
          </button>
        </div>
        <FieldError errors={state.errors} name="password" id="login-password-error" />
      </div>

      <div className="-mt-1 flex justify-end">
        <Link
          href={`/forgot-password${nextPath !== "/articles" ? `?next=${encodeURIComponent(nextPath)}` : ""}`}
          className="text-[0.75rem] text-muted transition-colors hover:text-lime"
        >
          Forgot password?
        </Link>
      </div>

      <SubmitButton
        pendingLabel="Signing in…"
        className="h-[42px] w-full justify-center rounded-md font-semibold"
      >
        <span>Sign in</span>
        <ArrowRight className="size-4" aria-hidden />
      </SubmitButton>

      <GoogleSection nextPath={nextPath} googleEnabled={googleEnabled} oauthError={oauthError} allowAccountSwitch={allowAccountSwitch} />

      <p className="pt-0.5 text-center text-[0.8125rem] text-muted">
        New here?{" "}
        {onSwitchToSignup ? (
          <button
            type="button"
            onClick={onSwitchToSignup}
            className="font-medium text-lime hover:underline"
          >
            Create account
          </button>
        ) : (
          <Link
            href={`/signup${nextPath !== "/write" ? `?next=${encodeURIComponent(nextPath)}` : ""}`}
            className="font-medium text-lime hover:underline"
          >
            Create account
          </Link>
        )}
      </p>
    </form>
  );
}

export function SignupForm({
  startedAt,
  siteKey,
  nextPath,
  googleEnabled = false,
  oauthError,
  resumeChallenge,
  allowAccountSwitch = false,
  onSwitchToLogin,
  active = true,
}: {
  startedAt: number;
  siteKey: string | null;
  nextPath: string;
  googleEnabled?: boolean;
  oauthError?: string;
  resumeChallenge?: { challengeId: string; maskedEmail: string } | null;
  allowAccountSwitch?: boolean;
  onSwitchToLogin?: () => void;
  active?: boolean;
}) {
  const [state, action, pending] = useActionState(
    signupUser,
    resumeChallenge
      ? {
          status: "otp" as const,
          challengeId: resumeChallenge.challengeId,
          maskedEmail: resumeChallenge.maskedEmail,
        }
      : idleState,
  );
  const turnstileResetKey = useTurnstileResetKey(state);
  const [reveal, setReveal] = useState(false);
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [usernameEdited, setUsernameEdited] = useState(false);
  const [contactValue, setContactValue] = useState("");
  const [alertsEmail, setAlertsEmail] = useState("");
  const [passwordValue, setPasswordValue] = useState("");
  const [confirmPasswordValue, setConfirmPasswordValue] = useState("");
  const [dismissedChallenge, setDismissedChallenge] = useState<string | null>(null);

  const contactTrimmed = contactValue.trim();
  const parsedContact = contactTrimmed ? parseGmailOrPhone(contactTrimmed) : null;
  const clientContactInvalid = contactTrimmed.length >= 6 && parsedContact === null;
  const phoneSignup = parsedContact?.kind === "phone";
  const pendingChallenge = state.status === "otp" ? state.challengeId : undefined;

  if (pendingChallenge && pendingChallenge !== dismissedChallenge) {
    return (
      <SignupOtpStep
        challengeId={pendingChallenge}
        maskedEmail={state.maskedEmail ?? "your Gmail"}
        onStartOver={() => {
          setDismissedChallenge(pendingChallenge);
          void abandonSignupChallenge().catch(() => undefined);
        }}
      />
    );
  }

  return (
    <form action={action} className="relative space-y-2.5" aria-busy={pending}>
      <Honeypot />
      <input type="hidden" name="startedAt" value={startedAt} />
      <input type="hidden" name="next" value={nextPath} />
      <FormMessage state={state.status === "otp" ? idleState : state} />

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
        <div>
          <FieldLabel htmlFor="signup-name" active={active}>
            Full name
          </FieldLabel>
          <input
            id="signup-name"
            name="name"
            type="text"
            required
            minLength={2}
            maxLength={50}
            autoComplete="name"
            placeholder="Aarav Sharma"
            value={fullName}
            className="field auth-field"
            onChange={(e) => {
              const nextName = e.target.value;
              setFullName(nextName);
              if (!usernameEdited) {
                setUsername(suggestUsername(nextName));
              }
            }}
            aria-invalid={Boolean(state.errors?.name) || undefined}
            aria-describedby={state.errors?.name ? "signup-name-error" : undefined}
          />
          <FieldError errors={state.errors} name="name" id="signup-name-error" />
        </div>

        <div>
          <FieldLabel htmlFor="signup-username" active={active}>
            Username
          </FieldLabel>
          <input
            id="signup-username"
            name="username"
            type="text"
            required
            minLength={3}
            maxLength={30}
            autoComplete="username"
            value={username}
            onChange={(e) => {
              setUsernameEdited(true);
              setUsername(e.target.value.replace(/[^A-Za-z0-9_-]/g, ""));
            }}
            placeholder="aarav-bca"
            className="field auth-field font-mono text-sm"
            aria-invalid={Boolean(state.errors?.username) || undefined}
            aria-describedby={state.errors?.username ? "signup-username-error" : undefined}
          />
          <FieldError errors={state.errors} name="username" id="signup-username-error" />
        </div>
      </div>

      <div>
        <FieldLabel htmlFor="signup-contact" active={active}>
          Gmail or phone
        </FieldLabel>
        <input
          id="signup-contact"
          name="contact"
          type="text"
          required
          maxLength={120}
          autoComplete="email"
          value={contactValue}
          onChange={(e) => setContactValue(e.target.value)}
          placeholder="name@gmail.com or 9876543210"
          className="field auth-field"
          aria-invalid={Boolean(state.errors?.contact) || clientContactInvalid || undefined}
          aria-describedby={
            state.errors?.contact || clientContactInvalid ? "signup-contact-error" : undefined
          }
        />
        {clientContactInvalid && !state.errors?.contact ? (
          <p id="signup-contact-error" className="mt-1 text-xs text-[#e0a093]">
            Only @gmail.com addresses or valid phone numbers are allowed.
          </p>
        ) : null}
        <FieldError errors={state.errors} name="contact" id="signup-contact-error" />
      </div>

      {phoneSignup ? (
        <div>
          <FieldLabel htmlFor="signup-alerts-email" active={active}>
            Gmail for verification & alerts
          </FieldLabel>
          <input
            id="signup-alerts-email"
            name="alertsEmail"
            type="email"
            required
            maxLength={120}
            autoComplete="email"
            value={alertsEmail}
            onChange={(e) => setAlertsEmail(e.target.value)}
            placeholder="name@gmail.com"
            className="field auth-field"
            aria-invalid={Boolean(state.errors?.alertsEmail) || undefined}
            aria-describedby={
              state.errors?.alertsEmail ? "signup-alerts-email-error" : undefined
            }
          />
          <p className="mt-1 text-[0.6875rem] leading-relaxed text-muted/70">
            Required for phone signups. We send your 6-digit code here; it also
            receives new article emails. You can still sign in with your phone number.
          </p>
          <FieldError
            errors={state.errors}
            name="alertsEmail"
            id="signup-alerts-email-error"
          />
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
        <div>
          <FieldLabel htmlFor="signup-password" active={active}>
            Password
          </FieldLabel>
          <div className="relative">
            <input
              id="signup-password"
              name="password"
              type={reveal ? "text" : "password"}
              required
              minLength={10}
              maxLength={128}
              autoComplete="new-password"
              value={passwordValue}
              onChange={(e) => setPasswordValue(e.target.value)}
              placeholder="10+ characters"
              className="field auth-field pr-10"
              aria-invalid={Boolean(state.errors?.password) || undefined}
              aria-describedby={state.errors?.password ? "signup-password-error" : undefined}
            />
            <button
              type="button"
              onClick={() => setReveal((v) => !v)}
              aria-label={reveal ? "Hide password" : "Show password"}
              className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-muted transition-colors hover:text-paper"
            >
              {reveal ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            </button>
          </div>
          <FieldError errors={state.errors} name="password" id="signup-password-error" />
        </div>

        <div>
          <FieldLabel htmlFor="signup-confirm" active={active}>
            Confirm password
          </FieldLabel>
          <input
            id="signup-confirm"
            name="confirmPassword"
            type={reveal ? "text" : "password"}
            required
            minLength={10}
            maxLength={128}
            autoComplete="new-password"
            value={confirmPasswordValue}
            onChange={(e) => setConfirmPasswordValue(e.target.value)}
            placeholder="Repeat password"
            className="field auth-field"
            aria-invalid={Boolean(state.errors?.confirmPassword) || undefined}
            aria-describedby={state.errors?.confirmPassword ? "signup-confirm-error" : undefined}
          />
          <FieldError errors={state.errors} name="confirmPassword" id="signup-confirm-error" />
        </div>
      </div>

      <TurnstileField siteKey={siteKey} resetKey={turnstileResetKey} />

      <SubmitButton
        pendingLabel="Sending code…"
        className="h-[42px] w-full justify-center rounded-md font-semibold"
      >
        <span>Send verification code</span>
        <ArrowRight className="size-4" aria-hidden />
      </SubmitButton>

      <GoogleSection nextPath={nextPath} googleEnabled={googleEnabled} oauthError={oauthError} allowAccountSwitch={allowAccountSwitch} />

      <p className="pt-0.5 text-center text-[0.8125rem] text-muted">
        Already registered?{" "}
        {onSwitchToLogin ? (
          <button
            type="button"
            onClick={onSwitchToLogin}
            className="font-medium text-lime hover:underline"
          >
            Sign in
          </button>
        ) : (
          <Link
            href={`/login${nextPath !== "/articles" ? `?next=${encodeURIComponent(nextPath)}` : ""}`}
            className="font-medium text-lime hover:underline"
          >
            Sign in
          </Link>
        )}
      </p>
    </form>
  );
}

/**
 * Step two of signup. The account does not exist yet; the server only holds a
 * short-lived challenge keyed by this id. A wrong code increments the attempt
 * count, and the challenge is thrown away after five misses.
 */
function SignupOtpStep({
  challengeId,
  maskedEmail,
  onStartOver,
}: {
  challengeId: string;
  maskedEmail: string;
  onStartOver: () => void;
}) {
  const [state, action, pending] = useActionState(verifySignupOtp, idleState);
  const [resendState, resendAction, resendPending] = useActionState(
    resendSignupOtp,
    idleState,
  );

  return (
    <div className="space-y-3">
      <div>
        <p className="field-label mb-1 block text-[0.78rem]">Verify your Gmail</p>
        <h2 className="font-serif text-[1.5rem] leading-[1.08] tracking-[-0.02em] text-paper">
          Check your inbox
        </h2>
        <p className="mt-1 text-[0.875rem] leading-relaxed text-muted">
          We sent a 6-digit code to{" "}
          <span className="font-medium text-paper">{maskedEmail}</span>. It expires
          in 10 minutes.
        </p>
      </div>

      <FormMessage state={state} />

      <form action={action} className="space-y-2.5" aria-busy={pending}>
        <input type="hidden" name="challengeId" value={challengeId} />
        <div>
          <label htmlFor="signup-otp" className="field-label mb-1 block text-[0.78rem]">
            6-digit code
          </label>
          <input
            id="signup-otp"
            name="code"
            type="text"
            required
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            minLength={6}
            maxLength={6}
            placeholder="123456"
            className="field auth-field text-center font-mono text-lg tracking-[0.35em]"
            aria-invalid={Boolean(state.errors?.code) || undefined}
            aria-describedby={state.errors?.code ? "signup-otp-error" : undefined}
          />
          <FieldError errors={state.errors} name="code" id="signup-otp-error" />
        </div>
        <SubmitButton
          pendingLabel="Verifying…"
          className="h-[42px] w-full justify-center rounded-md font-semibold"
        >
          <span>Verify &amp; create account</span>
          <ArrowRight className="size-4" aria-hidden />
        </SubmitButton>
      </form>

      <div className="space-y-2 border-t border-line pt-3">
        <FormMessage state={resendState} />
        <form action={resendAction}>
          <input type="hidden" name="challengeId" value={challengeId} />
          <button
            type="submit"
            disabled={resendPending}
            className="text-[0.8125rem] font-medium text-lime hover:underline disabled:opacity-60"
          >
            {resendPending ? "Sending a new code…" : "Resend code"}
          </button>
        </form>
        <button
          type="button"
          onClick={onStartOver}
          className="block text-[0.8125rem] text-muted hover:text-paper"
        >
          Use a different Gmail
        </button>
      </div>
    </div>
  );
}
