import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  return {
    name: "BlackStudy",
    short_name: "BlackStudy",
    description: "A shared study library for notes, papers, videos, and references.",
    start_url: "/",
    display: "standalone",
    background_color: "#0B0D0C",
    theme_color: "#0B0D0C",
    icons: [
      {
        src: "/creator-mcp/blackstudy-logo.svg",
        sizes: "512x512",
        type: "image/svg+xml",
      },
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/creator-mcp/blackstudy-icon-128.png",
        sizes: "128x128",
        type: "image/png",
      },
      {
        src: "/creator-mcp/blackstudy-icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
