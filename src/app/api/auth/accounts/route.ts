import { NextResponse } from "next/server";
import { getCurrentUser, getRememberedAccounts } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  const accounts = user ? await getRememberedAccounts() : [];
  return NextResponse.json(
    { accounts },
    { headers: { "Cache-Control": "no-store" } },
  );
}
