"use client";

import { useEffect, useRef } from "react";
import { ArrowUpRight } from "lucide-react";

type OrbitLogo = {
  id: string;
  title: string;
  orbit: "outer" | "inner";
  index: number;
  count: number;
  bg: string;
  fg: string;
  renderIcon: () => React.ReactNode;
};

const OUTER_LOGOS: OrbitLogo[] = [
  {
    id: "t9apk",
    title: "T9 APK Tools",
    orbit: "outer",
    index: 0,
    count: 6,
    bg: "#151A12",
    fg: "#C8FF2E",
    renderIcon: () => (
      <svg viewBox="0 0 108 108" className="size-[72%] block" aria-hidden="true">
        <rect x="4" y="4" width="100" height="100" rx="24" fill="#151A12" stroke="#2A3524" />
        <path d="M30 80L45 65" stroke="#C8FF2E" strokeWidth="15" strokeLinecap="round" fill="none" />
        <path d="M47 62L78 31" stroke="#F2F5EC" strokeWidth="5.5" strokeLinecap="round" fill="none" />
        <path d="M75 25L82 23L84 30L78 34Z" fill="#F2F5EC" />
        <path d="M54 52L31 26M54 52L28 41M54 52L71 81" stroke="#C8FF2E" strokeWidth="14" strokeLinecap="round" fill="none" />
        <path d="M54 52L82 61" stroke="#3A4145" strokeWidth="14" strokeLinecap="round" fill="none" />
        <path d="M81 60.5L87 63.5" stroke="#C8FF2E" strokeWidth="14" strokeLinecap="round" fill="none" />
        <circle cx="54" cy="52" r="8" fill="#12170F" stroke="#C8FF2E" strokeWidth="3" />
        <circle cx="54" cy="52" r="3" fill="#F2F5EC" />
      </svg>
    ),
  },
  {
    id: "tyoutube",
    title: "T-YouTube",
    orbit: "outer",
    index: 1,
    count: 6,
    bg: "#F7F7F7",
    fg: "#E62117",
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="size-[58%] block fill-current" aria-hidden="true">
        <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.8V8.2l6.5 3.8-6.5 3.8Z" />
      </svg>
    ),
  },
  {
    id: "huggingface",
    title: "Hugging Face",
    orbit: "outer",
    index: 2,
    count: 6,
    bg: "#FFD21E",
    fg: "#181818",
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="size-[58%] block fill-current" aria-hidden="true">
        <path d="M12.025 1.13c-5.77 0-10.449 4.647-10.449 10.378 0 1.112.178 2.181.503 3.185.064-.222.203-.444.416-.577a.96.96 0 0 1 .524-.15c.293 0 .584.124.84.284.278.173.48.408.71.694.226.282.458.611.684.951v-.014c.017-.324.106-.622.264-.874s.403-.487.762-.543c.3-.047.596.06.787.203s.31.313.4.467c.15.257.212.468.233.542.01.026.653 1.552 1.657 2.54.616.605 1.01 1.223 1.082 1.912.055.537-.096 1.059-.38 1.572.637.121 1.294.187 1.967.187.657 0 1.298-.063 1.921-.178-.287-.517-.44-1.041-.384-1.581.07-.69.465-1.307 1.081-1.913 1.004-.987 1.647-2.513 1.657-2.539.021-.074.083-.285.233-.542.09-.154.208-.323.4-.467a1.08 1.08 0 0 1 .787-.203c.359.056.604.29.762.543s.247.55.265.874v.015c.225-.34.457-.67.683-.952.23-.286.432-.52.71-.694.257-.16.547-.284.84-.285a.97.97 0 0 1 .524.151c.228.143.373.388.43.625l.006.04a10.3 10.3 0 0 0 .534-3.273c0-5.731-4.678-10.378-10.449-10.378M8.327 6.583a1.5 1.5 0 0 1 .713.174 1.487 1.487 0 0 1 .617 2.013c-.183.343-.762-.214-1.102-.094-.38.134-.532.914-.917.71a1.487 1.487 0 0 1 .69-2.803m7.486 0a1.487 1.487 0 0 1 .689 2.803c-.385.204-.536-.576-.916-.71-.34-.12-.92.437-1.103.094a1.487 1.487 0 0 1 .617-2.013 1.5 1.5 0 0 1 .713-.174" />
      </svg>
    ),
  },
  {
    id: "kaggle",
    title: "Kaggle",
    orbit: "outer",
    index: 3,
    count: 6,
    bg: "#20BEFF",
    fg: "#FFFFFF",
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="size-[58%] block fill-current" aria-hidden="true">
        <path d="M18.825 23.859c-.022.092-.117.141-.281.141h-3.139c-.187 0-.351-.082-.492-.248l-5.178-6.589-1.448 1.374v5.111c0 .235-.117.352-.351.352H5.505c-.236 0-.354-.117-.354-.352V.353c0-.233.118-.353.354-.353h2.431c.234 0 .351.12.351.353v14.343l6.203-6.272c.165-.165.33-.246.495-.246h3.239c.144 0 .236.06.285.18.046.149.034.255-.036.315l-6.555 6.344 6.836 8.507c.095.104.117.208.07.358" />
      </svg>
    ),
  },
  {
    id: "opencode",
    title: "OpenCode",
    orbit: "outer",
    index: 4,
    count: 6,
    bg: "#151515",
    fg: "#FFFFFF",
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="size-[54%] block fill-current" aria-hidden="true">
        <path d="M22 24H2V0h20zM17 4.8H7v14.4h10z" />
      </svg>
    ),
  },
  {
    id: "chatgpt",
    title: "OpenAI / ChatGPT",
    orbit: "outer",
    index: 5,
    count: 6,
    bg: "#F5F7F5",
    fg: "#111111",
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="size-[58%] block fill-current" aria-hidden="true">
        <path d="M22.28 9.82a5.98 5.98 0 0 0-.52-4.91 6.05 6.05 0 0 0-6.51-2.9A6.07 6.07 0 0 0 4.98 4.18a5.98 5.98 0 0 0-4 2.9 6.05 6.05 0 0 0 .74 7.1 5.98 5.98 0 0 0 .51 4.91 6.05 6.05 0 0 0 6.52 2.9A5.99 5.99 0 0 0 13.26 24a6.06 6.06 0 0 0 5.77-4.21 5.99 5.99 0 0 0 4-2.9 6.06 6.06 0 0 0-.75-7.07ZM13.26 22.43a4.48 4.48 0 0 1-2.88-1.04l.14-.08 4.78-2.76a.8.8 0 0 0 .39-.68v-6.74l2.02 1.17a.07.07 0 0 1 .04.05v5.58a4.5 4.5 0 0 1-4.49 4.5Zm-9.66-4.12a4.47 4.47 0 0 1-.54-3.02l.14.09 4.78 2.75a.78.78 0 0 0 .79 0l5.84-3.37v2.33a.08.08 0 0 1-.03.06L9.74 19.95a4.5 4.5 0 0 1-6.14-1.64ZM2.34 7.9a4.49 4.49 0 0 1 2.37-1.97V11.6a.77.77 0 0 0 .39.68l5.81 3.35-2.02 1.17a.08.08 0 0 1-.07 0l-4.84-2.79A4.5 4.5 0 0 1 2.34 7.9Zm16.6 3.86-5.83-3.39 2.02-1.16a.08.08 0 0 1 .07 0l4.83 2.79a4.49 4.49 0 0 1-.68 8.1v-5.67a.79.79 0 0 0-.41-.67Zm2.01-3.03-.14-.09-4.77-2.78a.78.78 0 0 0-.79 0L9.41 9.23V6.9a.07.07 0 0 1 .03-.06l4.83-2.79a4.5 4.5 0 0 1 6.68 4.66ZM8.31 12.86l-2.02-1.16a.08.08 0 0 1-.04-.06V6.07a4.5 4.5 0 0 1 7.38-3.45l-.14.08-4.78 2.76a.8.8 0 0 0-.39.68Zm1.1-2.37 2.6-1.5 2.6 1.5v3l-2.6 1.5-2.6-1.5Z" />
      </svg>
    ),
  },
];

