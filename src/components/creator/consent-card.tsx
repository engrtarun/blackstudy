import Link from "next/link";
import Image from "next/image";
import { Eyebrow } from "@/components/ui/section";

/**
 * The consent screen body. Server component: the whole flow stays on the
 * server except this one form POST to /mcp/creator/authorize/confirm.
 */

const SCOPE_COPY: Record<string, { label: string; detail: string }> = {
  "articles:read": {
    label: "Read your articles",
    detail: "List and open anything you own, including drafts and pending review.",
  },
  "articles:write": {
    label: "Save drafts",
    detail: "Create and update your articles. Published pieces keep their live status.",
  },
  "articles:publish": {
    label: "Publish when you ask",
    detail: "Make an article public. Your first article still goes to admin review.",
  },
  "calendar:read": {
    label: "Read your calendar",
    detail: "See your reminders, habits and scheduled article slots.",
  },
  "calendar:write": {
    label: "Manage your calendar",
    detail: "Create, update and delete your own reminders, habits and events.",
  },
};

type Props = {
  clientName: string;
  signedIn: boolean;
  userName: string;
  username: string;
  scopes: string[];
  returnTo: string;
  form: {
    clientId: string;
    redirectUri: string;
    codeChallenge: string;
    state: string;
    scope: string;
    resource: string;
  };
  resourceMismatch: boolean;
  privacyUrl: string;
};

export function ConsentCard({
  clientName,
  signedIn,
  userName,
  username,
  scopes,
  returnTo,
  form,
  resourceMismatch,
  privacyUrl,
}: Props) {
  if (resourceMismatch) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col justify-center px-6 py-16">
        <Eyebrow>Authorization refused</Eyebrow>
        <h1 className="mt-3 font-serif text-3xl tracking-tight text-paper">
          This token would leave BlackStudy
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          The app asked for a token bound to a different server, so the request was rejected
          rather than issued. Reconnect from the app without editing the address.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col justify-center px-6 py-16">
      <div className="flex items-center gap-3">
        <Image
          src="/creator-mcp/blackstudy-icon-128.png"
          alt=""
          width={36}
          height={36}
          className="rounded-[9px] border border-line"
          aria-hidden
        />
        <Eyebrow>BlackStudy · Creator MCP</Eyebrow>
      </div>
      <h1 className="mt-4 font-serif text-3xl leading-tight tracking-tight text-paper">
        Allow {clientName} to act on your BlackStudy account?
      </h1>

      <ul className="mt-8 space-y-4 rounded-lg border border-line bg-forest/60 p-6">
        {scopes.map((scope) => {
          const copy = SCOPE_COPY[scope] ?? {
            label: scope,
            detail: "Requested by the connected app.",
          };
          return (
            <li key={scope} className="flex gap-3">
              <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-lime" />
              <div>
                <p className="text-sm font-medium text-paper">{copy.label}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-muted">{copy.detail}</p>
              </div>
            </li>
          );
        })}
      </ul>

      <p className="mt-6 text-sm leading-relaxed text-muted">
        It will not see other accounts, delete your articles, or change your profile. You can
        disconnect it any time from{" "}
        <Link className="text-paper underline underline-offset-4" href="/creator-mcp">
          Creator MCP settings
        </Link>{" "}
        or from the app itself.
      </p>

      {signedIn ? (
        <form action="/mcp/creator/authorize/confirm" method="post" className="mt-8">
          <input type="hidden" name="client_id" value={form.clientId} />
          <input type="hidden" name="redirect_uri" value={form.redirectUri} />
          <input type="hidden" name="code_challenge" value={form.codeChallenge} />
          <input type="hidden" name="state" value={form.state} />
          <input type="hidden" name="scope" value={form.scope} />
          <input type="hidden" name="resource" value={form.resource} />
          <input type="hidden" name="return_to" value={returnTo} />
          <button
            type="submit"
            className="w-full rounded-md bg-lime px-5 py-3 text-sm font-medium text-ink transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
          >
            Allow and connect
          </button>
          <p className="mt-3 text-center text-xs text-muted">
            Signed in as {userName} (@{username})
          </p>
        </form>
      ) : (
        <div className="mt-8">
          <a
            href={`/login?next=${encodeURIComponent(returnTo)}`}
            className="block w-full rounded-md bg-lime px-5 py-3 text-center text-sm font-medium text-ink transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
          >
            Sign in to continue
          </a>
          <p className="mt-3 text-center text-xs text-muted">
            Use the BlackStudy account that owns the articles.
          </p>
        </div>
      )}

      <p className="mt-6 text-center text-xs leading-relaxed text-muted">
        <a className="underline underline-offset-4" href={privacyUrl}>
          Privacy
        </a>{" "}
        ·{" "}
        <Link className="underline underline-offset-4" href="/creator-mcp">
          What this connection can do
        </Link>
      </p>
    </main>
  );
}
