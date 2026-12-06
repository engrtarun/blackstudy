"use client";

import { useRef, useState, type PointerEvent } from "react";

const MAX_PULL = 112;

export function FooterDockWordmark() {
  const drag = useRef<{ pointerId: number; startY: number } | null>(null);
  const [pull, setPull] = useState(0);
  const [dragging, setDragging] = useState(false);

  const finishDrag = (pointerId: number) => {
    if (drag.current?.pointerId !== pointerId) return;
    drag.current = null;
    setDragging(false);
    setPull(0);
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    drag.current = { pointerId: event.pointerId, startY: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    setPull(Math.min(MAX_PULL, Math.max(0, drag.current.startY - event.clientY)));
  };

  return (
    <div
      aria-hidden="true"
      data-dragging={dragging}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(event) => finishDrag(event.pointerId)}
      onPointerCancel={(event) => finishDrag(event.pointerId)}
      className="giant-wordmark footer-dock-wordmark mx-auto mt-7 w-[calc(100%-48px)] max-w-[1200px] select-none text-center font-extrabold uppercase tracking-[-0.04em] cursor-grab active:cursor-grabbing touch-none lg:pointer-events-none"
      style={{
        clipPath: "inset(0px 0px 0.126em)",
        marginBottom: "-0.126em",
        fontSize: "clamp(10px, calc(11.5cqw - 5.5px), 140px)",
        lineHeight: 0.92,
        transform: `translate3d(0, -${pull}px, 0) scaleY(${1 + (pull / MAX_PULL) * 0.12})`,
      }}
    >
      BLACKSTUDY
    </div>
  );
}
