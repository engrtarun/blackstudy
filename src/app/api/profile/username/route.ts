import { NextResponse } from "next/server";
import { and, ne, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { usernameSchema } from "@/lib/validation/articles";

export const dynamic = "force-dynamic";

/**
 * Checks handle formatting, reserved routes, and D1 uniqueness for the signed-in owner.
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ available: false, reason: "Sign in first." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const raw = searchParams.get("username") ?? "";
  const parsed = usernameSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({
      available: false,
      reason: parsed.error.issues[0]?.message ?? "Enter a valid username.",
    });
  }

  const candidate = parsed.data;
  if (candidate.toLowerCase() === user.username.toLowerCase()) {
    return NextResponse.json({
      available: true,
      current: true,
      username: candidate,
      reason: "Current handle",
    });
  }

  const db = await getDb();
  const [taken] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(sql`lower(${users.username}) = ${candidate.toLowerCase()}`, ne(users.id, user.id)))
    .limit(1);

  return NextResponse.json({
    available: !taken,
    current: false,
    username: candidate,
    reason: taken ? "Already taken" : "Available",
  });
}
