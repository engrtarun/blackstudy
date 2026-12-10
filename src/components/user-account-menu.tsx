"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import posthog from "posthog-js";
import { LogIn, LogOut, PenSquare, UserPlus } from "lucide-react";
import { logoutUser } from "@/lib/actions/user-auth";
import { ProfileAccountSwitcher } from "@/components/profile/profile-account-switcher";
import { buttonStyles } from "@/components/ui/button";

type AuthSummary = {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  avatarUrlSecondary: string | null;
  unreadNotifications?: number;
};

/**
 * Keep PostHog's identity in step with the signed-in BlackStudy account. The
 * database user id is the distinct id; name and username are person properties.
 * posthog-js persists identity, so identify only runs when the id changes and
 * reset only runs when an identified visitor has signed out.
 */
function syncPostHogIdentity(user: AuthSummary | null) {
  if (!posthog.__loaded) return;
  if (user?.id) {
    if (posthog.get_distinct_id() === user.id) return;
    // Switching straight between accounts must not merge the two people.
    if (posthog.get_property("$user_state") === "identified") posthog.reset();
    posthog.identify(user.id, { name: user.name, username: user.username });
  } else if (posthog.get_property("$user_state") === "identified") {
    posthog.reset();
  }
}

export function useAuthUser() {
  const pathname = usePathname();
  const [user, setUser] = useState<AuthSummary | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    const loadUser = () => {
      fetch("/api/auth/me", { cache: "no-store" })
        .then((res) =>
          res.ok
            ? (res.json() as Promise<{ user?: AuthSummary | null }>)
            : Promise.resolve<{ user?: AuthSummary | null }>({ user: null }),
        )
        .then((data) => {
          if (active) setUser(data.user ?? null);
          if (active) syncPostHogIdentity(data.user ?? null);
        })
        .catch(() => {
          if (active) setUser(null);
        });
    };

    loadUser();
    const handleChanged = () => loadUser();
    window.addEventListener("blackstudy:auth-changed", handleChanged);
    return () => {
      active = false;
      window.removeEventListener("blackstudy:auth-changed", handleChanged);
    };
  }, [pathname]);

  return user;
}

export function TopbarAccountActions() {
  const user = useAuthUser();

  if (user === undefined || !user) {
    return (
      <Link
        href="/login"
        aria-label="Sign in"
        className={buttonStyles({
          variant: "outline",
          size: "sm",
          className: "inline-flex shrink-0 whitespace-nowrap h-9 px-2.5 text-xs sm:px-3 sm:text-sm",
        })}
      >
        <LogIn className="size-3.5" aria-hidden />
        <span className="hidden sm:inline">Sign in</span>
      </Link>
    );
  }

  return (
    <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 lg:hidden">
      <Link
        href="/write"
        aria-label="Write"
        className={buttonStyles({
          variant: "primary",
          size: "sm",
          className: "h-9 px-2.5 sm:px-3",
        })}
      >
        <PenSquare className="size-3.5" aria-hidden />
        <span className="hidden sm:inline">Write</span>
      </Link>
      {/* No avatar here: the phone dock already carries the profile DP (with
          its unread dot), and desktop hands off to SidebarAccountBox. */}
    </div>
  );
}

export function SidebarAccountBox({ onNavigate }: { onNavigate?: () => void }) {
  const user = useAuthUser();
  const pathname = usePathname();

  if (user === undefined) {
    return (
      <div className="flex flex-wrap gap-2">
        <Link
          href="/login"
          onClick={onNavigate}
          className={buttonStyles({ variant: "outline", size: "sm", className: "flex-1" })}
        >
          <LogIn className="size-3.5" aria-hidden />
          Sign in
        </Link>
        <Link
          href="/signup"
          onClick={onNavigate}
          className={buttonStyles({ variant: "primary", size: "sm", className: "flex-1" })}
        >
          <UserPlus className="size-3.5" aria-hidden />
          Sign up
        </Link>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="space-y-2.5">
        <div className="flex gap-2">
          <Link
            href="/login"
            onClick={onNavigate}
            className={buttonStyles({ variant: "outline", size: "sm", className: "flex-1" })}
          >
            <LogIn className="size-3.5" aria-hidden />
            Sign in
          </Link>
          <Link
            href="/signup"
            onClick={onNavigate}
            className={buttonStyles({ variant: "primary", size: "sm", className: "flex-1" })}
          >
            <UserPlus className="size-3.5" aria-hidden />
            Sign up
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <ProfileAccountSwitcher
            variant="box"
            account={{
              id: user.id,
              name: user.name,
              username: user.username,
              avatarUrl: user.avatarUrl,
              avatarUrlSecondary: user.avatarUrlSecondary,
            }}
            onNavigate={onNavigate}
          />
        </div>
        <form action={logoutUser}>
          <input type="hidden" name="next" value={pathname === "/write" ? "/articles" : pathname} />
          <button
            type="submit"
            onClick={onNavigate}
            aria-label="Sign out"
            title="Sign out"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-sm border border-line text-muted hover:border-paper/40 hover:text-paper"
          >
            <LogOut className="size-3.5" aria-hidden />
          </button>
        </form>
      </div>
      <div className="flex gap-2">
        <Link
          href="/write"
          onClick={onNavigate}
          className={buttonStyles({ variant: "primary", size: "sm", className: "flex-1" })}
        >
          <PenSquare className="size-3.5" aria-hidden />
          Write
        </Link>
        <Link
          href={`/u/${user.username}`}
          onClick={onNavigate}
          className={buttonStyles({ variant: "outline", size: "sm" })}
        >
          Profile
        </Link>
      </div>
    </div>
  );
}