const INNER_LOGOS: OrbitLogo[] = [
  {
    id: "claudecode",
    title: "Claude Code",
    orbit: "inner",
    index: 0,
    count: 5,
    bg: "#D97757",
    fg: "#FFFFFF",
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="size-[58%] block fill-current" aria-hidden="true">
        <path d="M21 10.5h3v3h-3v3h-1.5v3H18v-3h-1.5v3H15v-3H9v3H7.5v-3H6v3H4.5v-3H3v-3H0v-3h3v-6h18Zm-15 0h1.5v-3H6Zm10.5 0H18v-3h-1.5z" />
      </svg>
    ),
  },
  {
    id: "javascript",
    title: "JavaScript",
    orbit: "inner",
    index: 1,
    count: 5,
    bg: "#F7DF1E",
    fg: "#111111",
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="size-[58%] block fill-current" aria-hidden="true">
        <path d="M0 0h24v24H0V0zm22.034 18.276c-.175-1.095-.888-2.015-3.003-2.873-.736-.345-1.554-.585-1.797-1.14-.091-.33-.105-.51-.046-.705.15-.646.915-.84 1.515-.66.39.12.75.42.976.9 1.034-.676 1.034-.676 1.755-1.125-.27-.42-.404-.601-.586-.78-.63-.705-1.469-1.065-2.834-1.034l-.705.089c-.676.165-1.32.525-1.71 1.005-1.14 1.291-.811 3.541.569 4.471 1.365 1.02 3.361 1.244 3.616 2.205.24 1.17-.87 1.545-1.966 1.41-.811-.18-1.26-.586-1.755-1.336l-1.83 1.051c.21.48.45.689.81 1.109 1.74 1.756 6.09 1.666 6.871-1.004.029-.09.24-.705.074-1.65l.046.067zm-8.983-7.245h-2.248c0 1.938-.009 3.864-.009 5.805 0 1.232.063 2.363-.138 2.711-.33.689-1.18.601-1.566.48-.396-.196-.597-.466-.83-.855-.063-.105-.11-.196-.127-.196l-1.825 1.125c.305.63.75 1.172 1.324 1.517.855.51 2.004.675 3.207.405.783-.226 1.458-.691 1.811-1.411.51-.93.402-2.07.397-3.346.012-2.054 0-4.109 0-6.179l.004-.056z" />
      </svg>
    ),
  },
  {
    id: "typescript",
    title: "TypeScript",
    orbit: "inner",
    index: 2,
    count: 5,
    bg: "#3178C6",
    fg: "#FFFFFF",
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="size-[58%] block fill-current" aria-hidden="true">
        <path d="M1.125 0C.502 0 0 .502 0 1.125v21.75C0 23.498.502 24 1.125 24h21.75c.623 0 1.125-.502 1.125-1.125V1.125C24 .502 23.498 0 22.875 0zm17.363 9.75c.612 0 1.154.037 1.627.111a6.38 6.38 0 0 1 1.306.34v2.458a3.95 3.95 0 0 0-.643-.361 5.093 5.093 0 0 0-.717-.26 5.453 5.453 0 0 0-1.426-.2c-.3 0-.573.028-.819.086a2.1 2.1 0 0 0-.623.242c-.17.104-.3.229-.393.374a.888.888 0 0 0-.14.49c0 .196.053.373.156.529.104.156.252.304.443.444s.423.276.696.41c.273.135.582.274.926.416.47.197.892.407 1.266.628.374.222.695.473.963.753.268.279.472.598.614.957.142.359.214.776.214 1.253 0 .657-.125 1.21-.373 1.656a3.033 3.033 0 0 1-1.012 1.085 4.38 4.38 0 0 1-1.487.596c-.566.12-1.163.18-1.79.18a9.916 9.916 0 0 1-1.84-.164 5.544 5.544 0 0 1-1.512-.493v-2.63a5.033 5.033 0 0 0 3.237 1.2c.333 0 .624-.03.872-.09.249-.06.456-.144.623-.25.166-.108.29-.234.373-.38a1.023 1.023 0 0 0-.074-1.089 2.12 2.12 0 0 0-.537-.5 5.597 5.597 0 0 0-.807-.444 27.72 27.72 0 0 0-1.007-.436c-.918-.383-1.602-.852-2.053-1.405-.45-.553-.676-1.222-.676-2.005 0-.614.123-1.141.369-1.582.246-.441.58-.804 1.004-1.089a4.494 4.494 0 0 1 1.47-.629 7.536 7.536 0 0 1 1.77-.201zm-15.113.188h9.563v2.166H9.506v9.646H6.789v-9.646H3.375z" />
      </svg>
    ),
  },
  {
    id: "instagram",
    title: "Instagram",
    orbit: "inner",
    index: 3,
    count: 5,
    bg: "#E1306C",
    fg: "#FFFFFF",
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="size-[58%] block fill-current" aria-hidden="true">
        <path d="M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077" />
      </svg>
    ),
  },
  {
    id: "github",
    title: "GitHub",
    orbit: "inner",
    index: 4,
    count: 5,
    bg: "#171717",
    fg: "#FFFFFF",
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="size-[60%] block fill-current" aria-hidden="true">
        <path d="M12 2C6.48 2 2 6.58 2 12.23c0 4.51 2.87 8.34 6.84 9.69.5.1.68-.22.68-.49 0-.24-.01-.88-.01-1.72-2.78.62-3.37-1.37-3.37-1.37-.45-1.19-1.11-1.5-1.11-1.5-.91-.64.07-.62.07-.62 1 .07 1.53 1.06 1.53 1.06.89 1.56 2.34 1.11 2.91.85.09-.66.35-1.11.63-1.37-2.22-.26-4.56-1.14-4.56-5.06 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.28 2.75 1.05A9.4 9.4 0 0 1 12 6.93c.85 0 1.71.12 2.51.34 1.91-1.33 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.93-2.34 4.79-4.57 5.05.36.32.68.94.68 1.9 0 1.37-.01 2.47-.01 2.81 0 .27.18.6.69.49A10.24 10.24 0 0 0 22 12.23C22 6.58 17.52 2 12 2Z" />
      </svg>
    ),
  },
];

