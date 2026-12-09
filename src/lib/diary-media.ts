export type DiaryMediaEmbed = {
  kind: "image" | "video" | "audio" | "iframe" | "link";
  url: string;
  src: string;
  label: string;
};

function safeHttps(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    const host = url.hostname.toLowerCase();
    if (!host.includes(".") || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || /^\d+(?:\.\d+){3}$/.test(host) || host.includes(":")) return null;
    return url;
  } catch {
    return null;
  }
}

export function parseDiaryMediaLinks(raw: string | null | undefined): string[] {
  let source: unknown = raw;
  if (typeof raw === "string") {
    try { source = JSON.parse(raw); } catch { source = raw.split(/\r?\n/); }
  }
  if (!Array.isArray(source)) return [];
  const result: string[] = [];
  for (const item of source) {
    if (typeof item !== "string") continue;
    const cleaned = item.trim().slice(0, 2000);
    const url = safeHttps(cleaned);
    if (url && !result.includes(url.toString())) result.push(url.toString());
    if (result.length >= 8) break;
  }
  return result;
}

export function diaryMediaEmbed(value: string): DiaryMediaEmbed {
  const url = safeHttps(value);
  if (!url) return { kind: "link", url: "", src: "", label: "Invalid link" };
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const path = url.pathname.toLowerCase();
  const name = decodeURIComponent(url.pathname.split("/").filter(Boolean).at(-1) ?? host);
  const ext = path.match(/\.([a-z0-9]{2,5})$/)?.[1] ?? "";
  if (["jpg", "jpeg", "png", "gif", "webp", "avif"].includes(ext)) return { kind: "image", url: url.toString(), src: url.toString(), label: name };
  if (["mp4", "webm", "mov", "m4v"].includes(ext)) return { kind: "video", url: url.toString(), src: url.toString(), label: name };
  if (["mp3", "m4a", "wav", "ogg", "flac", "aac"].includes(ext)) return { kind: "audio", url: url.toString(), src: url.toString(), label: name };

  if (host === "youtu.be" || host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
    const id = host === "youtu.be" ? url.pathname.slice(1).split("/")[0] : url.searchParams.get("v") || url.pathname.match(/\/embed\/([^/]+)/)?.[1];
    if (id && /^[\w-]{6,20}$/.test(id)) return { kind: "iframe", url: url.toString(), src: `https://www.youtube-nocookie.com/embed/${id}`, label: "YouTube video" };
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = url.pathname.match(/(?:video\/)?(\d{5,12})/)?.[1];
    if (id) return { kind: "iframe", url: url.toString(), src: `https://player.vimeo.com/video/${id}`, label: "Vimeo video" };
  }
  if (host === "open.spotify.com") {
    const match = url.pathname.match(/^\/(track|episode|album|playlist)\/([A-Za-z0-9]+)$/);
    if (match) return { kind: "iframe", url: url.toString(), src: `https://open.spotify.com/embed/${match[1]}/${match[2]}`, label: "Spotify audio" };
  }
  return { kind: "link", url: url.toString(), src: url.toString(), label: name || host };
}
