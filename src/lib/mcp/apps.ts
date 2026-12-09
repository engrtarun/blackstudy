/**
 * MCP Apps UI for the exam-paper tools.
 *
 * A host that supports SEP-1865 (ChatGPT Apps, Gemini Connected Apps, Claude)
 * fetches `ui://blackstudy/paper-viewer` with `resources/read` and renders the
 * HTML in a sandboxed iframe. The tool result arrives as
 * `ui/notifications/tool-result` (standard) or `window.openai.toolOutput`
 * (ChatGPT's Apps SDK), and the viewer paints the real page scans there.
 *
 * Text-only hosts ignore the resource and keep the tool's text fallback, so
 * this never replaces the markdown/image output; it adds a real paper view on
 * clients that can show one.
 */

import { siteBase } from "@/lib/seo/site";

export const PAPER_VIEWER_URI = "ui://blackstudy/paper-viewer";
export const MCP_APP_MIME = "text/html;profile=mcp-app";
/**
 * ChatGPT's Apps SDK still names its iframe MIME type `text/html+skybridge`.
 * The same document is published under this alias so a host that only follows
 * `openai/outputTemplate` gets the viewer too.
 */
export const PAPER_VIEWER_CHATGPT_URI = "ui://blackstudy/paper-viewer-chatgpt";
export const CHATGPT_APP_MIME = "text/html+skybridge";

/** Metadata attached to `get_exam_paper` so hosts associate the viewer. */
export const PAPER_VIEWER_TOOL_META = {
  ui: { resourceUri: PAPER_VIEWER_URI },
  // Deprecated flat key, kept for hosts still on the draft.
  "ui/resourceUri": PAPER_VIEWER_URI,
  // ChatGPT Apps SDK name for the same template.
  "openai/outputTemplate": PAPER_VIEWER_CHATGPT_URI,
} as const;

export type McpAppResource = {
  uri: string;
  name: string;
  description: string;
  mimeType: string;
};

export type McpAppResourceContent = {
  uri: string;
  mimeType: string;
  text: string;
  _meta: Record<string, unknown>;
};

export function paperViewerResource(): McpAppResource {
  return {
    uri: PAPER_VIEWER_URI,
    name: "BlackStudy paper viewer",
    description:
      "Renders the exam paper's original page scans with page navigation and a download link.",
    mimeType: MCP_APP_MIME,
  };
}

export function paperViewerChatGptResource(): McpAppResource {
  return {
    uri: PAPER_VIEWER_CHATGPT_URI,
    name: "BlackStudy paper viewer (ChatGPT)",
    description:
      "The same exam-paper viewer, published under ChatGPT's Apps SDK MIME type.",
    mimeType: CHATGPT_APP_MIME,
  };
}

export function paperViewerContent(): McpAppResourceContent {
  return viewerContent(PAPER_VIEWER_URI, MCP_APP_MIME);
}

export function paperViewerChatGptContent(): McpAppResourceContent {
  return viewerContent(PAPER_VIEWER_CHATGPT_URI, CHATGPT_APP_MIME);
}

/** Route a `resources/read` URI to its viewer document, or null. */
export function readPaperViewer(uri: string): McpAppResourceContent | null {
  if (uri === PAPER_VIEWER_URI) return paperViewerContent();
  if (uri === PAPER_VIEWER_CHATGPT_URI) return paperViewerChatGptContent();
  return null;
}

function viewerContent(uri: string, mimeType: string): McpAppResourceContent {
  const origin = safeOrigin(siteBase());
  return {
    uri,
    mimeType,
    text: PAPER_VIEWER_HTML,
    _meta: {
      ui: {
        csp: {
          resourceDomains: [origin],
          connectDomains: [],
        },
        prefersBorder: true,
        domain: origin,
      },
      // ChatGPT Apps SDK equivalents (resource-level).
      "openai/widgetCSP": {
        resource_domains: [origin],
        connect_domains: [],
      },
      "openai/widgetPrefersBorder": true,
      "openai/widgetDescription":
        "Original BlackStudy exam paper pages with page navigation and a PDF download.",
    },
  };
}

function safeOrigin(value: string): string {
  try {
    return new URL(value).origin;
  } catch {
    return "https://blackstudy.pages.dev";
  }
}

/**
 * One self-contained document: no external scripts, fonts or stylesheets, so
 * the host's restrictive default CSP still renders it. Images are the only
 * network resource and come from the origin declared above.
 */
