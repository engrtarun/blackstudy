import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { diaryBookSettings, diaryEntries } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isDiaryOpen } from "@/lib/diary-access";
import { parseDiaryMediaLinks } from "@/lib/diary-media";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401, headers: { "Cache-Control": "no-store" } });
  if (!(await isDiaryOpen(user.id))) {
    return new Response("Your diary is locked. Unlock it in BlackStudy, then export again.", {
      status: 403,
      headers: { "Cache-Control": "no-store" },
    });
  }
  const db = await getDb();
  const [entries, bookRows] = await Promise.all([
    db.select({ title: diaryEntries.title, body: diaryEntries.body, mood: diaryEntries.mood, tags: diaryEntries.tags, mediaLinks: diaryEntries.mediaLinks, entryDate: diaryEntries.entryDate, visibility: diaryEntries.visibility, pageNumber: diaryEntries.pageNumber })
      .from(diaryEntries)
      .where(and(eq(diaryEntries.userId, user.id), eq(diaryEntries.status, "sealed")))
      .orderBy(desc(diaryEntries.pageNumber)),
    db.select({ title: diaryBookSettings.title }).from(diaryBookSettings).where(eq(diaryBookSettings.userId, user.id)).limit(1),
  ]);
  if (new URL(request.url).searchParams.get("format") === "md") {
    const markdown = [`# ${bookRows[0]?.title || "My Diary"}`, ...entries.map((entry) => {
      let tags: string[] = [];
      try { tags = JSON.parse(entry.tags); } catch { /* Ignore malformed legacy tag data. */ }
      const media = parseDiaryMediaLinks(entry.mediaLinks);
      return `# Page ${entry.pageNumber ?? "—"} — ${entry.title || "Untitled page"}\n\n_${entry.entryDate}${entry.mood ? ` · Mood: ${entry.mood}` : ""}${entry.visibility === "friends" ? " · Shared with friends" : ""}_${tags.length ? `\n\nTags: ${tags.map((tag) => `#${tag}`).join(" ")}` : ""}\n\n${entry.body}${media.length ? `\n\nMedia links:\n${media.map((url) => `- ${url}`).join("\n")}` : ""}`;
    })].join("\n\n---\n\n");
    return new Response(markdown, { headers: { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "private, no-store", "Content-Disposition": 'attachment; filename="blackstudy-diary.md"' } });
  }
  return Response.json({ exportedAt: new Date().toISOString(), book: { title: bookRows[0]?.title || "My Diary" }, pages: entries }, {
    headers: { "Cache-Control": "private, no-store", "Content-Disposition": 'attachment; filename="blackstudy-diary.json"' },
  });
}
