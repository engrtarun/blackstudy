"use client";

import { Printer } from "lucide-react";

export function DiaryPrintButton() {
  return <button type="button" onClick={() => window.print()} className="inline-flex min-h-10 items-center gap-2 rounded-sm bg-lime px-3 text-sm font-semibold text-ink"><Printer className="size-4" aria-hidden />Print / Save as PDF</button>;
}
