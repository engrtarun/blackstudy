import Image from "next/image";
import type { ReactNode } from "react";
import { Eyebrow } from "@/components/ui/section";

/**
 * Screenshot walkthrough for the Gemini custom-app flow. The images are real
 * captures from gemini.google.com, cropped to the part that matters so a new
 * author can compare their screen with ours step by step.
 */

type Shot = {
  step: string;
  title: string;
  body: ReactNode;
  src: string;
  alt: string;
};

export function CreatorSetupGallery({ endpoint }: { endpoint: string }) {
  const shots: Shot[] = [
    {
      step: "01",
      title: "Open Connectors in Gemini",
      body: "On a computer, open gemini.google.com → Settings → Connected Apps. You land on this Connectors screen; the button you need is Custom, top right.",
      src: "/creator-mcp/gemini-1-connectors.webp",
      alt: "Gemini Connectors settings screen with the Custom button highlighted in the top right",
    },
    {
      step: "02",
      title: "Paste the MCP endpoint",
      body: (
        <>
          The field wants the MCP endpoint, not the settings page:{" "}
          <code className="break-all font-mono text-[13px] text-paper">{endpoint}</code>
        </>
      ),
      src: "/creator-mcp/gemini-2-url.webp",
      alt: "Connect to an MCP server dialog in Gemini with the MCP server URL field and Next button",
    },
    {
      step: "03",
      title: "Continue through Google",
      body: "Google shows this link screen once per account. It is the normal custom-app handshake, and it lists exactly what Gemini may do with the connection.",
      src: "/creator-mcp/gemini-3-google-link.webp",
      alt: "Google account linking screen for the custom Blackstudy app listing MCP tool permissions",
    },
    {
      step: "04",
      title: "Approve on BlackStudy",
      body: "Sign in if needed, read the three permissions, then press Allow and connect. Your first article still enters admin review before it goes public.",
      src: "/creator-mcp/gemini-4-consent.webp",
      alt: "BlackStudy consent page asking to allow Gemini to read, draft and publish articles",
    },
  ];

  return (
    <div className="mx-auto mt-14 max-w-6xl" data-hub-reveal>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <Eyebrow>Gemini walkthrough</Eyebrow>
          <h3 className="mt-3 font-serif text-2xl leading-tight tracking-[-0.015em] text-paper md:text-3xl">
            The whole setup, on screen
          </h3>
        </div>
        <p className="font-mono text-[11px] tracking-[0.04em] text-muted">
          Captured 7 Dec 2026 · Gemini web
        </p>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {shots.map((shot) => (
          <figure
            key={shot.step}
            className="overflow-hidden rounded-lg border border-line bg-forest/40"
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <span className="font-mono text-[11px] tracking-[0.08em] text-lime">
                STEP {shot.step}
              </span>
              <span className="font-mono text-[11px] text-muted">Gemini</span>
            </div>
            <Image
              src={shot.src}
              alt={shot.alt}
              width={960}
              height={720}
              sizes="(min-width: 640px) 50vw, 100vw"
              className="h-auto w-full"
            />
            <figcaption className="border-t border-line px-4 py-4">
              <p className="text-sm font-medium text-paper">{shot.title}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{shot.body}</p>
            </figcaption>
          </figure>
        ))}
      </div>

      <p className="mt-4 text-sm leading-relaxed text-muted">
        After the last screen, open a Gemini chat, type{" "}
        <code className="font-mono text-paper">@</code>, and pick{" "}
        <span className="text-paper">BlackStudy Creator</span>. If it is missing, reload Gemini
        once — Google caches the connector list per account.
      </p>
    </div>
  );
}
