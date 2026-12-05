"use client";

import dynamic from "next/dynamic";

// Dev-only visual feedback toolbar. The dynamic import keeps Agentation out of
// the initial client payload; layout.tsx also gates rendering on NODE_ENV.
const Agentation = dynamic(
  () => import("agentation").then((mod) => mod.Agentation),
  { ssr: false },
);

export function AgentationDev() {
  return <Agentation endpoint="http://localhost:4747" appName="BlackStudy" />;
}
