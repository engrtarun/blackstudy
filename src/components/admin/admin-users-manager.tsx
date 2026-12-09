"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  ExternalLink,
  Laptop,
  LogOut,
  MapPin,
  Plus,
  Smartphone,
  Tablet,
  Trash2,
} from "lucide-react";
import type { AdminUserItem } from "@/db/article-queries";
import type { SessionDisplayItem } from "@/lib/session-display";
import {
  createAdminUser,
  deleteAdminUser,
  revokeAdminUserSession,
  revokeAllAdminUserSessions,
  toggleUserVerifiedBadge,
  toggleUserYellowBadge,
  updateAdminUser,
} from "@/lib/actions/admin-users";
import { idleState } from "@/lib/validation";
import { FieldError, FormMessage } from "@/components/forms/form-parts";
import { SubmitButton } from "@/components/forms/submit-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { YellowVerifiedBadge } from "@/components/ui/yellow-verified-badge";
import { formatDate, formatRelativeTime, initials } from "@/lib/utils";

export type AdminUserRowData = AdminUserItem & {
  sessions: SessionDisplayItem[];
};

function SessionDeviceIcon({ device }: { device: SessionDisplayItem["device"] }) {
  if (device === "mobile") return <Smartphone className="size-4" aria-hidden />;
  if (device === "tablet") return <Tablet className="size-4" aria-hidden />;
  return <Laptop className="size-4" aria-hidden />;
}


