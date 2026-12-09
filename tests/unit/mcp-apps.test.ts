import { describe, expect, test } from "bun:test";
import {
  CHATGPT_APP_MIME,
  MCP_APP_MIME,
  PAPER_VIEWER_CHATGPT_URI,
  PAPER_VIEWER_TOOL_META,
  PAPER_VIEWER_URI,
  readPaperViewer,
} from "../../src/lib/mcp/apps";

describe("MCP Apps paper viewer", () => {
  test("get_exam_paper points at the viewer for both host flavours", () => {
    expect(PAPER_VIEWER_TOOL_META.ui.resourceUri).toBe(PAPER_VIEWER_URI);
    expect(PAPER_VIEWER_TOOL_META["openai/outputTemplate"]).toBe(PAPER_VIEWER_CHATGPT_URI);
  });

  test("serves standard MCP Apps and ChatGPT MIME types", () => {
    const standard = readPaperViewer(PAPER_VIEWER_URI);
    expect(standard?.mimeType).toBe(MCP_APP_MIME);
    expect(standard?.text.startsWith("<!DOCTYPE html>")).toBe(true);
    expect(standard?._meta.ui).toBeDefined();

    const chatGpt = readPaperViewer(PAPER_VIEWER_CHATGPT_URI);
    expect(chatGpt?.mimeType).toBe(CHATGPT_APP_MIME);
    expect(chatGpt?.text).toBe(standard?.text);

    expect(readPaperViewer("ui://blackstudy/other")).toBeNull();
  });

  test("declares the site origin so page scans load under the host CSP", () => {
    const content = readPaperViewer(PAPER_VIEWER_URI);
    const ui = content?._meta.ui as
      | { csp?: { resourceDomains?: string[] } }
      | undefined;
    expect(ui?.csp?.resourceDomains?.[0]).toMatch(/^https?:\/\//);
  });

  test("the widget script is self-contained and syntactically valid", () => {
    const html = readPaperViewer(PAPER_VIEWER_URI)?.text ?? "";
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    expect(scripts.length).toBe(1);
    // `</script` inside the body would terminate the tag early.
    expect(scripts[0][1].includes("</script")).toBe(false);
    // No external script or stylesheet: the host's default CSP blocks them.
    expect(html.includes("<script src=")).toBe(false);
    expect(html.includes("rel=\"stylesheet\"")).toBe(false);

    // Evaluate the script in a bare context to prove it parses; the DOM calls
    // fail harmlessly because every host call is guarded.
    expect(() => new Function(scripts[0][1])).not.toThrow();
  });
});
