"use client";

import { useEffect, useRef } from "react";
import { LogOut, ShieldCheck, UserCog, X } from "lucide-react";
import { logoutUser } from "@/lib/actions/user-auth";
import type { UserSocialLinks } from "@/lib/validation/articles";
import { AvatarUploader } from "@/components/forms/avatar-uploader";
import {
  ChangePasswordForm,
  DeleteAccountForm,
  SignOutEverywhereForm,
  ProfileSettingsForm,
} from "@/components/forms/profile-settings-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type OwnerAccountDetails = {
  id: string;
  name: string;
  username: string;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
  avatarUrlSecondary: string | null;
  bio: string | null;
  gender: string | null;
  pronouns: string | null;
  location: string | null;
  website: string | null;
  socialLinks: UserSocialLinks;
  googleConnected: boolean;
  hasPassword: boolean;
  role: "member" | "trusted" | "banned";
  verifiedBadge: boolean;
  yellowBadge: boolean;
};

export function ProfileEditorDialog({
  open,
  activeSection,
  onSectionChange,
  onClose,
  account,
}: {
  open: boolean;
  activeSection: "profile" | "account";
  onSectionChange: (section: "profile" | "account") => void;
  onClose: () => void;
  account: OwnerAccountDetails;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-label="Edit profile and account settings"
      className="m-auto max-h-[90dvh] w-[min(94vw,48rem)] overflow-hidden rounded-xl border border-line bg-ink p-0 text-paper shadow-2xl backdrop:bg-ink/85 backdrop:backdrop-blur-sm"
    >
      <div className="flex max-h-[90dvh] flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-line bg-forest/70 px-5 py-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSectionChange("profile")}
              className={cn(
                "inline-flex min-h-9 items-center gap-1.5 rounded-sm border px-3 py-1.5 text-xs font-medium transition-colors",
                activeSection === "profile"
                  ? "border-lime/50 bg-lime/10 text-lime"
                  : "border-line bg-ink/50 text-muted hover:text-paper",
              )}
            >
              <UserCog className="size-3.5" aria-hidden />
              Profile &amp; DP
            </button>
            <button
              type="button"
              onClick={() => onSectionChange("account")}
              className={cn(
                "inline-flex min-h-9 items-center gap-1.5 rounded-sm border px-3 py-1.5 text-xs font-medium transition-colors",
                activeSection === "account"
                  ? "border-lime/50 bg-lime/10 text-lime"
                  : "border-line bg-ink/50 text-muted hover:text-paper",
              )}
            >
              <ShieldCheck className="size-3.5" aria-hidden />
              Account &amp; Password
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile editor"
            className="inline-flex size-8 items-center justify-center rounded-sm border border-line text-muted transition-colors hover:border-paper/40 hover:text-paper"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-5 md:p-6">
          {activeSection === "profile" ? (
            <>
              <AvatarUploader name={account.name} currentAvatarUrl={account.avatarUrl} />
              {account.verifiedBadge ? (
                <div className="space-y-3 rounded-lg border border-line bg-forest/30 p-4">
                  <div><p className="text-sm font-medium text-paper">Animated profile picture</p><p className="mt-1 text-xs leading-5 text-muted">Upload a second photo. Blue-verified accounts show the two photos in a gentle 5-second crossfade across supported avatar surfaces.</p></div>
                  <AvatarUploader name={account.name} currentAvatarUrl={account.avatarUrlSecondary} target="secondary" />
                </div>
              ) : null}
              <ProfileSettingsForm
                initial={{
                  name: account.name,
                  username: account.username,
                  email: account.email,
                  bio: account.bio,
                  gender: account.gender,
                  pronouns: account.pronouns,
                  location: account.location,
                  website: account.website,
                  socialLinks: account.socialLinks,
                }}
                onSaved={() => onClose()}
              />
            </>
          ) : (
            <div className="space-y-6">
              <div className="space-y-4 rounded-lg border border-line bg-forest/40 p-5 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-xl text-paper">Private account details</h2>
                    <p className="mt-1 text-xs text-muted">
                      Only visible to you when signed in; never shown to visitors on /u/{account.username}.
                    </p>
                  </div>
                  {account.verifiedBadge ? (
                    <Badge tone="lime" title="Top ranking in search, reviews & article threads + instant publish">
                      Verified perks active
                    </Badge>
                  ) : null}
                </div>

                <dl className="grid gap-3 border-t border-line pt-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="label text-muted">Gmail</dt>
                    <dd className="mt-1 text-paper">{account.email ?? "Not linked"}</dd>
                  </div>
                  <div>
                    <dt className="label text-muted">Phone</dt>
                    <dd className="mt-1 text-paper">{account.phone ?? "Not linked"}</dd>
                  </div>
                  <div>
                    <dt className="label text-muted">Google Sign-In</dt>
                    <dd className="mt-1 text-paper">
                      {account.googleConnected ? "Connected" : "Not connected"}
                    </dd>
                  </div>
                  <div>
                    <dt className="label text-muted">Publishing role</dt>
                    <dd className="mt-1 text-paper">
                      {account.role === "trusted"
                        ? "Trusted author (instant publish)"
                        : "Standard member (first post reviewed)"}
                    </dd>
                  </div>
                </dl>
              </div>

              <ChangePasswordForm hasPassword={account.hasPassword} />

              <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line bg-forest/40 p-5">
                <div>
                  <p className="text-sm font-medium text-paper">Sign out of this browser</p>
                  <p className="text-xs text-muted">Clears your current session cookie.</p>
                </div>
                <form action={logoutUser}>
                  <input type="hidden" name="next" value="/articles" />
                  <Button type="submit" variant="outline" size="sm">
                    <LogOut className="size-3.5" aria-hidden />
                    Sign out
                  </Button>
                </form>
              </div>

              <SignOutEverywhereForm />

              <DeleteAccountForm
                username={account.username}
                hasPassword={account.hasPassword}
              />
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
