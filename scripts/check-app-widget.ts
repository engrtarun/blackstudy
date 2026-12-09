/**
 * Sanity check for the MCP Apps paper viewer: print the widget HTML and dump
 * its inline script so `node --check` can validate the syntax.
 *
 *   bun run scripts/check-app-widget.ts
 */
import { writeFileSync } from "node:fs";
import {
  MCP_APP_MIME,
  PAPER_VIEWER_CHATGPT_URI,
  PAPER_VIEWER_URI,
  paperViewerChatGptContent,
  paperViewerContent,
  readPaperViewer,
} from "@/lib/mcp/apps";

const standard = paperViewerContent();
const chatGpt = paperViewerChatGptContent();

if (standard.mimeType !== MCP_APP_MIME) throw new Error("wrong MIME type");
if (standard.uri !== PAPER_VIEWER_URI) throw new Error("wrong uri");
if (chatGpt.uri !== PAPER_VIEWER_CHATGPT_URI) throw new Error("wrong chatgpt uri");
if (readPaperViewer("ui://nope") !== null) throw new Error("unknown uri should be null");
if (!standard._meta || !chatGpt._meta) throw new Error("missing _meta");

const html = standard.text;
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
if (scripts.length !== 1) throw new Error(`expected 1 inline script, got ${scripts.length}`);
if (!html.startsWith("<!DOCTYPE html>")) throw new Error("not an HTML5 document");
if (scripts[0][1].includes("</script")) throw new Error("script terminator inside script body");

writeFileSync(
  "C:/Users/pocot/AppData/Local/Temp/opencode/paper-viewer-widget.js",
  scripts[0][1],
  "utf8",
);

console.log(`html bytes: ${Buffer.byteLength(html, "utf8")}`);
console.log(`script bytes: ${Buffer.byteLength(scripts[0][1], "utf8")}`);
console.log("widget script written to %TEMP%\\paper-viewer-widget.js");