const PAPER_VIEWER_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>BlackStudy paper viewer</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #0b0d0c; color: #f1f0e8; }
  body { font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
  .wrap { display: flex; flex-direction: column; gap: 14px; padding: 16px; }
  .top { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
  .eyebrow { display: flex; align-items: center; gap: 8px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; letter-spacing: .08em; color: #c8f169; text-transform: uppercase; }
  .dot { width: 7px; height: 7px; border-radius: 999px; background: #c8f169; }
  .code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; color: #0b0d0c; background: #c8f169; border-radius: 999px; padding: 3px 9px; }
  h1 { margin: 0; font-family: Georgia, "Times New Roman", serif; font-weight: 500; font-size: 20px; line-height: 1.25; letter-spacing: -.01em; }
  .meta { margin: 0; font-size: 12px; color: #989c96; }
  .sheet { margin: 0; padding: 8px; background: #f7f5ec; border: 1px solid #262a27; border-radius: 3px; display: flex; flex-direction: column; align-items: center; gap: 6px; }
  .sheet img { display: block; width: 100%; max-height: 440px; object-fit: contain; background: #fff; }
  .sheet figcaption { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10px; letter-spacing: .06em; color: #6b6f69; text-transform: uppercase; }
  .bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  button, .btn { appearance: none; border: 1px solid #333833; background: #141815; color: #f1f0e8; border-radius: 3px; padding: 8px 11px; font-size: 12px; font-family: inherit; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; min-height: 34px; }
  button:hover, .btn:hover { border-color: #c8f169; color: #c8f169; }
  button:disabled { opacity: .35; cursor: default; border-color: #333833; color: #f1f0e8; }
  .primary { background: #c8f169; border-color: #c8f169; color: #0b0d0c; font-weight: 600; }
  .primary:hover { background: #f1f0e8; border-color: #f1f0e8; color: #0b0d0c; }
  .count { margin-left: auto; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; color: #989c96; }
  .hint { margin: 0; font-size: 12px; color: #989c96; }
  .hint a { color: #c8f169; }
  @media (min-width: 700px) { .sheet img { max-height: 560px; } h1 { font-size: 24px; } }
</style>
</head>
<body>
<div class="wrap">
  <div class="top">
    <span class="eyebrow"><span class="dot"></span>BlackStudy / exam paper</span>
    <span class="code" id="code" hidden></span>
  </div>
  <div>
    <h1 id="title">Loading the paper</h1>
    <p class="meta" id="meta">Reading the original page scans</p>
  </div>
  <div id="stage" aria-live="polite">
    <p class="hint">Loading the paper…</p>
  </div>
  <div class="bar">
    <button id="prev" type="button" aria-label="Previous page" disabled>← Prev</button>
    <button id="next" type="button" aria-label="Next page" disabled>Next →</button>
    <span class="count" id="count"></span>
    <button id="expand" type="button" hidden>Expand</button>
    <button id="open" class="primary" type="button" hidden>Open full paper</button>
    <a id="download" class="btn" href="#" target="_blank" rel="noopener noreferrer" hidden>PDF</a>
  </div>
</div>
<script>
(function () {
  "use strict";
  var state = { title: "", code: "", pages: [], index: 0, viewerUrl: "", downloadUrl: "" };
  var nextId = 1;
  var pending = {};

  function $(id) { return document.getElementById(id); }

  function hostRequest(method, params) {
    return new Promise(function (resolve, reject) {
      var id = nextId++;
      pending[id] = { resolve: resolve, reject: reject };
      try {
        parent.postMessage({ jsonrpc: "2.0", id: id, method: method, params: params || {} }, "*");
      } catch (error) {
        delete pending[id];
        reject(error);
        return;
      }
      setTimeout(function () {
        if (pending[id]) {
          delete pending[id];
          reject(new Error("MCP Apps host did not answer " + method));
        }
      }, 4000);
    });
  }

  function openLink(url) {
    if (!url) return;
    var openai = window.openai;
    if (openai && typeof openai.openExternal === "function") {
      try { openai.openExternal({ href: url }); return; } catch (error) { /* fall through */ }
    }
    hostRequest("ui/open-link", { url: url }).catch(function () {
      window.open(url, "_blank", "noopener,noreferrer");
    });
  }

  function reportSize() {
    var height = Math.ceil(document.documentElement.scrollHeight);
    var openai = window.openai;
    if (openai && typeof openai.notifyIntrinsicHeight === "function") {
      try { openai.notifyIntrinsicHeight(height); } catch (error) { /* ignore */ }
    }
    parent.postMessage(
      { jsonrpc: "2.0", method: "ui/notifications/size-changed", params: { height: height } },
      "*"
    );
  }

  function pageImage(index) {
    var page = state.pages[index];
    return page ? page.pngUrl || page.jpgUrl : "";
  }

  function renderPage(index) {
    if (!state.pages.length) return;
    state.index = Math.max(0, Math.min(index, state.pages.length - 1));
    var page = state.pages[state.index];
    var src = pageImage(state.index);
    var stage = $("stage");

    stage.replaceChildren();
    var figure = document.createElement("figure");
    figure.className = "sheet";
    var image = document.createElement("img");
    image.alt = state.title + ", page " + page.page;
    image.loading = "eager";
    image.src = src;
    image.addEventListener("error", function () {
      if (page.jpgUrl && image.src !== page.jpgUrl) image.src = page.jpgUrl;
    });
    var caption = document.createElement("figcaption");
    caption.textContent = "Page " + page.page + " of " + state.pages.length + " · original scan";
    figure.appendChild(image);
    figure.appendChild(caption);
    stage.appendChild(figure);

    // Decode the next page before the reader taps Next.
    var ahead = state.pages[state.index + 1];
    if (ahead) {
      var preload = new Image();
      preload.src = ahead.pngUrl || ahead.jpgUrl;
    }

    $("count").textContent = "Page " + (state.index + 1) + " / " + state.pages.length;
    $("prev").disabled = state.index === 0;
    $("next").disabled = state.index === state.pages.length - 1;
    reportSize();
  }

  function load(payload) {
    if (!payload || typeof payload !== "object") return;
    var doc = payload.document ||
      (payload.structuredContent && payload.structuredContent.document) ||
      null;
    if (!doc) return;

    state.title = doc.title || "Exam paper";
    state.code = doc.paperCode || "";
    state.pages = Array.isArray(doc.previews) ? doc.previews.slice() : [];
    state.viewerUrl = doc.viewerUrl || "";
    state.downloadUrl = doc.attachmentUrl || doc.downloadUrl || "";

    $("title").textContent = state.title;
    $("meta").textContent = [
      doc.source || "BlackStudy",
      doc.pages ? doc.pages + (doc.pages === 1 ? " page" : " pages") : "",
    ].filter(Boolean).join(" · ");

    if (state.code) {
      $("code").textContent = "Paper " + state.code;
      $("code").hidden = false;
    }

    if (state.viewerUrl) $("open").hidden = false;
    if (state.downloadUrl) {
      $("download").href = state.downloadUrl;
      $("download").hidden = false;
    }

    if (!state.pages.length) {
      var hint = document.createElement("p");
      hint.className = "hint";
      hint.textContent = "No page scans are attached to this document. Use the PDF button above.";
      $("stage").replaceChildren(hint);
      $("count").textContent = "";
      reportSize();
      return;
    }

    renderPage(0);
  }

  $("open").addEventListener("click", function () { openLink(state.viewerUrl); });
  $("prev").addEventListener("click", function () { renderPage(state.index - 1); });
  $("next").addEventListener("click", function () { renderPage(state.index + 1); });
  document.addEventListener("keydown", function (event) {
    if (event.key === "ArrowLeft") renderPage(state.index - 1);
    if (event.key === "ArrowRight") renderPage(state.index + 1);
  });

  var displayMode = "inline";
  $("expand").addEventListener("click", function () {
    var target = displayMode === "fullscreen" ? "inline" : "fullscreen";
    hostRequest("ui/request-display-mode", { mode: target }).then(function (result) {
      displayMode = (result && result.mode) || target;
      document.body.classList.toggle("full", displayMode === "fullscreen");
      reportSize();
    }).catch(function () { /* host does not support display modes */ });
  });

  window.addEventListener("message", function (event) {
    var message = event.data;
    if (!message || message.jsonrpc !== "2.0") return;

    if (message.id && pending[message.id]) {
      var entry = pending[message.id];
      delete pending[message.id];
      if (message.error) entry.reject(new Error(message.error.message || "MCP Apps request failed"));
      else entry.resolve(message.result || {});
      return;
    }

    if (message.method === "ui/notifications/tool-result") {
      load(message.params);
    } else if (message.method === "ui/notifications/host-context-changed") {
      var mode = message.params && message.params.displayMode;
      if (mode) {
        displayMode = mode;
        $("expand").hidden = false;
        document.body.classList.toggle("full", mode === "fullscreen");
        reportSize();
      }
    }
  });

  hostRequest("ui/initialize", {
    protocolVersion: "2026-01-26",
    appInfo: { name: "blackstudy-paper-viewer", version: "1.0.0" },
    appCapabilities: { availableDisplayModes: ["inline", "fullscreen"] }
  }).then(function () {
    parent.postMessage({ jsonrpc: "2.0", method: "ui/notifications/initialized" }, "*");
    $("expand").hidden = false;
  }).catch(function () { /* not an MCP Apps host */ });

  // ChatGPT Apps SDK: the structured tool output is already on window.openai.
  function loadFromChatGPT() {
    var openai = window.openai;
    if (openai && openai.toolOutput) load(openai.toolOutput);
  }
  window.addEventListener("openai:set_globals", function (event) {
    var globals = event.detail && event.detail.globals;
    if (globals && globals.toolOutput) load(globals.toolOutput);
  });
  setTimeout(loadFromChatGPT, 0);

  if (typeof ResizeObserver === "function") {
    new ResizeObserver(reportSize).observe(document.body);
  }
  window.addEventListener("load", reportSize);
})();
</script>
</body>
</html>`;
