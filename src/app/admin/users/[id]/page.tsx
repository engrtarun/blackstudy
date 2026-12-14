import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Download,
  KeyRound,
  Laptop,
  LockKeyhole,
  LogOut,
  Mail,
  MapPin,
  ShieldOff,
  Smartphone,
  Tablet,
  Trash2,
} from "lucide-react";
import { getAdminUserDetail, getAdminDiary } from "@/db/admin-ops-queries";
import { logAdminAction } from "@/lib/admin-audit";
import { cleanAuditReason } from "@/lib/admin-audit-format";
import {
  clearUserAvatarAction,
  clearUserBioAction,
  clearUserWebsiteAction,
  deleteDiaryEntryAction,
  disableDiaryAiAction,
  resetDiaryLockAction,
  resetFollowerOffsetAction,
  revokeCreatorTokensAction,
  revokeUserSessionAction,
  revokeUserSessionsAction,
  sendUserPasswordResetAction,
  setUserBadgeAction,
  setUserRoleAction,
} from "@/lib/actions/admin-ops";
import { listActiveSessionsForUsers } from "@/lib/session-queries";
import { toSessionDisplay, type SessionDisplayItem } from "@/lib/session-display";
import { getAdminSession } from "@/lib/security";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { YellowVerifiedBadge } from "@/components/ui/yellow-verified-badge";
import {
  AdminNotice,
  AdminPanel,
  roleLabel,
} from "@/components/admin/admin-ui";
import { formatDate, formatRelativeTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "User detail",
  robots: { index: false, follow: false },
};

const DONE_MESSAGES: Record<string, string> = {
  role: "Role updated.",
  badge: "Badge updated.",
  sessions: "Sessions signed out.",
  "session-revoked": "That device was signed out.",
  "creator-tokens": "Creator MCP tokens revoked.",
  "reset-sent": "Reset code emailed to the account's Gmail.",
  "diary-ai-off": "Diary AI sharing forced off.",
  "diary-entry-deleted": "Diary page deleted. The deletion is in the audit ledger.",
  "diary-lock-reset": "Diary PIN reset. The owner must set a new PIN.",
  "avatar-cleared": "Avatar cleared.",
  "bio-cleared": "Bio cleared.",
  "website-cleared": "Website cleared.",
  "followers-reset": "Follower offset reset to zero.",
};

const ERROR_MESSAGES: Record<string, string> = {
  origin: "That request could not be verified. Reload and try again.",
  invalid: "The form data was invalid.",
  missing: "That account no longer exists.",
  "no-email": "This account has no Gmail, so a reset code cannot be sent.",
  "email-not-configured": "Email delivery is not configured on this Worker.",
  "email-failed": "The email provider refused the reset message.",
  "reason-required":
    "Add a reason of at least 3 characters. It is stored in the audit ledger.",
};

function DeviceIcon({ device }: { device: SessionDisplayItem["device"] }) {
  if (device === "mobile") return <Smartphone className="size-4" aria-hidden />;
  if (device === "tablet") return <Tablet className="size-4" aria-hidden />;
  return <Laptop className="size-4" aria-hidden />;
}

