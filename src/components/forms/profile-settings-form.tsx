"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, Loader2, Plus, Trash2, X as XIcon } from "lucide-react";
import { changeUserPassword, updateProfile } from "@/lib/actions/profile";
import { idleState } from "@/lib/validation";
import type { UserSocialLinks } from "@/lib/validation/articles";
import { FieldError, FormMessage } from "@/components/forms/form-parts";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button, buttonStyles } from "@/components/ui/button";

type AsyncCheckResult = {
  handle: string;
  status: "checking" | "ok" | "error";
  message: string;
};

type CustomLinkRow = { label: string; url: string };

const USERNAME_CLIENT_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{2,29}$/;

export function ProfileSettingsForm({
  initial,
  onSaved,
}: {
  initial: {
    name: string;
    username: string;
    email: string | null;
    bio: string | null;
    location: string | null;
    website: string | null;
    socialLinks: UserSocialLinks;
  };
  onSaved?: (nextUsername: string) => void;
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState(updateProfile, idleState);
  const savedFromAction =
    state.status === "success"
      ? state.message?.match(/\/u\/([A-Za-z0-9_-]+)/)?.[1]
      : undefined;
  const savedUsername = savedFromAction ?? initial.username;

  const [nameInput, setNameInput] = useState(initial.name);
  const [usernameInput, setUsernameInput] = useState(initial.username);
  const [emailInput, setEmailInput] = useState(initial.email ?? "");
  const [bioInput, setBioInput] = useState(initial.bio ?? "");
  const [locationInput, setLocationInput] = useState(initial.location ?? "");
  const [asyncCheck, setAsyncCheck] = useState<AsyncCheckResult | null>(null);

  const [website, setWebsite] = useState(initial.website ?? "");
  const [github, setGithub] = useState(initial.socialLinks.github ?? "");
  const [linkedin, setLinkedin] = useState(initial.socialLinks.linkedin ?? "");
  const [instagram, setInstagram] = useState(initial.socialLinks.instagram ?? "");
  const [youtube, setYoutube] = useState(initial.socialLinks.youtube ?? "");
  const [xLink, setXLink] = useState(initial.socialLinks.x ?? "");
  const [customLinks, setCustomLinks] = useState<CustomLinkRow[]>(
    initial.socialLinks.customLinks?.length ? initial.socialLinks.customLinks : [],
  );

  const cleanDraftHandle = usernameInput.trim();
  const sameHandle = cleanDraftHandle.toLowerCase() === savedUsername.toLowerCase();

  useEffect(() => {
    if (!cleanDraftHandle || sameHandle || !USERNAME_CLIENT_RE.test(cleanDraftHandle)) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setAsyncCheck({ handle: cleanDraftHandle, status: "checking", message: "Checking" });
      try {
        const res = await fetch(
          `/api/profile/username?username=${encodeURIComponent(cleanDraftHandle)}`,
          { cache: "no-store", signal: controller.signal },
        );
        const data = (await res.json()) as { available?: boolean; reason?: string };
        if (controller.signal.aborted) return;
        setAsyncCheck({
          handle: cleanDraftHandle,
          status: data.available ? "ok" : "error",
          message: data.reason || (data.available ? "Available" : "Already taken"),
        });
      } catch {
        if (!controller.signal.aborted) {
          setAsyncCheck(null);
        }
      }
    }, 260);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [cleanDraftHandle, sameHandle]);

  useEffect(() => {
    if (state.status === "success") {
      window.dispatchEvent(new Event("blackstudy:auth-changed"));
      if (savedFromAction && savedFromAction !== initial.username) {
        router.replace(`/u/${savedFromAction}`);
      } else {
        router.refresh();
      }
      onSaved?.(savedFromAction ?? initial.username);
    }
  }, [state.status, state.message, savedFromAction, initial.username, onSaved, router]);

  const availability = !cleanDraftHandle
    ? { status: "idle" as const, message: "" }
    : sameHandle
      ? { status: "ok" as const, message: "Current handle" }
      : !USERNAME_CLIENT_RE.test(cleanDraftHandle)
        ? {
            status: "error" as const,
            message: "3–30 chars: letters, numbers, underscores or hyphens.",
          }
        : asyncCheck && asyncCheck.handle === cleanDraftHandle
          ? { status: asyncCheck.status, message: asyncCheck.message }
          : { status: "checking" as const, message: "Checking" };

  const addCustomLink = () => {
    if (customLinks.length >= 5) return;
    setCustomLinks((prev) => [...prev, { label: "", url: "" }]);
  };

  const updateCustomLink = (index: number, field: keyof CustomLinkRow, value: string) => {
    setCustomLinks((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item)),
    );
  };

  const removeCustomLink = (index: number) => {
    setCustomLinks((prev) => prev.filter((_, idx) => idx !== index));
  };

  const socialFields = [
    { id: "prof-github", name: "github", label: "GitHub", value: github, setValue: setGithub, placeholder: "https://github.com/username" },
    { id: "prof-linkedin", name: "linkedin", label: "LinkedIn", value: linkedin, setValue: setLinkedin, placeholder: "https://linkedin.com/in/username" },
    { id: "prof-instagram", name: "instagram", label: "Instagram", value: instagram, setValue: setInstagram, placeholder: "https://instagram.com/username" },
    { id: "prof-youtube", name: "youtube", label: "YouTube", value: youtube, setValue: setYoutube, placeholder: "https://youtube.com/@channel" },
    { id: "prof-x", name: "x", label: "X / Twitter", value: xLink, setValue: setXLink, placeholder: "https://x.com/username" },
  ];

  const previewHandle = cleanDraftHandle || savedUsername;

  return (
    <form action={action} className="space-y-6 rounded-lg border border-line bg-forest/40 p-5 md:p-6" aria-busy={pending}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="eyebrow">Public creator card</p>
          <p className="mt-1 text-sm text-muted">
            Updates appear at <span className="font-mono text-paper">/u/{savedUsername}</span>.
          </p>
        </div>
        <Link
          href={`/u/${savedUsername}`}
          className={buttonStyles({ variant: "outline", size: "sm" })}
        >
          <ExternalLink className="size-3.5" aria-hidden />
          Preview public profile
        </Link>
      </div>

      <FormMessage state={state} />

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="prof-name" className="field-label mb-2 block">
            Display name
          </label>
          <input
            id="prof-name"
            name="name"
            type="text"
            required
            minLength={2}
            maxLength={50}
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            className="field"
          />
          <FieldError errors={state.errors} name="name" id="prof-name-error" />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <label htmlFor="prof-username" className="field-label">
              Username
            </label>
            {availability.status === "checking" ? (
              <span className="label inline-flex items-center gap-1 text-muted">
                <Loader2 className="size-3 animate-spin" aria-hidden />
                Checking
              </span>
            ) : availability.status === "ok" ? (
              <span className="label inline-flex items-center gap-1 text-lime">
                <Check className="size-3" aria-hidden />
                {availability.message}
              </span>
            ) : availability.status === "error" ? (
              <span className="label text-[#e08b7a]">{availability.message}</span>
            ) : null}
          </div>
          <div className="relative">
            <span
              aria-hidden
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-muted"
            >
              @
            </span>
            <input
              id="prof-username"
              name="username"
              type="text"
              required
              minLength={3}
              maxLength={30}
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value.replace(/[^A-Za-z0-9_-]/g, ""))}
              className="field pl-7 font-mono text-sm"
              aria-invalid={Boolean(state.errors?.username) || availability.status === "error" || undefined}
            />
          </div>
          <p className="mt-1.5 text-xs text-muted">
            Public URL: <span className="font-mono text-paper">/u/{previewHandle}</span>
          </p>
          <FieldError errors={state.errors} name="username" id="prof-username-error" />
        </div>
      </div>

      <div>
        <label htmlFor="prof-email" className="field-label mb-2 block">
          Gmail for drop alerts (private)
        </label>
        <input
          id="prof-email"
          name="email"
          type="email"
          maxLength={120}
          value={emailInput}
          onChange={(e) => setEmailInput(e.target.value)}
          placeholder="you@gmail.com"
          className="field"
          aria-describedby="prof-email-hint"
        />
        <p id="prof-email-hint" className="mt-1.5 text-xs text-muted">
          Used only for new-article emails and as a second sign-in option. Never shown
          on your public profile.
        </p>
        <FieldError errors={state.errors} name="email" id="prof-email-error" />
      </div>

      <div>
        <label htmlFor="prof-bio" className="field-label mb-2 block">
          About / Bio
        </label>
        <textarea
          id="prof-bio"
          name="bio"
          rows={3}
          maxLength={280}
          value={bioInput}
          onChange={(e) => setBioInput(e.target.value)}
          placeholder="BCA student writing clean DBMS and Python notes."
          className="field resize-y"
        />
        <FieldError errors={state.errors} name="bio" id="prof-bio-error" />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="prof-location" className="field-label mb-2 block">
            Location (optional)
          </label>
          <input
            id="prof-location"
            name="location"
            type="text"
            maxLength={80}
            value={locationInput}
            onChange={(e) => setLocationInput(e.target.value)}
            placeholder="Delhi, India"
            className="field"
          />
          <FieldError errors={state.errors} name="location" id="prof-location-error" />
        </div>

        <div>
          <label htmlFor="prof-website" className="field-label mb-2 block">
            Personal website
          </label>
          <div className="relative">
            <input
              id="prof-website"
              name="website"
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://yoursite.dev"
              className="field pr-9"
            />
            {website ? (
              <button
                type="button"
                aria-label="Clear website link"
                onClick={() => setWebsite("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-sm p-1 text-muted hover:text-paper"
              >
                <XIcon className="size-3.5" aria-hidden />
              </button>
            ) : null}
          </div>
          <FieldError errors={state.errors} name="website" id="prof-website-error" />
        </div>
      </div>

      <div className="border-t border-line pt-5">
        <p className="eyebrow mb-4">Social links (https:// URLs only)</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {socialFields.map((item) => (
            <div key={item.id}>
              <label htmlFor={item.id} className="field-label mb-1.5 block">
                {item.label}
              </label>
              <div className="relative">
                <input
                  id={item.id}
                  name={item.name}
                  type="url"
                  value={item.value}
                  onChange={(e) => item.setValue(e.target.value)}
                  placeholder={item.placeholder}
                  className="field pr-9"
                />
                {item.value ? (
                  <button
                    type="button"
                    aria-label={`Remove ${item.label} link`}
                    onClick={() => item.setValue("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-sm p-1 text-muted hover:text-paper"
                  >
                    <XIcon className="size-3.5" aria-hidden />
                  </button>
                ) : null}
              </div>
              <FieldError errors={state.errors} name={item.name} id={`${item.id}-error`} />
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-line pt-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="eyebrow">Custom links (up to 5)</p>
            <p className="mt-0.5 text-xs text-muted">
              Add your portfolio, resume, CodeChef, or peer study drive.
            </p>
          </div>
          {customLinks.length < 5 ? (
            <Button type="button" variant="outline" size="sm" onClick={addCustomLink}>
              <Plus className="size-3.5" aria-hidden />
              Add link
            </Button>
          ) : null}
        </div>

        <input type="hidden" name="customLinksJson" value={JSON.stringify(customLinks)} />

        {customLinks.length > 0 ? (
          <div className="space-y-3">
            {customLinks.map((row, idx) => (
              <div key={idx} className="grid gap-2.5 sm:grid-cols-[1fr_1.7fr_auto] sm:items-center">
                <input
                  type="text"
                  maxLength={40}
                  value={row.label}
                  aria-label={`Custom link ${idx + 1} label`}
                  onChange={(e) => updateCustomLink(idx, "label", e.target.value)}
                  placeholder="Portfolio"
                  className="field"
                />
                <input
                  type="url"
                  maxLength={300}
                  value={row.url}
                  aria-label={`Custom link ${idx + 1} URL`}
                  onChange={(e) => updateCustomLink(idx, "url", e.target.value)}
                  placeholder="https://example.com"
                  className="field"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={`Remove custom link ${idx + 1}`}
                  onClick={() => removeCustomLink(idx)}
                  className="justify-self-start text-muted hover:text-[#e08b7a]"
                >
                  <Trash2 className="size-4" aria-hidden />
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted">No custom links added yet.</p>
        )}
        <FieldError errors={state.errors} name="customLinksJson" id="prof-custom-links-error" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <Link href={`/u/${savedUsername}`} className="text-sm text-muted hover:text-lime">
          Open public profile (/u/{savedUsername}) →
        </Link>
        <SubmitButton pendingLabel="Saving profile…">Save profile</SubmitButton>
      </div>
    </form>
  );
}

export function ChangePasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const [state, action, pending] = useActionState(changeUserPassword, idleState);

  return (
    <form action={action} className="space-y-5 rounded-lg border border-line bg-forest/40 p-5 md:p-6" aria-busy={pending}>
      <div>
        <h3 className="font-serif text-xl text-paper">
          {hasPassword ? "Change password" : "Set a password"}
        </h3>
        <p className="mt-1 text-sm text-muted">
          {hasPassword
            ? "Keep your account protected with a strong password."
            : "Your account currently signs in with Google. Set a password if you also want Gmail or phone login."}
        </p>
      </div>

      <FormMessage state={state} />

      {hasPassword ? (
        <div>
          <label htmlFor="acc-cur-pw" className="field-label mb-2 block">Current password</label>
          <input
            id="acc-cur-pw"
            name="currentPassword"
            type="password"
            required
            autoComplete="current-password"
            className="field"
          />
          <FieldError errors={state.errors} name="currentPassword" id="acc-cur-pw-error" />
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="acc-new-pw" className="field-label mb-2 block">New password</label>
          <input
            id="acc-new-pw"
            name="newPassword"
            type="password"
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            className="field"
          />
          <FieldError errors={state.errors} name="newPassword" id="acc-new-pw-error" />
        </div>
        <div>
          <label htmlFor="acc-confirm-pw" className="field-label mb-2 block">Confirm new password</label>
          <input
            id="acc-confirm-pw"
            name="confirmPassword"
            type="password"
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            className="field"
          />
          <FieldError errors={state.errors} name="confirmPassword" id="acc-confirm-pw-error" />
        </div>
      </div>

      <SubmitButton pendingLabel="Updating…">
        {hasPassword ? "Update password" : "Save password"}
      </SubmitButton>
    </form>
  );
}
