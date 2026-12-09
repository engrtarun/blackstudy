"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CircleUserRound,
  KeyRound,
  Laptop,
  MapPin,
  Plus,
  ShieldCheck,
  Smartphone,
  Tablet,
  Trash2,
  UserRoundPlus,
} from "lucide-react";
import {
  confirmAccountPassword,
  removeSavedUserAccount,
  revokeUserSession,
  signOutOtherDevices,
  switchUserAccount,
} from "@/lib/actions/account-switching";
import { ChangePasswordForm } from "@/components/forms/profile-settings-form";
import {
  forgetAccountOnDevice,
  getDeviceAccountIdsSnapshot,
  parseDeviceAccountIdsSnapshot,
  rememberAccountOnDevice,
  subscribeToDeviceAccounts,
} from "@/lib/device-accounts";
import type { SessionDisplayItem } from "@/lib/session-display";
import { formatDate, formatRelativeTime, initials } from "@/lib/utils";

type Account = {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
};

type CurrentAccount = Account & { hasPassword: boolean };

type SavedAccount = Account & { sessionId: string };

type AccountsNotice =
  | "removed"
  | "expired"
  | "signed-out"
  | "all-signed-out"
  | "unlocked"
  | "missing"
  | null;

type ReauthError = "wrong" | "required" | "locked" | "missing" | "origin" | null;

const NOTICE_COPY: Record<Exclude<AccountsNotice, null>, { text: string; success: boolean }> = {
  removed: { text: "Saved sign-in removed from this browser.", success: true },
  expired: {
    text: "That saved sign-in was already expired or removed.",
    success: false,
  },
  "signed-out": { text: "That device was signed out.", success: true },
  "all-signed-out": {
    text: "Every other device was signed out. This browser is still active.",
    success: true,
  },
  unlocked: {
    text: "Device management unlocked for 15 minutes.",
    success: true,
  },
  missing: { text: "That session was already gone.", success: false },
};

const REAUTH_COPY: Record<Exclude<ReauthError, null>, string> = {
  wrong: "That password does not match this account.",
  required: "Confirm your password again before changing devices.",
  locked: "Too many attempts. Try again in a few minutes.",
  missing: "Enter your current password.",
  origin: "That request could not be verified. Reload and try again.",
};

function AccountAvatar({ account, size = "size-12" }: { account: Account; size?: string }) {
  return account.avatarUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={account.avatarUrl} alt="" referrerPolicy="no-referrer" className={`${size} rounded-full object-cover`} />
  ) : (
    <span className={`${size} flex shrink-0 items-center justify-center rounded-full bg-card font-mono text-sm text-lime`} aria-hidden>
      {initials(account.name)}
    </span>
  );
}

function SessionDeviceIcon({ device }: { device: SessionDisplayItem["device"] }) {
  if (device === "mobile") return <Smartphone className="size-4" aria-hidden />;
  if (device === "tablet") return <Tablet className="size-4" aria-hidden />;
  return <Laptop className="size-4" aria-hidden />;
}