function SidebarRows({ items }: { items: { label: string; value: React.ReactNode }[] }) {
  return (
    <dl className="divide-y divide-line">
      {items.map((item) => (
        <div key={item.label} className="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0">
          <dt className="text-xs text-muted">{item.label}</dt>
          <dd className="min-w-0 text-right text-xs text-paper">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export default async function AdminUserDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");

  const { id } = await params;
  const sp = await searchParams;
  const done = typeof sp.done === "string" ? sp.done : "";
  const error = typeof sp.error === "string" ? sp.error : "";
  const count = typeof sp.count === "string" ? Number(sp.count) : null;
  const viewDiary = sp.view === "diary";
  const reason = cleanAuditReason(sp.reason);
  const from =
    typeof sp.from === "string" && sp.from.startsWith("/admin/users") ? sp.from : "/admin/users";

  const user = await getAdminUserDetail(id);
  if (!user) notFound();

  const sessionsByUser = await listActiveSessionsForUsers([user.id]);
  const sessions = (sessionsByUser.get(user.id) ?? []).map(toSessionDisplay);

  let diary: Awaited<ReturnType<typeof getAdminDiary>> | null = null;
  let auditBlocked = false;
  if (viewDiary && reason) {
    const logged = await logAdminAction({
      action: "diary.view",
      targetType: "user",
      targetId: user.id,
      targetLabel: `@${user.username}`,
      reason,
      metadata: { entries: user.diaryEntryCount },
    });
    if (logged) {
      diary = await getAdminDiary(user.id);
    } else {
      auditBlocked = true;
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <Link
          href={from}
          className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-lime"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          {from === "/admin/users" ? "All users" : "Back to results"}
        </Link>

        <div className="mt-4 flex flex-wrap items-start justify-between gap-x-8 gap-y-4 border-b border-line pb-6">
          <div className="flex min-w-0 items-start gap-4">
            {user.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.avatarUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="size-14 shrink-0 rounded-full border border-line object-cover"
              />
            ) : (
              <span className="flex size-14 shrink-0 items-center justify-center rounded-full border border-line bg-forest font-mono text-sm text-lime">
                {user.username.slice(0, 2).toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h1 className="font-serif text-3xl tracking-[-0.02em] text-paper">{user.name}</h1>
                {user.verifiedBadge ? <VerifiedBadge size="sm" /> : null}
                {user.yellowBadge ? <YellowVerifiedBadge size="sm" /> : null}
                <Badge
                  tone={
                    user.role === "banned"
                      ? "warning"
                      : user.role === "trusted"
                        ? "lime"
                        : "neutral"
                  }
                >
                  {roleLabel(user.role)}
                </Badge>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                <a
                  href={`/u/${user.username}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-lime hover:underline"
                >
                  @{user.username}
                  <ArrowUpRight className="size-3" aria-hidden />
                </a>
                <span>{user.email ?? user.phone ?? "No contact saved"}</span>
                <span>Joined {formatDate(user.createdAt)}</span>
              </div>
              <p className="mt-1 text-xs text-muted">
                {user.articleCount} articles · {user.followerCount} followers ·{" "}
                {user.diaryEntryCount} diary pages · {sessions.length} active sign-ins
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <a
              href={`/admin/users/${user.id}/export?scope=profile`}
              className={buttonStyles({ size: "sm", variant: "outline" })}
            >
              <Download className="size-3.5" aria-hidden />
              Export JSON
            </a>
            <a
              href={`/u/${user.username}`}
              target="_blank"
              rel="noreferrer"
              className={buttonStyles({ size: "sm", variant: "ghost" })}
            >
              Public profile
              <ArrowUpRight className="size-3.5" aria-hidden />
            </a>
          </div>
        </div>
      </div>

      {DONE_MESSAGES[done] ? (
        <AdminNotice tone="success">
          {DONE_MESSAGES[done]}
          {count !== null && Number.isFinite(count) ? ` (${count})` : ""}
        </AdminNotice>
      ) : null}
      {ERROR_MESSAGES[error] ? <AdminNotice tone="danger">{ERROR_MESSAGES[error]}</AdminNotice> : null}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <div className="min-w-0 space-y-8">
          {/* Diary ------------------------------------------------------------ */}
          <section id="diary" className="scroll-mt-24">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
              <div>
                <h2 className="font-serif text-2xl text-paper">Diary</h2>
                <p className="mt-1 max-w-xl text-xs leading-5 text-muted">
                  Private pages need a stated reason. Each open writes an audit row with that
                  reason and a salted IP hash.
                </p>
              </div>
              <p className="label text-muted">{user.diaryEntryCount} pages</p>
            </div>

            {viewDiary && diary ? (
              <div className="mt-4 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-lime/30 bg-lime/5 px-4 py-3">
                  <p className="text-sm text-paper">
                    <BookOpen className="mr-2 inline size-4 text-lime" aria-hidden />
                    {diary.settingsTitle}
                    <span className="ml-2 text-xs text-muted">reason: {reason}</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={`/admin/users/${user.id}/export?scope=diary&reason=${encodeURIComponent(
                        reason ?? "",
                      )}`}
                      className={buttonStyles({ size: "sm", variant: "outline" })}
                    >
                      <Download className="size-3.5" aria-hidden />
                      Export diary
                    </a>
                    <Link
                      href={`/admin/users/${user.id}`}
                      className={buttonStyles({ size: "sm", variant: "ghost" })}
                    >
                      Close
                    </Link>
                  </div>
                </div>

                {diary.entries.length === 0 ? (
                  <p className="border-t border-line pt-4 text-sm text-muted">
                    This account has not written a private page.
                  </p>
                ) : (
                  <ol className="border-t border-line">
                    {diary.entries.map((entry) => (
                      <li key={entry.id} className="border-b border-line py-5">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h3 className="font-serif text-lg text-paper">
                            {entry.title || "Untitled page"}
                          </h3>
                          <p className="font-mono text-xs text-muted">
                            {entry.entryDate}
                            {entry.mood ? ` · ${entry.mood}` : ""}
                          </p>
                        </div>
                        {entry.tags.length > 0 ? (
                          <p className="mt-1 font-mono text-[0.7rem] text-lime">
                            {entry.tags.map((tag) => `#${tag}`).join(" ")}
                          </p>
                        ) : null}
                        <p className="mt-3 max-w-[68ch] whitespace-pre-wrap break-words text-sm leading-7 text-paper/90">
                          {entry.body}
                        </p>
                        <form
                          action={deleteDiaryEntryAction}
                          className="mt-4 flex flex-wrap items-end gap-2"
                        >
                          <input type="hidden" name="userId" value={user.id} />
                          <input type="hidden" name="entryId" value={entry.id} />
                          <input type="hidden" name="scope" value="private" />
                          <label className="text-[0.7rem] text-muted">
                            Delete reason
                            <input
                              name="reason"
                              required
                              minLength={3}
                              maxLength={240}
                              className="field mt-1 h-8 w-60 text-xs"
                              placeholder="Why is this page being deleted?"
                            />
                          </label>
                          <Button type="submit" size="sm" variant="danger">
                            <Trash2 className="size-3.5" aria-hidden />
                            Delete page
                          </Button>
                        </form>
                      </li>
                    ))}
                  </ol>
                )}

                {diary.shared.length > 0 ? (
                  <div>
                    <h3 className="font-serif text-xl text-paper">Shared books</h3>
                    <p className="mt-1 max-w-xl text-xs leading-5 text-muted">
                      These books include another member&apos;s writing, shown under the same
                      audited reason.
                    </p>
                    <ul className="mt-3 border-t border-line">
                      {diary.shared.map((book) => (
                        <li key={book.id} className="border-b border-line py-4">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <h4 className="text-sm font-medium text-paper">{book.title}</h4>
                            <p className="font-mono text-[0.7rem] text-muted">
                              {book.status} · @{book.ownerUsername ?? "?"} and @
                              {book.invitedUsername ?? "?"}
                            </p>
                          </div>
                          {book.entries.length === 0 ? (
                            <p className="mt-2 text-xs text-muted">No pages in this book.</p>
                          ) : (
                            <ul className="mt-2 divide-y divide-line">
                              {book.entries.map((entry) => (
                                <li key={entry.id} className="py-3">
                                  <p className="text-xs text-muted">
                                    {entry.entryDate} · @{entry.authorUsername ?? "unknown"}
                                    {entry.title ? ` · ${entry.title}` : ""}
                                  </p>
                                  <p className="mt-1.5 max-w-[68ch] whitespace-pre-wrap break-words text-sm leading-7 text-paper/90">
                                    {entry.body}
                                  </p>
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : (
              <form
                method="get"
                action={`/admin/users/${user.id}`}
                className="mt-4 rounded-sm border border-line bg-forest/40 p-5"
              >
                <input type="hidden" name="view" value="diary" />
                <label htmlFor="diary-reason" className="field-label mb-1.5 block">
                  Reason for opening private diary content
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    id="diary-reason"
                    name="reason"
                    required
                    minLength={3}
                    maxLength={240}
                    defaultValue={error === "reason-required" ? "" : (reason ?? "")}
                    placeholder="e.g. user report about self-harm content"
                    className="field min-w-[240px] flex-1"
                  />
                  <Button type="submit" variant="outline">
                    <BookOpen className="size-4" aria-hidden />
                    Open diary
                  </Button>
                </div>
                {auditBlocked ? (
                  <p className="mt-2 text-xs text-[#e7b37a]">
                    The audit write failed, so the diary stayed closed. Check D1 and retry.
                  </p>
                ) : null}
                <p className="mt-2 text-[0.7rem] leading-5 text-muted">
                  This reason is shown to future auditors. Do not paste diary text here.
                </p>
              </form>
            )}
          </section>

          {/* Sessions --------------------------------------------------------- */}
          <section>
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
              <h2 className="font-serif text-2xl text-paper">Signed-in devices</h2>
              <p className="label text-muted">{sessions.length} active</p>
            </div>
            {sessions.length === 0 ? (
              <p className="border-b border-line py-4 text-sm text-muted">
                No active sessions. Expired rows are pruned automatically.
              </p>
            ) : (
              <ul className="divide-y divide-line border-b border-line">
                {sessions.map((session) => (
                  <li key={session.id} className="flex flex-wrap items-start gap-3 py-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-sm border border-line bg-forest text-muted">
                      <DeviceIcon device={session.device} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-paper">{session.deviceLabel}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3" aria-hidden />
                          {session.locationLabel ?? "Location unavailable"}
                        </span>
                        <span aria-hidden>·</span>
                        <span>{session.authLabel}</span>
                        <span aria-hidden>·</span>
                        <span>
                          Last seen {formatRelativeTime(session.lastSeenAt ?? session.createdAt)}
                        </span>
                      </p>
                    </div>
                    <form action={revokeUserSessionAction} className="shrink-0">
                      <input type="hidden" name="id" value={user.id} />
                      <input type="hidden" name="sessionId" value={session.id} />
                      <input type="hidden" name="reason" value="Admin signed one device out" />
                      <Button type="submit" size="sm" variant="ghost">
                        Sign out
                      </Button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Sidebar ------------------------------------------------------------ */}
        <aside className="space-y-4 lg:sticky lg:top-20">
          <AdminPanel title="Account">
            <SidebarRows
              items={[
                { label: "Role", value: roleLabel(user.role) },
                {
                  label: "Sign-in",
                  value: user.hasGoogle
                    ? user.hasPassword
                      ? "Google + password"
                      : "Google only"
                    : "Password",
                },
                { label: "Password", value: user.hasPassword ? "Hash stored" : "None" },
                { label: "Creator tokens", value: String(user.creatorTokenCount) },
                { label: "Diary AI", value: user.diaryAiEnabled ? "On, by user" : "Off" },
                { label: "Diary book", value: user.diaryTitle ?? "Default" },
                {
                  label: "Diary PIN",
                  value: user.diaryLockEnabled ? "Locked" : "No PIN",
                },
                { label: "Follower offset", value: String(user.followerOffset) },
                { label: "Updated", value: formatRelativeTime(user.updatedAt) },
              ]}
            />
          </AdminPanel>

          <AdminPanel
            title="Diary lock"
            description="Reset only. The PIN itself is a one-way hash and cannot be read."
          >
            <dl className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted">Status</dt>
                <dd className="text-paper">{user.diaryLockEnabled ? "PIN is on" : "No PIN set"}</dd>
              </div>
              {user.diaryLockEnabled ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted">Last changed</dt>
                    <dd className="text-paper">
                      {user.diaryLockChangedAt ? formatRelativeTime(user.diaryLockChangedAt) : "—"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted">Wrong tries</dt>
                    <dd className="text-paper">{user.diaryLockFailedAttempts}</dd>
                  </div>
                  {/* eslint-disable-next-line react-hooks/purity -- admin view compares against the render time */}
                  {user.diaryLockLockedUntil && Date.parse(user.diaryLockLockedUntil) > Date.now() ? (
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-muted">Cooling down</dt>
                      <dd className="text-[#f0c5ba]">
                        until {formatRelativeTime(user.diaryLockLockedUntil)}
                      </dd>
                    </div>
                  ) : null}
                </>
              ) : null}
            </dl>

            <form action={resetDiaryLockAction} className="mt-3 grid gap-2">
              <input type="hidden" name="id" value={user.id} />
              <label htmlFor="diary-lock-reason" className="text-[0.7rem] leading-5 text-muted">
                Reason for the reset
              </label>
              <input
                id="diary-lock-reason"
                name="reason"
                required
                minLength={3}
                maxLength={240}
                placeholder="Verified by email to the account owner"
                className="min-h-10 rounded-sm border border-line bg-forest px-3 text-sm text-paper outline-none focus:border-lime"
              />
              <Button
                type="submit"
                size="sm"
                variant="outline"
                disabled={!user.diaryLockEnabled}
                className="w-full justify-start"
              >
                <LockKeyhole className="size-3.5" aria-hidden />
                Reset diary PIN
              </Button>
            </form>
            <p className="mt-3 flex gap-1.5 text-[0.7rem] leading-5 text-muted">
              <KeyRound className="mt-0.5 size-3 shrink-0" aria-hidden />
              Clearing the PIN also signs out every unlocked diary session, deletes device keys and
              revokes open AI grants. The owner sees this in their lock history.
            </p>
          </AdminPanel>

          <AdminPanel title="Role" description="Banning also signs the account out everywhere.">
            <div className="grid gap-2">
              {(["member", "trusted", "banned"] as const).map((role) => (
                <form key={role} action={setUserRoleAction}>
                  <input type="hidden" name="id" value={user.id} />
                  <input type="hidden" name="role" value={role} />
                  <input type="hidden" name="reason" value="Changed from user detail" />
                  <Button
                    type="submit"
                    size="sm"
                    variant={user.role === role ? "primary" : "outline"}
                    disabled={user.role === role}
                    className="w-full justify-start"
                  >
                    {role === "banned" ? "Ban account" : role === "trusted" ? "Make trusted" : "Make member"}
                  </Button>
                </form>
              ))}
            </div>
          </AdminPanel>

          <AdminPanel title="Badges">
            <div className="grid gap-2">
              <form action={setUserBadgeAction}>
                <input type="hidden" name="id" value={user.id} />
                <input type="hidden" name="badge" value="blue" />
                <input type="hidden" name="value" value={user.verifiedBadge ? "0" : "1"} />
                <input type="hidden" name="reason" value="Badge changed from user detail" />
                <Button
                  type="submit"
                  size="sm"
                  variant={user.verifiedBadge ? "outline" : "primary"}
                  className="w-full justify-start"
                >
                  {user.verifiedBadge ? "Remove blue tick" : "Grant blue tick"}
                </Button>
              </form>
              <form action={setUserBadgeAction}>
                <input type="hidden" name="id" value={user.id} />
                <input type="hidden" name="badge" value="yellow" />
                <input type="hidden" name="value" value={user.yellowBadge ? "0" : "1"} />
                <input type="hidden" name="reason" value="Badge changed from user detail" />
                <Button type="submit" size="sm" variant="outline" className="w-full justify-start">
                  {user.yellowBadge ? "Remove yellow tick" : "Grant yellow tick"}
                </Button>
              </form>
            </div>
          </AdminPanel>

          <AdminPanel title="Security" description="Passwords are hashes. Reset, never reveal.">
            <div className="grid gap-2">
              <form action={sendUserPasswordResetAction}>
                <input type="hidden" name="id" value={user.id} />
                <input type="hidden" name="reason" value="Admin-initiated password reset" />
                <Button
                  type="submit"
                  size="sm"
                  variant="outline"
                  disabled={!user.email}
                  className="w-full justify-start"
                >
                  <Mail className="size-3.5" aria-hidden />
                  Email reset code
                </Button>
              </form>
              <form action={revokeUserSessionsAction}>
                <input type="hidden" name="id" value={user.id} />
                <input type="hidden" name="reason" value="Admin signed the account out" />
                <Button
                  type="submit"
                  size="sm"
                  variant="outline"
                  disabled={sessions.length === 0}
                  className="w-full justify-start"
                >
                  <LogOut className="size-3.5" aria-hidden />
                  Sign out all devices
                </Button>
              </form>
              <form action={revokeCreatorTokensAction}>
                <input type="hidden" name="id" value={user.id} />
                <input type="hidden" name="reason" value="Admin revoked Creator MCP tokens" />
                <Button
                  type="submit"
                  size="sm"
                  variant="outline"
                  disabled={user.creatorTokenCount === 0}
                  className="w-full justify-start"
                >
                  <ShieldOff className="size-3.5" aria-hidden />
                  Revoke Creator tokens
                </Button>
              </form>
              <form action={disableDiaryAiAction}>
                <input type="hidden" name="id" value={user.id} />
                <input type="hidden" name="reason" value="Admin disabled diary AI sharing" />
                <Button
                  type="submit"
                  size="sm"
                  variant="outline"
                  disabled={!user.diaryAiEnabled}
                  className="w-full justify-start"
                >
                  <ShieldOff className="size-3.5" aria-hidden />
                  Force diary AI off
                </Button>
              </form>
            </div>
            <p className="mt-3 flex gap-1.5 text-[0.7rem] leading-5 text-muted">
              <KeyRound className="mt-0.5 size-3 shrink-0" aria-hidden />
              The operator password is an environment secret, not an account field. Rotation is on
              the Ops page.
            </p>
          </AdminPanel>

          <AdminPanel title="Profile cleanup" description="Clears one field. The account stays.">
            <div className="grid grid-cols-2 gap-2">
              {[
                { action: clearUserAvatarAction, label: "Avatar", disabled: !user.avatarUrl },
                { action: clearUserBioAction, label: "Bio", disabled: !user.bio },
                { action: clearUserWebsiteAction, label: "Website", disabled: !user.website },
                {
                  action: resetFollowerOffsetAction,
                  label: "Offset",
                  disabled: user.followerOffset === 0,
                },
              ].map((item) => (
                <form key={item.label} action={item.action}>
                  <input type="hidden" name="id" value={user.id} />
                  <input type="hidden" name="reason" value="Profile cleanup from user detail" />
                  <Button
                    type="submit"
                    size="sm"
                    variant="outline"
                    disabled={item.disabled}
                    className="w-full"
                  >
                    {item.label}
                  </Button>
                </form>
              ))}
            </div>
          </AdminPanel>
        </aside>
      </div>
    </div>
  );
}
