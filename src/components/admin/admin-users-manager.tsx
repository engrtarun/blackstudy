"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  ChevronDown,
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
import { Button, buttonStyles } from "@/components/ui/button";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { YellowVerifiedBadge } from "@/components/ui/yellow-verified-badge";
import { roleLabel } from "@/components/admin/admin-ui";
import { formatDate, formatRelativeTime, initials } from "@/lib/utils";

export type AdminUserRowData = AdminUserItem & {
  sessions: SessionDisplayItem[];
};

const menuItemClass =
  "flex w-full items-center gap-2 rounded-sm px-3 py-2 text-left text-xs text-paper hover:bg-card";

function SessionDeviceIcon({ device }: { device: SessionDisplayItem["device"] }) {
  if (device === "mobile") return <Smartphone className="size-4" aria-hidden />;
  if (device === "tablet") return <Tablet className="size-4" aria-hidden />;
  return <Laptop className="size-4" aria-hidden />;
}

function ContactLine({ user }: { user: AdminUserItem }) {
  const contact = user.email ?? user.phone ?? "No contact saved";
  return <span className="truncate">{contact}</span>;
}

export function CreateAdminUserPanel() {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(createAdminUser, idleState);

  return (
    <div className="rounded-sm border border-line">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <span className="inline-flex items-center gap-2 text-sm font-medium text-paper">
          <Plus className="size-4 text-lime" aria-hidden />
          New account
          <span className="hidden text-xs font-normal text-muted sm:inline">
            create a member without the public signup flow
          </span>
        </span>
        <ChevronDown
          className={`size-4 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>

      {open ? (
        <form
          action={action}
          className="space-y-5 border-t border-line px-4 py-5"
          aria-busy={pending}
        >
          <FormMessage state={state} />

          <fieldset className="space-y-4">
            <legend className="label text-muted">Identity</legend>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label htmlFor="adm-new-name" className="field-label mb-1.5 block">
                  Full name
                </label>
                <input
                  id="adm-new-name"
                  name="name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={50}
                  className="field"
                  aria-invalid={Boolean(state.errors?.name) || undefined}
                  aria-describedby={state.errors?.name ? "adm-new-name-error" : undefined}
                />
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
            </div>
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="label text-muted">Access</legend>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                  Role
                </label>
                <select id="adm-new-role" name="role" defaultValue="member" className="field">
                  <option value="member">Member</option>
                  <option value="trusted">Trusted, publishes instantly</option>
                  <option value="banned">Banned</option>
                </select>
              </div>

              <div className="flex items-end pb-2">
                <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-paper">
                  <input type="checkbox" name="verifiedBadge" className="size-4 accent-[#1D9BF0]" />
                  <span>Grant blue tick</span>
                </label>
              </div>
            </div>
          </fieldset>

          <div>
            <label htmlFor="adm-new-bio" className="field-label mb-1.5 block">
              Bio, optional
            </label>
            <input id="adm-new-bio" name="bio" type="text" maxLength={280} className="field" />
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
            <p className="text-xs text-muted">
              The password is hashed before it reaches D1. Share it with the member once.
            </p>
            <SubmitButton pendingLabel="Creating…">Create account</SubmitButton>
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
      className="mt-4 space-y-5 border-t border-line pt-5"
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
            <option value="member">Member</option>
            <option value="trusted">Trusted, publishes instantly</option>
            <option value="banned">Banned</option>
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

        <div className="sm:col-span-2">
          <label htmlFor={`u-pw-${user.id}`} className="field-label mb-1.5 block">
            Set a new password, optional
          </label>
          <input
            id={`u-pw-${user.id}`}
            name="newPassword"
            type="password"
            minLength={10}
            placeholder="Leave blank to keep the current password"
            className="field text-sm"
          />
          <p className="mt-1.5 text-xs leading-5 text-muted">
            Passwords are PBKDF2 hashes and cannot be viewed. Setting one signs the member out of
            every device.
          </p>
          <FieldError errors={state.errors} name="newPassword" id={`u-pw-err-${user.id}`} />
        </div>

        <div className="flex items-end pb-2">
          <label className="inline-flex cursor-pointer items-start gap-2.5 text-sm text-paper">
            <input
              type="checkbox"
              name="verifiedBadge"
              defaultChecked={user.verifiedBadge}
              className="mt-0.5 size-4 accent-[#1D9BF0]"
            />
            <span>
              <span className="inline-flex items-center gap-1.5">
                Blue tick <VerifiedBadge size="xs" />
              </span>
              <span className="mt-0.5 block text-xs leading-5 text-muted">
                Ranks first in search and article threads. Publishes without the first-article
                queue.
              </span>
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

      <div className="flex justify-end border-t border-line pt-4">
        <SubmitButton pendingLabel="Saving…">Save changes</SubmitButton>
      </div>
    </form>
  );
}

function AdminUserSessions({ user }: { user: AdminUserRowData }) {
  return (
    <div className="mt-4 border-t border-line pt-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-paper">Active sign-ins</p>
          <p className="mt-1 max-w-xl text-xs leading-5 text-muted">
            Browser and coarse location from Cloudflare. Revoking a device only removes that
            session.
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
            <Button type="submit" size="sm" variant="outline">
              <LogOut className="size-3.5" aria-hidden />
              Sign out all
            </Button>
          </form>
        ) : null}
      </div>

      {user.sessions.length > 0 ? (
        <ul className="mt-2 divide-y divide-line border-t border-line">
          {user.sessions.map((session) => (
            <li key={session.id} className="flex flex-wrap items-center gap-3 py-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-sm border border-line bg-forest text-muted">
                <SessionDeviceIcon device={session.device} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-paper">{session.deviceLabel}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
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
              <form action={revokeAdminUserSession}>
                <input type="hidden" name="userId" value={user.id} />
                <input type="hidden" name="sessionId" value={session.id} />
                <Button type="submit" size="sm" variant="ghost">
                  Sign out
                </Button>
              </form>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 border-t border-line pt-3 text-sm text-muted">
          Nothing signed in right now.
        </p>
      )}
    </div>
  );
}

export function AdminUserRow({ user }: { user: AdminUserRowData }) {
  const [editing, setEditing] = useState(false);
  const [signInsOpen, setSignInsOpen] = useState(false);
  const searchParams = useSearchParams();
  const listPath = `/admin/users${
    searchParams.toString() ? `?${searchParams.toString()}` : ""
  }`;
  const detailHref = `/admin/users/${user.id}?from=${encodeURIComponent(listPath)}`;
  const signInLabel = user.hasGoogle
    ? user.hasPassword
      ? "Google and password"
      : "Google only"
    : "Password";

  return (
    <li className="border-t border-line py-4 first:border-t-0">
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
        <div className="flex min-w-0 items-start gap-3">
          {user.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.avatarUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="size-10 shrink-0 rounded-full border border-line object-cover"
            />
          ) : (
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-forest font-mono text-xs text-lime">
              {initials(user.name)}
            </span>
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Link
                href={detailHref}
                className="font-serif text-lg leading-tight text-paper hover:text-lime"
              >
                {user.name}
              </Link>
              {user.verifiedBadge ? <VerifiedBadge size="sm" /> : null}
              {user.yellowBadge ? <YellowVerifiedBadge size="sm" /> : null}
              <Badge
                tone={
                  user.role === "banned" ? "warning" : user.role === "trusted" ? "lime" : "neutral"
                }
              >
                {roleLabel(user.role)}
              </Badge>
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
              <Link
                href={`/u/${user.username}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-0.5 font-mono text-lime hover:underline"
              >
                @{user.username}
                <ArrowUpRight className="size-3" aria-hidden />
              </Link>
              <span aria-hidden>·</span>
              <ContactLine user={user} />
              <span aria-hidden>·</span>
              <span>{signInLabel}</span>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted">
              <span>
                <span className="font-mono text-paper">{user.articleCount}</span> articles
              </span>
              <span>
                <span className="font-mono text-paper">{user.followerCount}</span> followers
              </span>
              <span>
                <span className="font-mono text-paper">{user.sessions.length}</span> active
              </span>
              <span>Joined {formatDate(user.createdAt)}</span>
            </div>

            {user.bio ? (
              <p className="mt-1.5 line-clamp-1 max-w-2xl text-xs leading-5 text-paper/75">
                {user.bio}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 md:justify-end">
          <Link
            href={detailHref}
            className={buttonStyles({ size: "sm", variant: "outline" })}
          >
            Open
          </Link>

          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setSignInsOpen((value) => !value);
              setEditing(false);
            }}
            aria-expanded={signInsOpen}
          >
            Sign-ins ({user.sessions.length})
          </Button>

          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setEditing((value) => !value);
              setSignInsOpen(false);
            }}
            aria-expanded={editing}
          >
            {editing ? "Close" : "Edit"}
          </Button>

          <details className="group relative">
            <summary className="inline-flex h-8 cursor-pointer list-none select-none items-center gap-1.5 rounded-sm border border-transparent px-3 text-[0.75rem] font-medium text-muted transition-colors hover:bg-card hover:text-paper [&::-webkit-details-marker]:hidden">
              More
              <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <div className="absolute right-0 z-20 mt-1 w-56 rounded-sm border border-line bg-forest p-1 shadow-xl">
              <form action={toggleUserVerifiedBadge}>
                <input type="hidden" name="id" value={user.id} />
                <input type="hidden" name="nextVerified" value={user.verifiedBadge ? "0" : "1"} />
                <button type="submit" className={menuItemClass}>
                  {user.verifiedBadge ? "Remove blue tick" : "Grant blue tick"}
                </button>
              </form>
              <form action={toggleUserYellowBadge}>
                <input type="hidden" name="id" value={user.id} />
                <input type="hidden" name="nextYellow" value={user.yellowBadge ? "0" : "1"} />
                <button type="submit" className={menuItemClass}>
                  {user.yellowBadge ? "Remove yellow tick" : "Grant yellow tick"}
                </button>
              </form>
              <div className="my-1 border-t border-line" />
              <form
                action={deleteAdminUser}
                onSubmit={(event) => {
                  if (
                    !window.confirm(
                      `Delete @${user.username} and all their articles permanently?`,
                    )
                  ) {
                    event.preventDefault();
                  }
                }}
              >
                <input type="hidden" name="id" value={user.id} />
                <button
                  type="submit"
                  className="flex w-full items-center gap-2 rounded-sm px-3 py-2 text-left text-xs text-[#f0b4a6] hover:bg-[#2a1714] hover:text-white"
                >
                  <Trash2 className="size-3.5" aria-hidden />
                  Delete account
                </button>
              </form>
            </div>
          </details>
        </div>
      </div>

      {editing ? <AdminUserEditForm user={user} /> : null}
      {signInsOpen ? <AdminUserSessions user={user} /> : null}
    </li>
  );
}