export function AccountManager({
  current,
  saved,
  sessions,
  currentSessionId,
  canManageSessions,
  notice,
  reauthError,
}: {
  current: CurrentAccount;
  saved: SavedAccount[];
  sessions: SessionDisplayItem[];
  currentSessionId: string | null;
  canManageSessions: boolean;
  notice: AccountsNotice;
  reauthError: ReauthError;
}) {
  const noticeCopy = notice ? NOTICE_COPY[notice] : null;
  const allowedAccountIdsSnapshot = useSyncExternalStore(
    subscribeToDeviceAccounts,
    getDeviceAccountIdsSnapshot,
    () => "[]",
  );
  const allowedAccountIds = useMemo(
    () => parseDeviceAccountIdsSnapshot(allowedAccountIdsSnapshot),
    [allowedAccountIdsSnapshot],
  );

  const savedOnThisDevice = useMemo(() => {
    const allowed = new Set(allowedAccountIds);
    const unique = new Map<string, SavedAccount>();
    for (const account of saved) {
      if (allowed.has(account.id) && !unique.has(account.id)) unique.set(account.id, account);
    }
    return Array.from(unique.values());
  }, [allowedAccountIds, saved]);

  const addCurrentAccountToThisDevice = () => {
    rememberAccountOnDevice(current.id);
  };

  const forgetSavedAccountFromThisDevice = (id: string) => {
    forgetAccountOnDevice(id);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href={`/u/${current.username}`} className="inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-paper">
        <ArrowLeft className="size-4" aria-hidden /> Back to profile
      </Link>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">Your sign-ins</p>
          <h1 className="font-serif text-3xl tracking-[-0.02em] text-paper sm:text-4xl">
            Manage accounts &amp; devices
          </h1>
          <p className="mt-2 max-w-xl text-sm text-muted">
            See where this account is signed in, sign out devices you do not recognise, and
            manage the password.
          </p>
        </div>
        <Link
          href={`/login?switch=1&next=${encodeURIComponent("/accounts")}`}
          onClick={addCurrentAccountToThisDevice}
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-lime px-4 text-sm font-semibold text-ink transition-transform hover:brightness-105 active:scale-[0.98]"
        >
          <UserRoundPlus className="size-4" aria-hidden /> Add account
        </Link>
      </div>

      {noticeCopy ? (
        <p
          role="status"
          className={
            noticeCopy.success
              ? "rounded-lg border border-lime/30 bg-lime/10 px-4 py-3 text-sm text-lime"
              : "rounded-lg border border-line bg-card px-4 py-3 text-sm text-muted"
          }
        >
          {noticeCopy.text}
        </p>
      ) : null}

      <div className="overflow-hidden rounded-lg border border-line bg-forest/60">
        <div className="border-b border-line px-4 py-3 sm:px-5">
          <p className="eyebrow">Accounts on this browser</p>
        </div>
        <div className="flex items-center gap-3 px-4 py-4 sm:px-5">
          <AccountAvatar account={current} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-paper">{current.name}</p>
            <p className="truncate text-sm text-muted">@{current.username}</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-lime/25 bg-lime/10 px-3 py-1.5 text-xs font-medium text-lime">
            <Check className="size-3.5" aria-hidden /> Active
          </span>
        </div>

        {savedOnThisDevice.length ? (
          <>
            <div className="border-y border-line px-4 py-3 sm:px-5">
              <p className="eyebrow">Saved on this browser</p>
            </div>
            <ul className="divide-y divide-line">
              {savedOnThisDevice.map((account) => (
                <li key={account.sessionId} className="flex flex-wrap items-center gap-3 px-4 py-4 sm:flex-nowrap sm:px-5">
                  <AccountAvatar account={account} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-paper">{account.name}</p>
                    <p className="truncate text-sm text-muted">@{account.username}</p>
                  </div>
                  <div className="flex w-full gap-2 sm:w-auto">
                    <form action={switchUserAccount} className="flex-1 sm:flex-none">
                      <input type="hidden" name="sessionId" value={account.sessionId} />
                      <input type="hidden" name="next" value="/accounts" />
                      <button type="submit" className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-line px-3 text-sm font-medium text-paper transition-colors hover:border-lime/40 hover:bg-card active:scale-[0.98] sm:w-auto">
                        <CircleUserRound className="size-4" aria-hidden /> Switch
                      </button>
                    </form>
                    <form action={removeSavedUserAccount} className="flex-1 sm:flex-none">
                      <input type="hidden" name="sessionId" value={account.sessionId} />
                      <button type="submit" onClick={() => forgetSavedAccountFromThisDevice(account.id)} className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-line px-3 text-sm text-muted transition-colors hover:border-red-400/40 hover:bg-red-400/10 hover:text-red-200 active:scale-[0.98] sm:w-auto">
                        <Trash2 className="size-4" aria-hidden /> Remove
                      </button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <div className="border-t border-line px-4 py-8 text-center sm:px-5">
            <span className="mx-auto mb-3 flex size-11 items-center justify-center rounded-full bg-card text-muted">
              <Laptop className="size-5" aria-hidden />
            </span>
            <p className="font-medium text-paper">No other accounts saved here</p>
            <p className="mt-1 text-sm text-muted">
              Add another account to switch between sign-ins on this browser.
            </p>
            <Link href={`/login?switch=1&next=${encodeURIComponent("/accounts")}`} onClick={addCurrentAccountToThisDevice} className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-lime hover:underline">
              <Plus className="size-4" aria-hidden /> Add another account
            </Link>
          </div>
        )}
      </div>

      <section className="overflow-hidden rounded-lg border border-line bg-forest/60" aria-labelledby="active-signins-heading">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
          <div>
            <p className="eyebrow">Account security</p>
            <h2 id="active-signins-heading" className="mt-1 font-serif text-xl tracking-[-0.02em] text-paper">
              Where you&apos;re signed in
            </h2>
            <p className="mt-1 max-w-xl text-sm text-muted">
              Browser, approximate location and sign-in method for every active session. Locations
              come from Cloudflare; we never store your raw IP address.
            </p>
          </div>
          {canManageSessions && sessions.length > 1 ? (
            <form action={signOutOtherDevices}>
              <button
                type="submit"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-line px-3 text-sm font-medium text-paper transition-colors hover:border-red-400/40 hover:bg-red-400/10 hover:text-red-200 active:scale-[0.98]"
              >
                <ShieldCheck className="size-4" aria-hidden /> Sign out other devices
              </button>
            </form>
          ) : null}
        </div>

        {!canManageSessions ? (
          <div className="border-b border-line bg-card/40 px-4 py-4 sm:px-5">
            <form action={confirmAccountPassword} className="flex flex-wrap items-end gap-3">
              <div className="min-w-[220px] flex-1">
                <label htmlFor="accounts-password" className="field-label mb-1.5 block">
                  Confirm your password to manage devices
                </label>
                <input
                  id="accounts-password"
                  name="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  className="field"
                />
                {reauthError ? (
                  <p role="alert" className="mt-1.5 text-sm text-[#e0a093]">
                    {REAUTH_COPY[reauthError]}
                  </p>
                ) : null}
              </div>
              <button
                type="submit"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-lime px-4 text-sm font-semibold text-ink transition-transform hover:brightness-105 active:scale-[0.98]"
              >
                <KeyRound className="size-4" aria-hidden /> Unlock device management
              </button>
            </form>
            <p className="mt-2 text-xs text-muted">
              Unlocked for 15 minutes. A fresh sign-in starts unlocked.
            </p>
          </div>
        ) : !current.hasPassword ? (
          <p className="border-b border-line px-4 py-3 text-xs text-muted sm:px-5">
            This account signs in with Google, so your Google session is the proof. Set a password
            below if you also want password login.
          </p>
        ) : null}

        <ul className="divide-y divide-line">
          {sessions.map((session) => {
            const isCurrent = session.id === currentSessionId;
            const lastActive = session.lastSeenAt ?? session.createdAt;
            return (
              <li key={session.id} className="flex flex-wrap items-start gap-3 px-4 py-4 sm:flex-nowrap sm:px-5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-card text-muted">
                  <SessionDeviceIcon device={session.device} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-paper">{session.deviceLabel}</p>
                    {isCurrent ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-lime/25 bg-lime/10 px-2 py-0.5 text-[11px] font-medium text-lime">
                        <Check className="size-3" aria-hidden /> This device
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3.5" aria-hidden />
                      {session.locationLabel ?? "Location not available"}
                    </span>
                    <span aria-hidden>·</span>
                    <span>{session.authLabel}</span>
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Signed in {formatDate(session.createdAt)}
                    {" · "}
                    Last active {formatRelativeTime(lastActive)}
                  </p>
                </div>
                {!isCurrent && canManageSessions ? (
                  <form action={revokeUserSession}>
                    <input type="hidden" name="sessionId" value={session.id} />
                    <button
                      type="submit"
                      className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-line px-3 text-sm text-muted transition-colors hover:border-red-400/40 hover:bg-red-400/10 hover:text-red-200 active:scale-[0.98]"
                    >
                      Sign out
                    </button>
                  </form>
                ) : null}
              </li>
            );
          })}
        </ul>

        {sessions.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted sm:px-5">
            No active sessions found. Reload the page if this looks wrong.
          </p>
        ) : null}
      </section>

      <ChangePasswordForm hasPassword={current.hasPassword} />

      <p className="text-xs leading-5 text-muted">
        Removing an account from this browser does not delete it or its content. Signing out a
        device revokes that server session immediately. Locations are approximate and may be
        missing for older sessions.
      </p>
    </div>
  );
}
