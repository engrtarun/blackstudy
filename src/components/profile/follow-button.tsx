"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, BellOff, Check, Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { toggleFollowEmailAlerts, toggleFollowUser } from "@/lib/actions/follows";
import { Button, buttonStyles } from "@/components/ui/button";
import { formatCompactCount } from "@/lib/utils";

export function FollowButton({
  targetUserId,
  targetUsername,
  initialFollowing,
  initialFollowerCount,
  viewerSignedIn,
  showCount = true,
  size = "sm",
}: {
  targetUserId: string;
  targetUsername: string;
  initialFollowing: boolean;
  initialFollowerCount: number;
  viewerSignedIn: boolean;
  showCount?: boolean;
  size?: "sm" | "md";
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [following, setFollowing] = useState(initialFollowing);
  const [followerCount, setFollowerCount] = useState(initialFollowerCount);
  const [pending, startTransition] = useTransition();

  if (!viewerSignedIn) {
    return (
      <Link
        href={`/login?next=${encodeURIComponent(pathname || `/u/${targetUsername}`)}`}
        className={buttonStyles({ variant: "primary", size })}
      >
        <UserPlus className="size-3.5" aria-hidden />
        <span>Follow</span>
        {showCount ? <span className="label opacity-80">({formatCompactCount(followerCount)})</span> : null}
      </Link>
    );
  }

  const handleToggle = () => {
    startTransition(async () => {
      const res = await toggleFollowUser(targetUserId);
      if (!res.ok) {
        if (res.error === "AUTH_REQUIRED") {
          router.push(`/login?next=${encodeURIComponent(pathname || `/u/${targetUsername}`)}`);
          return;
        }
        toast.error(res.error ?? "Could not update follow status.");
        return;
      }
      setFollowing(res.following);
      setFollowerCount(res.followerCount);
      toast.success(
        res.following
          ? `Following @${targetUsername}. Drop alerts & Gmail notifications enabled.`
          : `Unfollowed @${targetUsername}.`,
      );
      router.refresh();
    });
  };

  return (
    <Button
      type="button"
      variant={following ? "outline" : "primary"}
      size={size}
      disabled={pending}
      onClick={handleToggle}
      aria-pressed={following}
    >
      {pending ? (
        <Loader2 className="size-3.5 animate-spin" aria-hidden />
      ) : following ? (
        <Check className="size-3.5 text-lime" aria-hidden />
      ) : (
        <UserPlus className="size-3.5" aria-hidden />
      )}
      <span>{following ? "Following" : "Follow"}</span>
      {showCount ? <span className="label opacity-80">({formatCompactCount(followerCount)})</span> : null}
    </Button>
  );
}

export function FollowingEmailToggle({
  targetUserId,
  targetUsername,
  initialNotifyEmail,
}: {
  targetUserId: string;
  targetUsername: string;
  initialNotifyEmail: boolean;
}) {
  const router = useRouter();
  const [notifyEmail, setNotifyEmail] = useState(initialNotifyEmail);
  const [pending, startTransition] = useTransition();

  const toggleEmail = () => {
    const next = !notifyEmail;
    startTransition(async () => {
      const res = await toggleFollowEmailAlerts(targetUserId, next);
      if (!res.ok) {
        toast.error(res.error ?? "Could not update Gmail preference.");
        return;
      }
      setNotifyEmail(res.notifyEmail);
      toast.success(
        res.notifyEmail
          ? `Gmail alerts on for @${targetUsername}.`
          : `Gmail alerts paused for @${targetUsername}.`,
      );
      router.refresh();
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={toggleEmail}
        aria-pressed={notifyEmail}
      >
        {notifyEmail ? (
          <>
            <Bell className="size-3.5 text-lime" aria-hidden />
            <span>Gmail alerts: On</span>
          </>
        ) : (
          <>
            <BellOff className="size-3.5 text-muted" aria-hidden />
            <span>Gmail alerts: Off</span>
          </>
        )}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={pending}
        onClick={() => {
          startTransition(async () => {
            const res = await toggleFollowUser(targetUserId);
            if (res.ok) {
              toast.success(`Unfollowed @${targetUsername}.`);
              router.refresh();
            }
          });
        }}
      >
        Unfollow
      </Button>
    </div>
  );
}
