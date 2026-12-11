import { describe, expect, test } from "bun:test";
import {
  classifyMediaUrl,
  extractIframeSrc,
  parseInline,
  plainTextExcerpt,
  sanitizeAudioSrc,
  sanitizeVideoFileSrc,
  sanitizeVideoSrc,
} from "../../src/lib/article-markdown";
import {
  markdownToTiptapDoc,
  parseTiptapJson,
  tiptapDocToPlainText,
} from "../../src/lib/tiptap-doc";

// Each case below used to be able to block the event loop forever (the outer
// `while` in markdownToTiptapDoc never advanced `i`), which froze autosave and
// publish. bun:test's per-test timeout is the regression tripwire: if the
// progress guarantee is removed again, these tests time out instead of passing.

describe("markdownToTiptapDoc progress guarantee", () => {
  test("skips an unknown :::marker instead of hanging", () => {
    const doc = markdownToTiptapDoc(":::unknown marker\nbody text\n:::\n");
    expect(doc.content.map((n) => n.type)).toEqual(["paragraph"]);
    expect(tiptapDocToPlainText(doc.content[0]!)).toContain("body text");
  });

  test("skips a rejected image URL instead of hanging", () => {
    // Matches the image syntax but fails sanitizeImageSrc — the exact shape
    // that used to leave `i` untouched and spin forever.
    const doc = markdownToTiptapDoc("![x](javascript:alert)\nafter\n");
    expect(doc.content.map((n) => n.type)).toEqual(["paragraph"]);
    expect(tiptapDocToPlainText(doc.content[0]!)).toBe("after");
  });

  test("renders an unparseable image line as literal text", () => {
    const doc = markdownToTiptapDoc("![x](javascript:alert(1)\n");
    expect(doc.content.map((n) => n.type)).toEqual(["paragraph"]);
  });

  test("skips an unlinkable bare URL instead of hanging", () => {
    const doc = markdownToTiptapDoc("javascript:alert(1)\nafter\n");
    expect(doc.content.map((n) => n.type)).toEqual(["paragraph"]);
  });
});

