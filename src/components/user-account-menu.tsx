"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogIn, LogOut, PenSquare, UserPlus } from "lucide-react";
import { logoutUser } from "@/lib/actions/user-auth";
import { buttonStyles } from "@/components/ui/button";
import { initials } from "@/lib/utils";

type AuthSummary = {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  unreadNotifications?: number;
};

function UserAvatar({
  user,
  sizeClass = "size-6",
}: {
  user: AuthSummary;
  sizeClass?: string;
}) {
  if (user.avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={user.avatarUrl}
        alt={user.name}
        referrerPolicy="no-referrer"
        className={`${sizeClass} shrink-0 rounded-full border border-line object-cover`}
      />
    );
  }
  return (
    <span
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full border border-line bg-forest font-mono text-[0.65rem] text-lime`}
    >
      {initials(user.name)}
    </span>
  );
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
      <Link
        href={`/u/${user.username}`}
        aria-label={`Open profile for ${user.name} (@${user.username})`}
        title={`${user.name} (@${user.username})`}
        className="relative inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-forest/70 p-0.5 transition-colors hover:border-lime/60"
      >
        <UserAvatar user={user} sizeClass="size-full border-0" />
        {(user.unreadNotifications ?? 0) > 0 ? (
          <span
            aria-label={`${user.unreadNotifications} unread drop notifications`}
            className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-ink bg-lime"
          />
        ) : null}
      </Link>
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
      <div className="flex items-center justify-between gap-2">
        <Link href={`/u/${user.username}`} onClick={onNavigate} className="flex min-w-0 items-center gap-2.5 group">
          <UserAvatar user={user} sizeClass="size-8" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-paper group-hover:text-lime">{user.name}</p>
            <p className="label truncate text-muted">@{user.username}</p>
          </div>
        </Link>
        <form action={logoutUser}>
          <input type="hidden" name="next" value={pathname === "/write" ? "/articles" : pathname} />
          <button
            type="submit"
            onClick={onNavigate}
            aria-label="Sign out"
            title="Sign out"
            className="inline-flex size-8 items-center justify-center rounded-sm border border-line text-muted hover:border-paper/40 hover:text-paper"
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
