export interface PublicSkillDoc {
  slug: string;
  name: string;
  title: string;
  audience: "External Developers & Agents" | "BlackStudy Repo Contributors";
  description: string;
  installPath: string;
  markdown: string;
}

export const PUBLIC_AGENT_SKILLS: PublicSkillDoc[] = [
  {
    slug: "blackstudy-catalog",
    name: "blackstudy-catalog",
    title: "BlackStudy API & MCP Integration Skill",
    audience: "External Developers & Agents",
    description:
      "Teaches Cursor, Claude Code, Antigravity, or custom LLM agents how to query BlackStudy syllabi, notes, papers, articles, and exam timetables accurately without scraping HTML or inventing URLs.",
    installPath: ".agents/skills/blackstudy-catalog/SKILL.md",
    markdown: `---
name: blackstudy-catalog
description: Query BlackStudy courses, syllabi, question papers, study links, exam schedules, and community tutorials using MCP, REST API v1, and raw Markdown endpoints.
---

# BlackStudy API & MCP Integration

Use this skill whenever helping a student or building an app with BlackStudy academic data.

## Entry points (no API key required)
- Directory index: \`https://blackstudy.pages.dev/llms.txt\`
- OpenAPI 3.1 schema: \`https://blackstudy.pages.dev/openapi.json\`
- Streamable HTTP MCP: \`POST https://blackstudy.pages.dev/mcp\`
- Public REST v1 JSON: \`GET https://blackstudy.pages.dev/api/v1\`
- Clean Article Markdown: \`GET https://blackstudy.pages.dev/articles/<slug>/index.md\`

## Rules for accurate answers
1. Never invent missing syllabus units, exam dates, or university papers. If \`get_syllabus\` or \`get_exam_schedule\` returns empty results, tell the user honestly.
2. Prefer \`POST /mcp\` tools (\`search_catalog\`, \`list_subjects\`, \`get_subject\`, \`get_syllabus\`, \`get_question_papers\`, \`get_article\`, \`get_exam_schedule\`) before falling back to HTML fetching.
3. For community guides, always fetch \`/articles/<slug>/index.md\` to read YAML front-matter + original Markdown cleanly.
4. Check \`provenance.verificationStatus\` and \`provenance.linkStatus\` before calling a linked PDF "official".
5. Respect rate limits: 60 req/min on \`/mcp\`, 120 req/min on \`/api/v1/*\`. Never attempt to query emails, phones, or private routes (\`/admin\`, \`/dashboard\`).
`,
  },
  {
    slug: "blackstudy-ui",
    name: "blackstudy-ui",
    title: "BlackStudy Editorial UI Tokens & Constraints",
    audience: "BlackStudy Repo Contributors",
    description:
      "Core reading-room palette (#0B0D0C ink, #F1F0E8 paper, #C8F169 lime), Source Serif 4 + IBM Plex Sans/Mono rules, and 390px mobile-first accessibility checklist.",
    installPath: "skills/blackstudy-ui/SKILL.md",
    markdown: `---
name: blackstudy-ui
description: BlackStudy dark editorial reading-room palette, typography rules, and 390px mobile-first UI checks.
---

# BlackStudy UI Tokens

- Main Reading Room palette: ink \`#0B0D0C\`, forest \`#111512\`, card \`#171C18\`, line \`#2A2B28\`, paper \`#F1F0E8\`, muted \`#96958F\`, acid lime \`#C8F169\`.
- Developer / Reference pages (\`/developer\`, \`/docs\`, \`/api-docs\`) run in the isolated \`PortalShell\` orange theme (\`#0A0A0B\` background, \`#F36712\` accent, \`Archivo\` + \`Geist\` + \`JetBrains_Mono\`).
- Keep interactive touch targets >= 40px and test at both 390px mobile and 1440px desktop widths with zero horizontal overflow.
`,
  },
  {
    slug: "no-ai-slop",
    name: "no-ai-slop",
    title: "No AI Slop Copy & UI Gate",
    audience: "BlackStudy Repo Contributors",
    description:
      "Detects hype words, fake numbers, decorative card grids, and ungrounded copy so documentation and UI read like an engineer wrote them for students.",
    installPath: "skills/no-ai-slop/SKILL.md",
    markdown: `---
name: no-ai-slop
description: Quality gate removing generic hype copy, decorative clutter, fake metrics, and duplicated helpers before shipping.
---

# No AI Slop Gate

- Banned filler words: seamless, effortless, unlock, elevate, supercharge, empower, delve, cutting-edge, game-changer, revolutionize.
- Name real endpoints, constraints, tables, and limits instead of slogans.
- Prefer typography, clean specification tables, and real test runners over decorative filler graphics.
`,
  },
];

export function getPublicSkillBySlug(slug: string): PublicSkillDoc | undefined {
  return PUBLIC_AGENT_SKILLS.find((s) => s.slug === slug);
}