describe("video and bookmark blocks", () => {
  test("turns a YouTube watch URL into a nocookie embed", () => {
    const doc = markdownToTiptapDoc("https://www.youtube.com/watch?v=dQw4w9WgXcQ\n");
    expect(doc.content).toEqual([
      { type: "video", attrs: { src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?playsinline=1&rel=0" } },
    ]);
  });

  test("turns a youtu.be short URL into a nocookie embed", () => {
    const doc = markdownToTiptapDoc("https://youtu.be/dQw4w9WgXcQ\n");
    expect(doc.content[0]).toEqual({
      type: "video",
      attrs: { src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?playsinline=1&rel=0" },
    });
  });

  test("keeps an already-normalized embed URL stable", () => {
    const normalized =
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?playsinline=1&rel=0";
    expect(sanitizeVideoSrc(normalized)).toBe(normalized);
    expect(sanitizeVideoSrc("https://www.youtube.com/embed/dQw4w9WgXcQ/")).toBe(normalized);
  });

  test("turns a Vimeo URL into a player.vimeo.com embed", () => {
    const doc = markdownToTiptapDoc("https://vimeo.com/76979871\n");
    expect(doc.content[0]).toEqual({
      type: "video",
      attrs: { src: "https://player.vimeo.com/video/76979871" },
    });
  });

  test("turns any other bare URL into a bookmark card", () => {
    const doc = markdownToTiptapDoc("https://example.com/some/page\n");
    expect(doc.content).toEqual([
      { type: "bookmark", attrs: { href: "https://example.com/some/page" } },
    ]);
  });

  test("leaves an inline URL inside a paragraph as a link", () => {
    const doc = markdownToTiptapDoc("See https://example.com/a for details.\n");
    expect(doc.content[0]!.type).toBe("paragraph");
  });
});

describe("sanitizeVideoSrc whitelist", () => {
  test("accepts YouTube and Vimeo only", () => {
    expect(sanitizeVideoSrc("https://www.youtube.com/watch?v=abc123def45")).toContain(
      "youtube-nocookie.com",
    );
    expect(sanitizeVideoSrc("https://vimeo.com/76979871")).toContain("player.vimeo.com");
  });

  test("rejects arbitrary hosts and dangerous protocols", () => {
    expect(sanitizeVideoSrc("https://evil.com/embed/x")).toBeNull();
    expect(sanitizeVideoSrc("javascript:alert(1)")).toBeNull();
    expect(sanitizeVideoSrc("https://user:pass@youtube.com/watch?v=abc123def45")).toBeNull();
  });
});

describe("server-side JSON sanitization of embeds", () => {
  const wrap = (nodes: unknown) =>
    JSON.stringify({ type: "doc", content: nodes });

  test("drops a video node whose src is not whitelisted", () => {
    expect(parseTiptapJson(wrap([{ type: "video", attrs: { src: "https://evil.com/x" } }]))?.content)
      .toEqual([]);
    expect(
      parseTiptapJson(wrap([{ type: "video", attrs: { src: "javascript:alert(1)" } }]))?.content,
    ).toEqual([]);
  });

  test("keeps whitelisted video, bookmark and toc nodes", () => {
    const doc = parseTiptapJson(
      wrap([
        { type: "video", attrs: { src: "https://www.youtube-nocookie.com/embed/abc123def45" } },
        { type: "bookmark", attrs: { href: "https://example.com/post" } },
        { type: "toc" },
      ]),
    );
    expect(doc?.content.map((n) => n.type)).toEqual(["video", "bookmark", "toc"]);
  });

  test("drops a bookmark whose href is not a safe link", () => {
    expect(
      parseTiptapJson(wrap([{ type: "bookmark", attrs: { href: "javascript:alert(1)" } }]))?.content,
    ).toEqual([]);
  });
});

describe("strikethrough and highlight marks", () => {
  test("parses ~~ and == into marks", () => {
    const doc = markdownToTiptapDoc("x ==hot== and ~~old~~\n");
    const marks = (doc.content[0] as { content?: Array<{ marks?: Array<{ type: string }> }> })
      .content;
    const types = marks?.flatMap((n) => n.marks?.map((m) => m.type) ?? []) ?? [];
    expect(types).toContain("highlight");
    expect(types).toContain("strikethrough");
  });

  test("keeps unclosed markers as literal text", () => {
    expect(parseInline("==unclosed")).toEqual([{ type: "text", value: "==unclosed" }]);
    expect(parseInline("~~unclosed")).toEqual([{ type: "text", value: "~~unclosed" }]);
  });

  test("does not treat plain = or ~ as markers", () => {
    expect(parseInline("a = b")).toEqual([{ type: "text", value: "a = b" }]);
    expect(parseInline("tilde ~ here")).toEqual([{ type: "text", value: "tilde ~ here" }]);
  });

  test("strips marker characters from the excerpt", () => {
    expect(plainTextExcerpt("==hot== and ~~old~~")).toBe("hot and old");
  });
});

describe("table of contents block", () => {
  test("parses :::toc into a toc node", () => {
    const doc = markdownToTiptapDoc("# Title\n:::toc\n## Section\n");
    expect(doc.content.map((n) => n.type)).toEqual(["heading", "toc", "heading"]);
  });

  test("toc node survives JSON sanitization", () => {
    expect(
      parseTiptapJson(JSON.stringify({ type: "doc", content: [{ type: "toc" }] }))?.content,
    ).toEqual([{ type: "toc" }]);
  });
});

describe("audio, native video and image auto-embedding", () => {
  test("turns a bare MP3 URL into a native audio node", () => {
    expect(markdownToTiptapDoc("https://cdn.example.com/lecture.mp3\n").content[0]).toEqual({
      type: "audio",
      attrs: { src: "https://cdn.example.com/lecture.mp3" },
    });
  });

  test("turns a bare MP4 URL into a native video node", () => {
    expect(markdownToTiptapDoc("https://cdn.example.com/clip.mp4\n").content[0]).toEqual({
      type: "videoFile",
      attrs: { src: "https://cdn.example.com/clip.mp4" },
    });
  });

  test("turns a bare GIF URL into an image node, not a bookmark", () => {
    expect(
      markdownToTiptapDoc("https://media.giphy.com/media/x/giphy.gif\n").content[0],
    ).toEqual({
      type: "image",
      attrs: { src: "https://media.giphy.com/media/x/giphy.gif", alt: "" },
    });
  });

  test("keeps parentheses in Commons-style image URLs", () => {
    const doc = markdownToTiptapDoc(
      '![Lab photo](https://upload.wikimedia.org/wikipedia/commons/Foo_(bar).jpg "Wikimedia Commons")\n',
    );
    expect(doc.content[0]).toEqual({
      type: "image",
      attrs: {
        src: "https://upload.wikimedia.org/wikipedia/commons/Foo_(bar).jpg",
        alt: "Lab photo",
        title: "Wikimedia Commons",
      },
    });
  });

  test("parses an inline image whose URL contains parentheses", () => {
    const nodes = parseInline("See ![x](https://upload.wikimedia.org/Foo_(bar).jpg) now");
    expect(nodes.find((node) => node.type === "image")).toEqual({
      type: "image",
      alt: "x",
      src: "https://upload.wikimedia.org/Foo_(bar).jpg",
    });
    expect(nodes.some((node) => node.type === "text" && node.value.includes("now"))).toBe(true);
  });

  test("accepts query strings and upper-case extensions", () => {
    expect(classifyMediaUrl("https://cdn.example.com/a.MP3?token=abc")).toEqual({
      kind: "audio",
      src: "https://cdn.example.com/a.MP3?token=abc",
    });
    expect(classifyMediaUrl("https://cdn.example.com/a.WEBM#t=3")).toEqual({
      kind: "video-file",
      src: "https://cdn.example.com/a.WEBM#t=3",
    });
  });

  test("keeps a bare URL without a media extension as a bookmark", () => {
    expect(classifyMediaUrl("https://example.com/download?id=7")).toBeNull();
  });

  test("rejects credential URLs and non-http protocols", () => {
    expect(sanitizeAudioSrc("https://user:pass@cdn.example.com/a.mp3")).toBeNull();
    expect(sanitizeAudioSrc("javascript:alert(1)//a.mp3")).toBeNull();
    expect(sanitizeVideoFileSrc("ftp://cdn.example.com/a.mp4")).toBeNull();
  });
});

describe("pasted iframe snippets", () => {
  const iframe =
    '<iframe width="560" height="315" src="https://www.youtube.com/embed/dQw4w9WgXcQ" title="YouTube video player" frameborder="0" allowfullscreen></iframe>';

  test("extracts the src from a quoted iframe tag", () => {
    expect(extractIframeSrc(iframe)).toBe("https://www.youtube.com/embed/dQw4w9WgXcQ");
    expect(extractIframeSrc("<iframe src='https://player.vimeo.com/video/76979871'></iframe>")).toBe(
      "https://player.vimeo.com/video/76979871",
    );
  });

  test("classifies an iframe snippet as a privacy-enhanced video", () => {
    expect(classifyMediaUrl(iframe)).toEqual({
      kind: "video",
      src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?playsinline=1&rel=0",
    });
  });

  test("converts a single-line iframe snippet into one video node", () => {
    expect(markdownToTiptapDoc(`${iframe}\n`).content).toEqual([
      { type: "video", attrs: { src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?playsinline=1&rel=0" } },
    ]);
  });

  test("converts a multi-line iframe snippet into one video node", () => {
    const multiLine = `<iframe width="560" height="315"
  src="https://www.youtube.com/embed/dQw4w9WgXcQ"
  title="YouTube video player"></iframe>
after`;
    const doc = markdownToTiptapDoc(multiLine);
    expect(doc.content[0]).toEqual({
      type: "video",
      attrs: { src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?playsinline=1&rel=0" },
    });
    expect(doc.content[1]!.type).toBe("paragraph");
  });
});

describe("mixed content and sanitization of new embed nodes", () => {
  test("a bare embed URL after a paragraph starts its own block", () => {
    const doc = markdownToTiptapDoc("Intro line\nhttps://cdn.example.com/a.mp3\n");
    expect(doc.content.map((n) => n.type)).toEqual(["paragraph", "audio"]);
  });

  test("keeps whitelisted audio and videoFile nodes", () => {
    const doc = parseTiptapJson(
      JSON.stringify({
        type: "doc",
        content: [
          { type: "audio", attrs: { src: "https://cdn.example.com/a.m4a" } },
          { type: "videoFile", attrs: { src: "https://cdn.example.com/a.webm" } },
        ],
      }),
    );
    expect(doc?.content).toEqual([
      { type: "audio", attrs: { src: "https://cdn.example.com/a.m4a" } },
      { type: "videoFile", attrs: { src: "https://cdn.example.com/a.webm" } },
    ]);
  });

  test("drops audio/videoFile nodes with a non-media src", () => {
    const doc = parseTiptapJson(
      JSON.stringify({
        type: "doc",
        content: [
          { type: "audio", attrs: { src: "https://evil.com/x" } },
          { type: "videoFile", attrs: { src: "javascript:alert(1)//a.mp4" } },
        ],
      }),
    );
    expect(doc?.content).toEqual([]);
  });
});
