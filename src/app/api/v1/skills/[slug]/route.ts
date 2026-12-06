import { NextResponse } from "next/server";
import { apiError, apiJson, apiOptions } from "@/lib/api/response";
import { getPublicSkillBySlug } from "@/lib/public-skills";
import { siteBase } from "@/lib/seo/site";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

export async function GET(request: Request, ctx: { params: Params }) {
  const { slug } = await ctx.params;
  const skill = getPublicSkillBySlug(slug);
  if (!skill) {
    return apiError(404, "NOT_FOUND", `Skill "${slug}" was not found.`);
  }

  const url = new URL(request.url);
  const accept = request.headers.get("accept") ?? "";
  const wantsRaw =
    url.searchParams.get("raw") === "1" ||
    url.searchParams.get("format") === "md" ||
    accept.includes("text/markdown");

  if (wantsRaw) {
    return new NextResponse(skill.markdown, {
      status: 200,
      headers: {
        "content-type": "text/markdown; charset=utf-8",
        "access-control-allow-origin": "*",
        "cache-control": "public, max-age=300, s-maxage=600",
        "x-content-type-options": "nosniff",
      },
    });
  }

  const base = siteBase();
  return apiJson(
    {
      slug: skill.slug,
      name: skill.name,
      title: skill.title,
      audience: skill.audience,
      description: skill.description,
      installPath: skill.installPath,
      rawUrl: `${base}/api/v1/skills/${encodeURIComponent(skill.slug)}?raw=1`,
      markdown: skill.markdown,
    },
    undefined,
    { maxAge: 300, sMaxAge: 600 }
  );
}

export const OPTIONS = apiOptions;