export function CreateAdminUserPanel() {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(createAdminUser, idleState);

  return (
    <div className="rounded-lg border border-line bg-forest/40 p-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between text-left text-sm font-medium text-paper hover:text-lime"
      >
        <span className="inline-flex items-center gap-2">
          <Plus className="size-4 text-lime" aria-hidden />
          Create new user account
        </span>
        <ChevronDown
          className={`size-4 text-muted transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>

      {open ? (
        <form action={action} className="mt-4 space-y-4 border-t border-line pt-4" aria-busy={pending}>
          <FormMessage state={state} />

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="adm-new-name" className="field-label mb-1.5 block">
                Full name
              </label>
              <input id="adm-new-name" name="name" type="text" required minLength={2} maxLength={50} className="field" aria-invalid={Boolean(state.errors?.name) || undefined} aria-describedby={state.errors?.name ? "adm-new-name-error" : undefined} />
              <FieldError errors={state.errors} name="name" id="adm-new-name-error" />
            </div>

            <div>
              <label htmlFor="adm-new-username" className="field-label mb-1.5 block">
                Username
              </label>
              <input
                id="adm-new-username"
                name="username"
                type="text"
                required
                minLength={3}
                maxLength={30}
                placeholder="tarun"
                className="field font-mono text-sm"
                aria-invalid={Boolean(state.errors?.username) || undefined}
                aria-describedby={state.errors?.username ? "adm-new-username-error" : undefined}
              />
              <FieldError errors={state.errors} name="username" id="adm-new-username-error" />
            </div>

            <div>
              <label htmlFor="adm-new-contact" className="field-label mb-1.5 block">
                Gmail or phone
              </label>
              <input
                id="adm-new-contact"
                name="contact"
                type="text"
                required
                placeholder="name@gmail.com or 9876543210"
                className="field"
                aria-invalid={Boolean(state.errors?.contact) || undefined}
                aria-describedby={state.errors?.contact ? "adm-new-contact-error" : undefined}
              />
              <FieldError errors={state.errors} name="contact" id="adm-new-contact-error" />
            </div>

            <div>
              <label htmlFor="adm-new-password" className="field-label mb-1.5 block">
                Password
              </label>
              <input
                id="adm-new-password"
                name="password"
                type="password"
                required
                minLength={10}
                maxLength={128}
                className="field"
                aria-invalid={Boolean(state.errors?.password) || undefined}
                aria-describedby={state.errors?.password ? "adm-new-password-error" : undefined}
              />
              <FieldError errors={state.errors} name="password" id="adm-new-password-error" />
            </div>

            <div>
              <label htmlFor="adm-new-role" className="field-label mb-1.5 block">
                Account role
              </label>
              <select id="adm-new-role" name="role" defaultValue="member" className="field">
                <option value="member">member (standard)</option>
                <option value="trusted">trusted (instant publish)</option>
                <option value="banned">banned</option>
              </select>
            </div>

            <div className="flex items-end pb-2">
              <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-paper">
                <input
                  type="checkbox"
                  name="verifiedBadge"
                  className="size-4 accent-[#1D9BF0]"
                />
                <span>Grant blue verified tick</span>
              </label>
            </div>
          </div>

          <div>
            <label htmlFor="adm-new-bio" className="field-label mb-1.5 block">
              Bio (optional)
            </label>
            <input id="adm-new-bio" name="bio" type="text" maxLength={280} className="field" />
          </div>

          <div className="flex justify-end">
            <SubmitButton pendingLabel="Creating…">Create user</SubmitButton>
          </div>
        </form>
      ) : null}
    </div>
  );
}

function AdminUserEditForm({ user }: { user: AdminUserItem }) {
  const [state, action, pending] = useActionState(updateAdminUser, idleState);

  return (
    <form
      action={action}
      className="mt-4 space-y-4 rounded-md border border-line bg-ink/60 p-4"
      aria-busy={pending}
    >
      <input type="hidden" name="id" value={user.id} />
      <FormMessage state={state} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label htmlFor={`u-name-${user.id}`} className="field-label mb-1.5 block">
            Display name
          </label>
          <input
            id={`u-name-${user.id}`}
            name="name"
            type="text"
            required
            defaultValue={user.name}
            className="field text-sm"
          />
          <FieldError errors={state.errors} name="name" id={`u-name-err-${user.id}`} />
        </div>

        <div>
          <label htmlFor={`u-handle-${user.id}`} className="field-label mb-1.5 block">
            Username
          </label>
          <input
            id={`u-handle-${user.id}`}
            name="username"
            type="text"
            required
            defaultValue={user.username}
            className="field font-mono text-sm"
          />
          <FieldError errors={state.errors} name="username" id={`u-handle-err-${user.id}`} />
        </div>

        <div>
          <label htmlFor={`u-role-${user.id}`} className="field-label mb-1.5 block">
            Role
          </label>
          <select id={`u-role-${user.id}`} name="role" defaultValue={user.role} className="field text-sm">
            <option value="member">member (standard)</option>
            <option value="trusted">trusted (instant publish)</option>
            <option value="banned">banned</option>
          </select>
        </div>

        <div>
          <label htmlFor={`u-email-${user.id}`} className="field-label mb-1.5 block">
            Gmail
          </label>
          <input
            id={`u-email-${user.id}`}
            name="email"
            type="text"
            defaultValue={user.email ?? ""}
            placeholder="user@gmail.com"
            className="field text-sm"
          />
          <FieldError errors={state.errors} name="email" id={`u-email-err-${user.id}`} />
        </div>

        <div>
          <label htmlFor={`u-phone-${user.id}`} className="field-label mb-1.5 block">
            Phone
          </label>
          <input
            id={`u-phone-${user.id}`}
            name="phone"
            type="text"
            defaultValue={user.phone ?? ""}
            placeholder="+919876543210"
            className="field text-sm"
          />
          <FieldError errors={state.errors} name="phone" id={`u-phone-err-${user.id}`} />
        </div>

        <div>
          <label htmlFor={`u-pw-${user.id}`} className="field-label mb-1.5 block">
            New password (optional reset)
          </label>
          <input
            id={`u-pw-${user.id}`}
            name="newPassword"
            type="password"
            minLength={10}
            placeholder="Leave blank to keep current"
            className="field text-sm"
          />
          <p className="mt-1.5 text-xs leading-5 text-muted">
            Passwords are stored as PBKDF2 hashes and cannot be viewed. A new password signs the
            user out of every active device.
          </p>
          <FieldError errors={state.errors} name="newPassword" id={`u-pw-err-${user.id}`} />
        </div>

        <div>
          <label htmlFor={`u-loc-${user.id}`} className="field-label mb-1.5 block">
            Location
          </label>
          <input
            id={`u-loc-${user.id}`}
            name="location"
            type="text"
            defaultValue={user.location ?? ""}
            className="field text-sm"
          />
        </div>

        <div>
          <label htmlFor={`u-web-${user.id}`} className="field-label mb-1.5 block">
            Website
          </label>
          <input
            id={`u-web-${user.id}`}
            name="website"
            type="url"
            defaultValue={user.website ?? ""}
            className="field text-sm"
          />
          <FieldError errors={state.errors} name="website" id={`u-web-err-${user.id}`} />
        </div>

        <div className="flex items-end pb-2">
          <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-paper">
            <input
              type="checkbox"
              name="verifiedBadge"
              defaultChecked={user.verifiedBadge}
              className="size-4 accent-[#1D9BF0]"
            />
            <span className="inline-flex items-center gap-1.5">
              Blue verified tick <VerifiedBadge size="xs" /> — verified users rank first in search, reviews & article threads, and publish directly.
            </span>
          </label>
        </div>
      </div>

      <div>
        <label htmlFor={`u-bio-${user.id}`} className="field-label mb-1.5 block">
          Bio
        </label>
        <input
          id={`u-bio-${user.id}`}
          name="bio"
          type="text"
          maxLength={280}
          defaultValue={user.bio ?? ""}
          className="field text-sm"
        />
      </div>

      <div className="flex justify-end">
        <SubmitButton pendingLabel="Saving…">Save user</SubmitButton>
      </div>
    </form>
  );
}

function AdminUserSessions({ user }: { user: AdminUserRowData }) {
  return (
    <div className="mt-4 rounded-md border border-line bg-ink/60 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-paper">Active sign-ins</p>
          <p className="mt-1 text-xs leading-5 text-muted">
            Browser, approximate location and sign-in method from Cloudflare. Passwords are hashed
            and cannot be viewed; use Edit to reset one.
          </p>
        </div>
        {user.sessions.length > 0 ? (
          <form
            action={revokeAllAdminUserSessions}
            onSubmit={(event) => {
              if (!window.confirm(`Sign @${user.username} out of every device?`)) {
                event.preventDefault();
              }
            }}
          >
            <input type="hidden" name="userId" value={user.id} />
            <Button type="submit" size="sm" variant="danger">
              <LogOut className="size-3.5" aria-hidden />
              Sign out all devices
            </Button>
          </form>
        ) : null}
      </div>

      {user.sessions.length > 0 ? (
        <ul className="mt-3 divide-y divide-line border-t border-line">
          {user.sessions.map((session) => (
            <li key={session.id} className="flex flex-wrap items-start gap-3 py-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-sm border border-line bg-forest text-muted">
                <SessionDeviceIcon device={session.device} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-paper">{session.deviceLabel}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3" aria-hidden />
                    {session.locationLabel ?? "Location unavailable"}
                  </span>
                  <span aria-hidden>·</span>
                  <span>{session.authLabel}</span>
                </p>
                <p className="mt-1 text-xs text-muted">
                  Signed in {formatDate(session.createdAt)}
                  {" · "}
                  Last active {session.lastSeenAt ? formatRelativeTime(session.lastSeenAt) : "unknown"}
                </p>
              </div>
              <form action={revokeAdminUserSession}>
                <input type="hidden" name="userId" value={user.id} />
                <input type="hidden" name="sessionId" value={session.id} />
                <Button type="submit" size="sm" variant="outline">
                  Sign out
                </Button>
              </form>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 border-t border-line pt-3 text-sm text-muted">
          No active sessions right now. Expired rows are pruned automatically.
        </p>
      )}
    </div>
  );
}

export function AdminUserRow({ user }: { user: AdminUserRowData }) {
  const [editing, setEditing] = useState(false);
  const [signInsOpen, setSignInsOpen] = useState(false);

  return (
    <li className="border-t border-line py-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-start gap-3.5">
          {user.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.avatarUrl}
              alt={user.name}
              referrerPolicy="no-referrer"
              className="size-11 shrink-0 rounded-full border border-line object-cover"
            />
          ) : (
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-forest font-mono text-xs text-lime">
              {initials(user.name)}
            </span>
          )}

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-serif text-lg text-paper">{user.name}</span>
              {user.verifiedBadge ? <VerifiedBadge size="sm" /> : null}
              {user.yellowBadge ? <YellowVerifiedBadge size="sm" /> : null}
              <Link
                href={`/u/${user.username}`}
                target="_blank"
                className="label inline-flex items-center gap-1 text-lime hover:underline"
              >
                @{user.username}
                <ExternalLink className="size-3" aria-hidden />
              </Link>
              <Badge
                tone={
                  user.role === "banned"
                    ? "warning"
                    : user.role === "trusted"
                      ? "lime"
                      : "neutral"
                }
              >
                {user.role}
              </Badge>
            </div>

            <p className="label text-muted">
              {[
                user.email,
                user.phone,
                user.location,
                `${user.articleCount} articles`,
                `${user.followerCount} followers`,
                user.hasPassword ? "password set" : "Google-only",
                `${user.sessions.length} active sign-in${user.sessions.length === 1 ? "" : "s"}`,
                `Joined ${formatDate(user.createdAt)}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {user.bio ? <p className="line-clamp-1 text-xs text-paper/80">{user.bio}</p> : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form action={toggleUserVerifiedBadge}>
            <input type="hidden" name="id" value={user.id} />
            <input type="hidden" name="nextVerified" value={user.verifiedBadge ? "0" : "1"} />
            <Button
              type="submit"
              size="sm"
              variant={user.verifiedBadge ? "outline" : "primary"}
            >
              {user.verifiedBadge ? "Remove blue tick" : "Grant blue tick"}
            </Button>
          </form>

          <form action={toggleUserYellowBadge}>
            <input type="hidden" name="id" value={user.id} />
            <input type="hidden" name="nextYellow" value={user.yellowBadge ? "0" : "1"} />
            <Button type="submit" size="sm" variant="outline">
              {user.yellowBadge ? "Remove yellow tick" : "Grant yellow tick"}
            </Button>
          </form>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setSignInsOpen((v) => !v)}
            aria-expanded={signInsOpen}
          >
            Sign-ins ({user.sessions.length})
          </Button>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setEditing((v) => !v)}
            aria-expanded={editing}
          >
            {editing ? "Close edit" : "Edit"}
          </Button>

          <form
            action={deleteAdminUser}
            onSubmit={(e) => {
              if (!window.confirm(`Delete @${user.username} and all their articles permanently?`)) {
                e.preventDefault();
              }
            }}
          >
            <input type="hidden" name="id" value={user.id} />
            <Button type="submit" size="sm" variant="danger">
              <Trash2 className="size-3.5" aria-hidden />
              Delete
            </Button>
          </form>
        </div>
      </div>

      {editing ? <AdminUserEditForm user={user} /> : null}
      {signInsOpen ? <AdminUserSessions user={user} /> : null}
    </li>
  );
}
