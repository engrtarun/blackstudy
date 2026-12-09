import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser, sanitizeNextPath } from "@/lib/auth";
import { WelcomeGate } from "@/components/welcome/welcome-gate";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Add a password",
  description: "Set a password for your BlackStudy account.",
  robots: { index: false, follow: false },
};

export default async function StartPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/start");

  const sp = await searchParams;
  const destination = sanitizeNextPath(
    typeof sp.next === "string" ? sp.next : undefined,
    "/write",
  );

  // This page exists for one case only: an account that can sign in with
  // Google but has no password to fall back on. Everyone else goes straight on.
  if (user.hasPassword) redirect(destination);

  return <WelcomeGate email={user.email ?? ""} destination={destination} />;
}