const EYEBROW_LETTERS = Array.from("SELECTED PROJECTS");
const LINE_ONE_WORDS = ["A", "few", "things"];
const LINE_TWO_WORDS = ["I've", "built."];

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const easeInOut = (t: number) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

function orbitCoord(index: number, count: number) {
  const rad = ((-90 + (360 / count) * index) * Math.PI) / 180;
  return {
    top: `${(50 + Math.sin(rad) * 50).toFixed(4)}%`,
    left: `${(50 + Math.cos(rad) * 50).toFixed(4)}%`,
  };
}

function currentSpinAngle(spin: HTMLElement | null) {
  if (!spin) return 0;
  const transform = window.getComputedStyle(spin).transform;
  if (!transform || transform === "none") return 0;
  try {
    const m = new DOMMatrixReadOnly(transform);
    return Math.atan2(m.b, m.a);
  } catch {
    return 0;
  }
}

export function GalaxyProjectsSection() {
  const storyRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const story = storyRef.current;
    const stage = stageRef.current;
    const content = contentRef.current;
    const outerOrbit = outerRef.current;
    const innerOrbit = innerRef.current;
    if (!story || !stage || !content || !outerOrbit || !innerOrbit) return;

    const logos = Array.from(stage.querySelectorAll<HTMLElement>("[data-orbit-logo]"));
    const offsets = logos.map(() => ({ x: 0, y: 0 }));
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let pointer: { x: number; y: number } | null = null;
    let pointerFine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let raf = 0;

    const orbitEls = [
      { el: outerOrbit, direction: 1 },
      { el: innerOrbit, direction: -1 },
    ];

    const paint = () => {
      raf = 0;
      const rect = story.getBoundingClientRect();
      // Start small-cluster bloom cleanly as the stage enters below Reviews (`0.42 * vh`),
      // then run the full orbit unfold (0..0.38), copy hold (0.36..0.84), and soft exit.
      const totalScroll = Math.max(1, story.offsetHeight - window.innerHeight * 0.72);
      const p = reduceMotion
        ? 0.55
        : clamp((window.innerHeight * 0.28 - rect.top) / totalScroll);

      const formation = easeInOut(clamp(p / 0.36));
      const exit = easeInOut(clamp((p - 0.84) / 0.16));

      // Keep the tight initial cluster compact (~28% scale, crisp badges visible) rather than giant or blank.
      const scale = p < 0.36 ? 0.28 + 0.72 * formation : p < 0.84 ? 1 : 1 + 0.65 * exit;
      const orbitOpacity = p < 0.84 ? 1 : 1 - 0.72 * exit;

      for (const { el, direction } of orbitEls) {
        const scrollTurn = direction * 180 * p;
        el.style.transform = `scale(${scale}) rotate(${scrollTurn}deg)`;
        el.style.opacity = String(orbitOpacity);
      }

      const reveal = reduceMotion ? 1 : easeOut(clamp((p - 0.32) / 0.12));
      content.style.opacity = String(reduceMotion ? 1 : reveal * (1 - 0.45 * exit));
      content.style.transform = `translate3d(0, ${18 * (1 - reveal) - 18 * exit}px, 0)`;
      content.style.pointerEvents = reduceMotion || (p >= 0.36 && p < 0.94) ? "auto" : "none";
      stage.classList.toggle("is-copy-visible", reduceMotion || p >= 0.34);

      const logoReveal = reduceMotion ? 1 : 0.56 + 0.44 * easeOut(clamp(p / 0.34));
      const pointerActive = Boolean(pointer) && p >= 0.40 && p < 0.90 && !reduceMotion;
      const radius = pointerFine ? 520 : Math.min(390, window.innerWidth * 0.95);
      const strength = pointerFine ? 0.62 : 0.72;
      const smooth = pointerFine ? 0.16 : 0.19;

      for (let index = 0; index < logos.length; index += 1) {
        const logo = logos[index]!;
        const offset = offsets[index]!;
        let targetX = 0;
        let targetY = 0;
        if (pointerActive && pointer) {
          const box = logo.getBoundingClientRect();
          const dx = pointer.x - (box.left + box.width / 2);
          const dy = pointer.y - (box.top + box.height / 2);
          const distance = Math.hypot(dx, dy);
          const force = Math.pow(Math.max(0, 1 - distance / radius), 2) * strength;
          targetX = dx * force;
          targetY = dy * force;
        }
        offset.x += (targetX - offset.x) * smooth;
        offset.y += (targetY - offset.y) * smooth;

        const orbit = logo.closest<HTMLElement>(".galaxy-orbit");
        const direction = orbit?.dataset.orbit === "inner" ? -1 : 1;
        const scrollAngle = (direction * 180 * p * Math.PI) / 180;
        const spin = logo.closest<HTMLElement>(".galaxy-orbit-spin");
        const totalAngle = scrollAngle + currentSpinAngle(spin);
        const cos = Math.cos(totalAngle);
        const sin = Math.sin(totalAngle);
        const safeScale = Math.max(0.035, scale);
        const localX = (cos * offset.x + sin * offset.y) / safeScale;
        const localY = (-sin * offset.x + cos * offset.y) / safeScale;

        logo.style.transform = `translate3d(${localX}px, ${localY}px, 0) scale(${logoReveal})`;
        logo.style.clipPath = `circle(${logoReveal * 100}% at 50% 50%)`;
      }

      const settling = offsets.some((o) => Math.abs(o.x) > 0.12 || Math.abs(o.y) > 0.12);
      if (pointerActive || settling) schedulePaint();
    };

    const schedulePaint = () => {
      if (!raf) raf = window.requestAnimationFrame(paint);
    };

    const setPointer = (e: PointerEvent) => {
      pointer = { x: e.clientX, y: e.clientY };
      schedulePaint();
    };

    const releasePointer = () => {
      pointer = null;
      schedulePaint();
    };

    const onResize = () => {
      pointerFine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
      schedulePaint();
    };

    stage.addEventListener("pointermove", setPointer, { passive: true });
    stage.addEventListener("pointerdown", setPointer, { passive: true });
    stage.addEventListener("pointerup", releasePointer, { passive: true });
    stage.addEventListener("pointercancel", releasePointer, { passive: true });
    stage.addEventListener("pointerleave", releasePointer, { passive: true });
    window.addEventListener("scroll", schedulePaint, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });

    schedulePaint();

    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      stage.removeEventListener("pointermove", setPointer);
      stage.removeEventListener("pointerdown", setPointer);
      stage.removeEventListener("pointerup", releasePointer);
      stage.removeEventListener("pointercancel", releasePointer);
      stage.removeEventListener("pointerleave", releasePointer);
      window.removeEventListener("scroll", schedulePaint);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const renderOrbitGroup = (
    logos: OrbitLogo[],
    variant: "outer" | "inner",
    refObj: React.RefObject<HTMLDivElement | null>,
  ) => (
    <div
      ref={refObj}
      data-orbit={variant}
      aria-hidden="true"
      className={variant === "outer" ? "galaxy-orbit galaxy-orbit--outer" : "galaxy-orbit galaxy-orbit--inner"}
    >
      <div className="galaxy-orbit-spin">
        {logos.map((item) => {
          const coords = orbitCoord(item.index, item.count);
          return (
            <div
              key={item.id}
              data-orbit-logo
              title={item.title}
              className="galaxy-orbit-logo"
              style={{
                top: coords.top,
                left: coords.left,
                background: item.bg,
                color: item.fg,
              }}
            >
              <span className="galaxy-logo-counter">{item.renderIcon()}</span>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <section
      ref={storyRef}
      aria-label="Selected projects"
      className="galaxy-story @container border-t border-line bg-ink"
    >
      <div
        ref={stageRef}
        className="galaxy-stage sticky top-14 grid h-[calc(100svh-3.5rem)] min-h-[520px] w-full place-items-center overflow-hidden bg-ink"
      >
        <div aria-hidden className="dot-grid pointer-events-none absolute inset-0 opacity-25" />

        {renderOrbitGroup(OUTER_LOGOS, "outer", outerRef)}
        {renderOrbitGroup(INNER_LOGOS, "inner", innerRef)}

        <div ref={contentRef} className="galaxy-content">
          <p className="galaxy-eyebrow" aria-label="Selected projects">
            {EYEBROW_LETTERS.map((letter, idx) => (
              <span
                key={idx}
                className="galaxy-letter"
                style={{ transitionDelay: `${idx * 22}ms` }}
              >
                {letter === " " ? "\u00a0" : letter}
              </span>
            ))}
          </p>

          <h2 className="galaxy-title font-serif text-paper">
            <span className="galaxy-title-line">
              {LINE_ONE_WORDS.map((word, idx) => (
                <span
                  key={word}
                  className="galaxy-title-word"
                  style={{ transitionDelay: `${idx * 55 + 90}ms` }}
                >
                  {word}
                </span>
              ))}
            </span>
            <span className="galaxy-title-line">
              {LINE_TWO_WORDS.map((word, idx) => (
                <span
                  key={word}
                  className="galaxy-title-word"
                  style={{ transitionDelay: `${(idx + 3) * 55 + 90}ms` }}
                >
                  <em className="italic font-normal text-lime">{word}</em>
                </span>
              ))}
            </span>
          </h2>

          <p className="galaxy-description text-muted">
            Mostly tools I wanted to exist — from video editing to AI and browser workflows.
          </p>

          <div className="galaxy-cta-wrap">
            <a
              className="galaxy-cta"
              href="https://github.com/engrtarun"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open Tarun's GitHub profile"
            >
              <span className="galaxy-cta-main">
                See other projects <ArrowUpRight className="ml-1.5 size-4" aria-hidden />
              </span>
              <span className="galaxy-cta-alt" aria-hidden="true">
                View my GitHub <ArrowUpRight className="ml-1.5 size-4" aria-hidden />
              </span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
