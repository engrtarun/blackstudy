import { describe, expect, test } from "bun:test";
import {
  WRITING_SKILLS,
  getWritingSkill,
  listWritingSkills,
} from "../../src/lib/mcp/skills";

describe("MCP writing skills", () => {
  test("ships the three playbooks with unique kebab-case ids", () => {
    const ids = WRITING_SKILLS.map((skill) => skill.id);
    expect(ids).toEqual(["article-pipeline", "research-method", "attention-hooks"]);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/);
  });

  test("every skill carries a usable playbook", () => {
    for (const skill of WRITING_SKILLS) {
      expect(skill.name.length).toBeGreaterThan(3);
      expect(skill.description.length).toBeGreaterThan(40);
      expect(skill.whenToUse.length).toBeGreaterThan(20);
      expect(skill.content.length).toBeGreaterThan(800);
      expect(skill.content).toContain("# ");
    }
  });

  test("the pipeline skill keeps every stage gate", () => {
    const pipeline = getWritingSkill("article-pipeline");
    expect(pipeline).toBeDefined();
    const gates = pipeline!.content.match(/\*\*Gate:\*\*/g) ?? [];
    expect(gates.length).toBe(7);
    expect(pipeline!.content).toContain("attention-hooks");
    expect(pipeline!.content).toContain("research-method");
  });

  test("the hooks skill enforces the editorial title rules", () => {
    const hooks = getWritingSkill("attention-hooks");
    expect(hooks).toBeDefined();
    expect(hooks!.content).toContain("under 14 words");
    expect(hooks!.content).toContain("no emoji");
    expect(hooks!.content).toContain("no exclamation marks");
    expect(hooks!.content).toMatch(/never ship the\s+first idea/i);
  });

  test("listWritingSkills hides the full content", () => {
    const index = listWritingSkills();
    expect(index).toHaveLength(WRITING_SKILLS.length);
    for (const entry of index) {
      expect(entry).not.toHaveProperty("content");
      expect(Object.keys(entry).sort()).toEqual(["description", "id", "name", "whenToUse"]);
    }
  });

  test("getWritingSkill trims and lowercases, unknown ids miss", () => {
    expect(getWritingSkill("  Article-Pipeline ")?.id).toBe("article-pipeline");
    expect(getWritingSkill("no-such-skill")).toBeUndefined();
    expect(getWritingSkill("")).toBeUndefined();
  });
});
