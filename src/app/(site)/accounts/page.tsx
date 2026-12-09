import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccountManager } from "@/components/profile/account-manager";
import {
  getCurrentSessionState,
  getCurrentUser,
  getRememberedAccounts,
} from "@/lib/auth";
import { listActiveSessionsForUser } from "@/lib/session-queries";
import { toSessionDisplay } from "@/lib/session-display";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Manage accounts and sign-ins",
  robots: { index: false, follow: false },
};

const REAUTH_ERRORS = new Set(["wrong", "required", "locked", "missing", "origin"]);

export default async function AccountsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [user, params] = await Promise.all([getCurrentUser(), searchParams]);
  if (!user) redirect("/login?next=/accounts");

  const [accounts, sessionState, sessionRows] = await Promise.all([
    getRememberedAccounts(),
    getCurrentSessionState(user.id),
    listActiveSessionsForUser(user.id),
  ]);

  const notice =
    typeof params.removed === "string"
      ? "removed"
      : typeof params.revoked === "string"
        ? params.revoked === "all"
          ? "all-signed-out"
          : "signed-out"
        : typeof params.verified === "string"
          ? "unlocked"
          : params.error === "expired"
            ? "expired"
            : params.error === "missing"
              ? "missing"
              : null;

  const reauthError =
    typeof params.reauth === "string" && REAUTH_ERRORS.has(params.reauth)
      ? (params.reauth as "wrong" | "required" | "locked" | "missing" | "origin")
      : null;

  return (
    <section className="px-5 py-8 md:px-10 md:py-12">
      <AccountManager
        current={{
          id: user.id,
          name: user.name,
          username: user.username,
          avatarUrl: user.avatarUrl,
          hasPassword: user.hasPassword,
        }}
        saved={accounts.filter((account) => account.id !== user.id)}
        sessions={sessionRows.map(toSessionDisplay)}
        currentSessionId={sessionState?.id ?? null}
        canManageSessions={!user.hasPassword || Boolean(sessionState?.reauthFresh)}
        notice={notice}
        reauthError={reauthError}
      />
    </section>
  );
}
