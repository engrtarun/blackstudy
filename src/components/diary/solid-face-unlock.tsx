"use client";

import { useEffect, useRef } from "react";

type FaceUnlockHandle = {
  setDisabled: (disabled: boolean) => void;
  dispose: () => void;
};

/**
 * React owns the unlock page; the face panel is a Solid island mounted into
 * this empty host. The dynamic import keeps Solid off the server render.
 */
export function SolidFaceUnlock({
  disabled,
  onBusyChange,
  onSuccess,
}: {
  disabled: boolean;
  onBusyChange: (busy: boolean) => void;
  onSuccess: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const handle = useRef<FaceUnlockHandle | null>(null);
  const handlers = useRef({ onBusyChange, onSuccess });

  useEffect(() => {
    handlers.current = { onBusyChange, onSuccess };
  }, [onBusyChange, onSuccess]);

  useEffect(() => {
    let cancelled = false;
    void import("@/components/diary/solid/face-unlock.jsx").then(({ mountFaceUnlock }) => {
      if (cancelled || !host.current) return;
      handle.current = mountFaceUnlock(host.current, {
        disabled,
        onBusyChange: (busy) => handlers.current.onBusyChange(busy),
        onSuccess: () => handlers.current.onSuccess(),
      });
    });
    return () => {
      cancelled = true;
      handle.current?.dispose();
      handle.current = null;
    };
    // The island owns its state after mount; only `disabled` is pushed in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    handle.current?.setDisabled(disabled);
  }, [disabled]);

  return <div ref={host} data-solid-face-unlock="" />;
}
