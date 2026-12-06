import { apiJson, apiOptions } from "@/lib/api/response";
import { PUBLIC_AGENT_SKILLS } from "@/lib/public-skills";
import { siteBase } from "@/lib/seo/site";

export const dynamic = "force-dynamic";

export async function GET() {
  const base = siteBase();
  return apiJson(
    PUBLIC_AGENT_SKILLS.map((skill) => ({
      slug: skill.slug,
      name: skill.name,
      title: skill.title,
      audience: skill.audience,
      description: skill.description,
      installPath: skill.installPath,
      rawUrl: `${base}/api/v1/skills/${encodeURIComponent(skill.slug)}?raw=1`,
      jsonUrl: `${base}/api/v1/skills/${encodeURIComponent(skill.slug)}`,
    })),
    {
      total: PUBLIC_AGENT_SKILLS.length,
      installExample: `mkdir -p .agents/skills/blackstudy-catalog && curl -fsSL ${base}/api/v1/skills/blackstudy-catalog?raw=1 -o .agents/skills/blackstudy-catalog/SKILL.md`,
    },
    { maxAge: 300, sMaxAge: 600 }
  );
}

export const OPTIONS = apiOptions;
