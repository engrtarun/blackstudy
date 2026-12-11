"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useFormStatus } from "react-dom";
import {
  Check,
  ChevronDown,
  Loader2,
  UserRoundPlus,
  UsersRound,
} from "lucide-react";
import { switchUserAccount } from "@/lib/actions/account-switching";
import { getDeviceAccountIds, rememberAccountOnDevice } from "@/lib/device-accounts";
import { authGeneration } from "@/lib/cache/auth-gen";
import { cachedFetchJson } from "@/lib/cache/cached-fetch";
import { cn, initials } from "@/lib/utils";
import { AvatarCycle } from "@/components/ui/avatar-cycle";

type Account = {
  sessionId: string;
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  avatarUrlSecondary?: string | null;
};

type AccountSummary = Omit<Account, "sessionId">;

function AccountAvatar({
  account,
  sizeClass = "size-8",
}: {
  account: AccountSummary;
  sizeClass?: string;
}) {
  if (account.avatarUrl) {
    return (
      <AvatarCycle src={account.avatarUrl} secondarySrc={account.avatarUrlSecondary} alt="" className={`${sizeClass} shrink-0 rounded-full`} />
    );
  }
  return (
    <span
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full bg-ink font-mono text-xs text-lime`}
      aria-hidden
    >
      {initials(account.name)}
    </span>
  );
}

function SwitchAccountButton({
  account,
}: {
  account: Account;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      role="menuitem"
      disabled={pending}
      className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm text-paper transition-colors hover:bg-card active:scale-[0.99] disabled:pointer-events-none disabled:opacity-70"
    >
      <AccountAvatar account={account} />
      <span className="min-w-0 flex-1 truncate">@{account.username}</span>
      {pending ? (
        <Loader2 className="size-3.5 animate-spin text-lime" aria-hidden />
      ) : (
        <UsersRound className="size-3.5 text-muted" aria-hidden />
      )}
    </button>
  );
}

export function ProfileAccountSwitcher({
  account,
  variant = "profile",
  expanded = true,
  profileActive = false,
  unreadCount = 0,
  placement,
  onNavigate,
}: {
  account: AccountSummary;
  variant?: "profile" | "sidebar" | "box";
  expanded?: boolean;
  profileActive?: boolean;
  unreadCount?: number;
  placement?: "bottom" | "right" | "top";
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);

  const inline = variant === "box";
  const menuPlacement = placement ?? (variant === "sidebar" ? "right" : variant === "box" ? "top" : "bottom");

  useEffect(() => {
    if (!open) return;
    let active = true;
    const controller = new AbortController();

    // Cached per auth generation: the switcher opening twice in a row (or a
    // quick account hop) reuses the browser copy instead of a Worker hit.
    cachedFetchJson<{ accounts?: Account[] }>("/api/auth/accounts", {
      signal: controller.signal,
      ttlMs: 20_000,
      staleMs: 90_000,
      varyKey: authGeneration(),
    })
      .then((data) => {
        if (!active) return;
        const allowedIds = new Set(getDeviceAccountIds());
        const uniqueAccounts = new Map<string, Account>();
        for (const saved of data.accounts ?? []) {
          if (allowedIds.has(saved.id) && !uniqueAccounts.has(saved.id)) {
            uniqueAccounts.set(saved.id, saved);
          }
        }
        setAccounts(Array.from(uniqueAccounts.values()));
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setAccounts([]);
        setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  const nextPath = pathname === "/write" ? "/articles" : pathname || "/articles";
  const addHref = `/login?switch=1&next=${encodeURIComponent(
    pathname.startsWith("/u/") ? "/articles" : nextPath,
  )}`;
  const switchDestination = (username: string) =>
    pathname.startsWith("/u/") ? `/u/${username}` : nextPath;

  const close = () => {
    setOpen(false);
    onNavigate?.();
  };

  const toggle = () => {
    if (!open) setLoading(true);
    setOpen((value) => !value);
  };

  const menuClassName = cn(
    "z-50 rounded-xl border border-line bg-forest/95 p-2 shadow-2xl backdrop-blur-md",
    inline
      ? "mt-2 w-full"
      : menuPlacement === "right"
        ? "absolute bottom-0 left-[calc(100%+10px)] w-64"
        : menuPlacement === "top"
          ? "absolute bottom-[calc(100%+8px)] left-0 w-[min(19rem,calc(100vw-2rem))]"
          : "absolute left-0 top-[calc(100%+8px)] w-[min(19rem,calc(100vw-2rem))]",
  );

  const trigger =
    variant === "sidebar" ? (
      <div
        className={cn(
          "flex h-11 w-full items-center overflow-hidden rounded-lg text-sm transition-colors duration-150",
          open || profileActive
            ? "bg-card font-semibold text-paper"
            : "font-medium text-muted hover:bg-card/75 hover:text-paper",
        )}
      >
        <Link
          href={`/u/${account.username}`}
          onClick={close}
          aria-label={`Open profile @${account.username}`}
          aria-current={profileActive ? "page" : undefined}
          title={!expanded ? `Profile (@${account.username})` : `Open profile @${account.username}`}
          className="flex min-w-0 flex-1 items-center gap-3 overflow-hidden py-0 pl-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-lime"
        >
          <span className="relative flex size-6 shrink-0 items-center justify-center">
            <AccountAvatar account={account} sizeClass="size-6 border border-line" />
            {unreadCount > 0 ? (
              <span
                aria-label={`${unreadCount} unread notifications`}
                className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-ink bg-lime"
              />
            ) : null}
          </span>
          <span
            className={cn(
              "min-w-0 flex-1 truncate whitespace-nowrap transition-opacity duration-150",
              expanded ? "opacity-100" : "opacity-0",
            )}
          >
            @{account.username}
          </span>
        </Link>
        <button
          type="button"
          aria-label={open ? "Close account menu" : "Open account menu"}
          aria-haspopup="menu"
          aria-expanded={open}
          title="Switch account"
          aria-hidden={!expanded}
          tabIndex={expanded ? 0 : -1}
          onClick={toggle}
          className={cn(
            "flex h-full shrink-0 items-center justify-center overflow-hidden text-muted transition-[width,opacity,color] hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-lime",
            expanded ? "w-10 opacity-100" : "pointer-events-none w-0 opacity-0",
          )}
        >
          <ChevronDown className={cn("size-4 transition-transform", open ? "rotate-180" : "")} aria-hidden />
        </button>
      </div>
    ) : variant === "box" ? (
      <button
        type="button"
        aria-label={`Account menu, currently @${account.username}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
        className="flex w-full items-center gap-2.5 rounded-md py-1 text-left transition-colors hover:bg-card/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime"
      >
        <AccountAvatar account={account} sizeClass="size-9 border border-line" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-paper">{account.name}</span>
          <span className="label block truncate text-muted">@{account.username}</span>
        </span>
        <ChevronDown
          className={cn("size-4 shrink-0 text-muted transition-transform", open ? "rotate-180" : "")}
          aria-hidden
        />
      </button>
    ) : (
      <button
        type="button"
        aria-label={`Switch account, currently @${account.username}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
        className="inline-flex max-w-full items-center gap-1 rounded-md py-1 text-left transition-colors hover:text-lime focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime"
      >
        <span className="truncate font-sans text-base font-bold tracking-tight text-paper sm:text-lg">
          {account.username}
        </span>
        <ChevronDown
          className={cn("size-4 shrink-0 text-muted transition-transform", open ? "rotate-180" : "")}
          aria-hidden
        />
      </button>
    );

  return (
    <div ref={rootRef} className={cn(inline ? "w-full" : "relative", variant === "profile" && "max-w-full")}>
      {trigger}

      {open ? (
        <div role="menu" aria-label="Switch account" className={menuClassName}>
          <p className="eyebrow px-2.5 py-1">Accounts</p>
          <Link
            href={`/u/${account.username}`}
            role="menuitem"
            onClick={close}
            className="mb-1 flex items-center gap-2.5 rounded-md bg-card px-2.5 py-2 text-sm text-paper"
          >
            <AccountAvatar account={account} />
            <span className="min-w-0 flex-1 truncate">@{account.username}</span>
            <span className="label flex items-center gap-1 text-lime">
              <Check className="size-3" aria-hidden /> Active
            </span>
          </Link>

          {loading ? (
            <p className="px-2.5 py-2 text-xs text-muted">Loading saved accounts…</p>
          ) : null}

          {!loading && accounts.filter((saved) => saved.id !== account.id).length === 0 ? (
            <p className="px-2.5 py-2 text-xs text-muted">No other saved accounts yet.</p>
          ) : null}

          {accounts
            .filter((saved) => saved.id !== account.id)
            .map((saved) => (
              <form action={switchUserAccount} key={saved.sessionId}>
                <input type="hidden" name="sessionId" value={saved.sessionId} />
                <input type="hidden" name="next" value={switchDestination(saved.username)} />
                <SwitchAccountButton account={saved} />
              </form>
            ))}

          <Link
            href={addHref}
            role="menuitem"
            onClick={() => {
              rememberAccountOnDevice(account.id);
              close();
            }}
            className="mt-1 flex items-center gap-2 border-t border-line px-2.5 py-2.5 text-sm font-medium text-lime hover:bg-card"
          >
            <UserRoundPlus className="size-4" aria-hidden /> Add account
          </Link>
          <Link
            href="/accounts"
            role="menuitem"
            onClick={close}
            className="block rounded-md px-2.5 py-2 text-sm text-muted hover:bg-card hover:text-paper"
          >
            Manage accounts &amp; devices
          </Link>
        </div>
      ) : null}
    </div>
  );
}
