import { getPaperSolutionsForResource } from "@/db/catalog-queries";
import { getResourceBySlug } from "@/db/queries";
import { resolveSiteBase } from "@/lib/agent-content";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

/** Clean Markdown view of a library resource, provenance, and paper solutions. */
export async function GET(request: Request, { params }: { params: Params }) {
  const { slug } = await params;
  const resource = await getResourceBySlug(slug);
  if (!resource) {
    return new Response("Resource not found.\n", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  const solutions = await getPaperSolutionsForResource(resource.id);
  const base = resolveSiteBase(request);
  const htmlUrl = `${base}/library/${encodeURIComponent(resource.slug)}`;
  const mdUrl = `${htmlUrl}/index.md`;

  const lines: string[] = [
    "---",
    `title: ${JSON.stringify(resource.title)}`,
    `kind: ${JSON.stringify(resource.kind)}`,
    `subject: ${JSON.stringify(`${resource.subject.name} (${resource.subject.code})`)}`,
    `programme: ${JSON.stringify(resource.subject.programme)}`,
    `semester: ${resource.semester}`,
    `verification_status: ${JSON.stringify(resource.verificationStatus)}`,
    `copyright_status: ${JSON.stringify(resource.copyrightStatus)}`,
    `url: ${JSON.stringify(htmlUrl)}`,
    `markdown: ${JSON.stringify(mdUrl)}`,
    `updated: ${JSON.stringify(resource.updatedAt)}`,
    "---",
    "",
    `# ${resource.title}`,
    "",
    resource.description,
    "",
    "## Academic Context & Provenance",
    "",
    `- Subject: [${resource.subject.name} (${resource.subject.code})](${base}/subjects/${encodeURIComponent(resource.subject.slug)}/index.md)`,
    `- Programme: ${resource.subject.programme}`,
    `- Semester: ${resource.semester}`,
    ...(resource.chapter ? [`- Chapter / Unit: ${resource.chapter}`] : []),
    ...(resource.topic ? [`- Topic: ${resource.topic}`] : []),
    ...(resource.university ? [`- University / Board: ${resource.university}`] : []),
    ...(resource.externalUrl ? [`- External Source URL: ${resource.externalUrl}`] : []),
    ...(resource.sourcePublisher ? [`- Publisher: ${resource.sourcePublisher}`] : []),
    ...(resource.sourceInstitution ? [`- Institution: ${resource.sourceInstitution}`] : []),
    ...(resource.sourceAuthor ? [`- Author: ${resource.sourceAuthor}`] : []),
    ...(resource.licence ? [`- Licence: ${resource.licence}`] : []),
    `- Verification status: ${resource.verificationStatus}`,
    ...(resource.recommendationReason ? ["", "## Why maintainers recommend it", "", resource.recommendationReason] : []),
  ];

  if (solutions.length > 0) {
    lines.push("", "## Paper Solutions & Marking Schemes", "");
    for (const sol of solutions) {
      lines.push(`- **${sol.title}** (${sol.solutionType}): ${sol.solutionUrl}${sol.summary ? ` — ${sol.summary}` : ""}`);
    }
  }

  lines.push("");

  return new Response(lines.join("\n"), {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "cache-control": "public, max-age=120, s-maxage=600, stale-while-revalidate=3600",
      "x-content-type-options": "nosniff",
      link: `<${htmlUrl}>; rel="canonical"`,
    },
  });
}
