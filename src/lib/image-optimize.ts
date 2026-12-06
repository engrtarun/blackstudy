/**
 * Appends ImageKit CDN transformation parameters (`w`, `h`, `f-auto`, `q`)
 * when an image is hosted on ImageKit (`ik.imagekit.io`), leaving other URLs intact.
 */
export function optimizeImageUrl(
  url: string,
  options: { width?: number; height?: number; face?: boolean } = {},
): string {
  if (!url || url.startsWith("/")) return url;
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.endsWith("ik.imagekit.io")) return url;

    // Animated GIFs should keep original framing unless explicit face crop is requested.
    if (parsed.pathname.toLowerCase().endsWith(".gif") && !options.face) {
      return url;
    }

    const transforms: string[] = [];
    if (options.width) transforms.push(`w-${options.width}`);
    if (options.height) transforms.push(`h-${options.height}`);
    if (options.face) transforms.push("fo-face", "c-at_max");
    transforms.push("f-auto", "q-85");

    parsed.searchParams.set("tr", transforms.join(","));
    return parsed.toString();
  } catch {
    return url;
  }
}
