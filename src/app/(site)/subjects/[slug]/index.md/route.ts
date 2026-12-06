import { getSubjectHubData } from "@/db/catalog-queries";
import { resolveSiteBase } from "@/lib/agent-content";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

/** Clean Markdown export of any subject hub for AI crawlers and developers. */
export async function GET(request: Request, { params }: { params: Params }) {
  const { slug } = await params;
  const data = await getSubjectHubData(slug);
  if (!data) {
    return new Response("Subject not found.\n", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  const base = resolveSiteBase(request);
  const { subject, syllabusUnits, resources, solvedQuestions, relatedArticles } = data;
  const htmlUrl = `${base}/subjects/${encodeURIComponent(subject.slug)}`;
  const mdUrl = `${htmlUrl}/index.md`;

  const lines: string[] = [
    "---",
    `title: ${JSON.stringify(`${subject.name} (${subject.code})`)}`,
    `code: ${JSON.stringify(subject.code)}`,
    `programme: ${JSON.stringify(subject.programme)}`,
    `university: ${JSON.stringify(subject.university)}`,
    `semester: ${subject.semester}`,
    `academic_year: ${JSON.stringify(subject.academicYear)}`,
    `url: ${JSON.stringify(htmlUrl)}`,
    `markdown: ${JSON.stringify(mdUrl)}`,
    `updated: ${JSON.stringify(subject.updatedAt || subject.createdAt)}`,
    "---",
    "",
    `# ${subject.name} (${subject.code})`,
    "",
    subject.description,
    "",
    `- Programme: ${subject.programme} · ${subject.semester >= 10 ? `Class ${subject.semester}` : `Semester ${subject.semester}`}`,
    ...(subject.university ? [`- University / Board: ${subject.university}`] : []),
    ...(subject.syllabusUrl ? [`- Official syllabus: ${subject.syllabusUrl}`] : []),
    "",
  ];

  if (syllabusUnits.length > 0) {
    lines.push("## Syllabus Units", "");
    for (const unit of syllabusUnits) {
      lines.push(
        `### Unit ${unit.unitNumber}: ${unit.title} (${unit.academicYear})`,
        ...(unit.topics.length > 0 ? unit.topics.map((t) => `- ${t}`) : ["- Overview unit"]),
        "",
      );
    }
  }

  if (resources.length > 0) {
    lines.push("## Study Resources", "");
    for (const r of resources) {
      lines.push(
        `- [${r.title}](${base}/library/${encodeURIComponent(r.slug)}) — *${r.kind}*${r.chapter ? ` (${r.chapter})` : ""}: ${r.description}`,
      );
    }
    lines.push("");
  }

  if (solvedQuestions.length > 0) {
    lines.push("## Solved Questions", "");
    for (const q of solvedQuestions) {
      lines.push(
        `### ${q.question} (${q.marks} marks${q.examYear ? `, ${q.examYear}` : ""})`,
        "",
        q.answerMarkdown,
        "",
      );
    }
  }

  if (relatedArticles.length > 0) {
    lines.push("## Community Study Guides", "");
    for (const art of relatedArticles) {
      lines.push(
        `- [${art.title}](${base}/articles/${encodeURIComponent(art.slug)}/index.md) by @${art.authorUsername}`,
      );
    }
    lines.push("");
  }

  return new Response(lines.join("\n"), {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "cache-control": "public, max-age=120, s-maxage=600, stale-while-revalidate=3600",
      "x-content-type-options": "nosniff",
      link: `<${htmlUrl}>; rel="canonical"`,
    },
  });
}
