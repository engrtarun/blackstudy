"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Fingerprint, Loader2, Plus, Trash2 } from "lucide-react";
import {
  browserSupportsWebAuthn,
  platformAuthenticatorIsAvailable,
  startRegistration,
} from "@simplewebauthn/browser";
import { PinPad } from "@/components/diary/pin-pad";
import {
  addBiometricDevice,
  finishBiometricDevice,
  removeBiometricDeviceAction,
} from "@/lib/actions/diary-biometric";

type Device = { id: string; label: string };

function friendlyError(error: unknown) {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError" || name === "AbortError") {
    return "The device prompt was cancelled. Nothing changed.";
  }
  if (name === "InvalidStateError") {
    return "This device is already registered for the diary.";
  }
  if (name === "SecurityError") {
    return "This address cannot use device unlock. Open BlackStudy on its normal domain.";
  }
  return "This device could not be added. Your PIN still works.";
}

export function BiometricPanel({
  devices,
  lockEnabled,
}: {
  devices: Device[];
  lockEnabled: boolean;
}) {
  const router = useRouter();
  const [supported, setSupported] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function detect() {
      try {
        if (!browserSupportsWebAuthn()) {
          if (!cancelled) setSupported(false);
          return;
        }
        const platform = await platformAuthenticatorIsAvailable();
        if (!cancelled) setSupported(platform);
      } catch {
        if (!cancelled) setSupported(false);
      }
    }
    void detect();
    return () => {
      cancelled = true;
    };
  }, []);

  async function addDevice() {
    if (busy || pin.length !== 4) return;
    setBusy(true);
    setMessage(null);
    try {
      const start = await addBiometricDevice({ pin, label });
      if (!start.ok) {
        setMessage({ tone: "error", text: start.message });
        setPin("");
        return;
      }
      const response = await startRegistration({ optionsJSON: start.options });
      const finish = await finishBiometricDevice({ response, label: start.label });
      if (!finish.ok) {
        setMessage({ tone: "error", text: finish.message });
        setPin("");
        return;
      }
      setMessage({
        tone: "ok",
        text: `${finish.label} can now open the diary with your fingerprint or face.`,
      });
      setOpen(false);
      setPin("");
      setLabel("");
      router.refresh();
    } catch (error) {
      setMessage({ tone: "error", text: friendlyError(error) });
      setPin("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-[10px] border border-line bg-card p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-forest text-[#ff5624]">
            <Fingerprint className="size-5" aria-hidden />
          </span>
          <div>
            <h2 className="font-serif text-2xl text-paper">Fingerprint or face</h2>
            <p className="mt-1 max-w-xl text-sm leading-6 text-muted">
              Device unlock uses your phone or laptop&apos;s own security chip. The diary PIN stays
              the fallback and is never sent to the device.
            </p>
          </div>
        </div>
        <span className="rounded-full border border-line px-3 py-1.5 text-[11px] text-muted">
          {devices.length
            ? `${devices.length} device${devices.length === 1 ? "" : "s"}`
            : "Not added"}
        </span>
      </div>

      {!lockEnabled ? (
        <p className="mt-4 rounded-md border border-line bg-forest/50 px-4 py-3 text-sm leading-6 text-muted">
          Set a four-digit PIN first. Device unlock only replaces typing the PIN on a device you
          trust; it never works on its own.
        </p>
      ) : (
        <>
          {devices.length ? (
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {devices.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-line bg-forest/60 px-3 py-2.5 text-sm text-paper"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Check className="size-3.5 shrink-0 text-[#ff5624]" aria-hidden />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <form action={removeBiometricDeviceAction}>
                    <input type="hidden" name="deviceId" value={item.id} />
                    <button
                      className="grid size-10 place-items-center rounded-sm border border-line text-muted transition-colors hover:border-[#f0b4a6] hover:text-[#f0b4a6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff5624]/60"
                      aria-label={`Remove ${item.label}`}
                      title={`Remove ${item.label}`}
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          ) : null}

          {supported === false ? (
            <p className="mt-4 text-xs leading-5 text-muted">
              This browser does not offer a device fingerprint or face check. Your PIN still opens
              the diary everywhere.
            </p>
          ) : open ? (
            <div className="diary-rise mt-5 rounded-lg border border-[#ff5624]/25 bg-[#ff5624]/[0.05] p-4">
              <p className="eyebrow">Add this device</p>
              <label className="mt-3 block text-xs text-muted">
                Name for this device
                <input
                  value={label}
                  onChange={(event) => setLabel(event.currentTarget.value)}
                  maxLength={60}
                  placeholder="Phone, work laptop…"
                  className="mt-1.5 block min-h-10 w-full rounded-sm border border-line bg-forest px-3 text-sm text-paper outline-none focus:border-[#ff5624]"
                />
              </label>
              <div className="mt-4" aria-live="polite">
                <PinPad
                  value={pin}
                  onChange={setPin}
                  onComplete={() => {
                    void addDevice();
                  }}
                  label="Diary PIN to add this device"
                  hint={
                    busy
                      ? "Waiting for your device…"
                      : "Type your PIN once, then approve the fingerprint or face prompt."
                  }
                  disabled={busy}
                />
              </div>
              {message ? (
                <p
                  role="status"
                  className={
                    message.tone === "ok"
                      ? "mt-3 text-xs leading-5 text-[#ff5624]"
                      : "mt-3 text-xs leading-5 text-[#f0c5ba]"
                  }
                >
                  {message.text}
                </p>
              ) : null}
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setPin("");
                    setMessage(null);
                  }}
                  className="min-h-9 rounded-sm border border-line px-3 text-xs text-muted hover:text-paper"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-4">
              <button
                type="button"
                onClick={() => {
                  setOpen(true);
                  setMessage(null);
                }}
                disabled={supported === null}
                className="inline-flex min-h-10 items-center gap-2 rounded-sm border border-line px-4 text-sm text-paper hover:border-[#ff5624]/60 disabled:opacity-50"
              >
                {supported === null ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Plus className="size-4" aria-hidden />
                )}
                Add this device
              </button>
              {message?.tone === "ok" ? (
                <p role="status" className="mt-3 text-xs leading-5 text-[#ff5624]">
                  {message.text}
                </p>
              ) : null}
            </div>
          )}

          {!open && message?.tone === "error" ? (
            <p role="status" className="mt-3 text-xs leading-5 text-[#f0c5ba]">
              {message.text}
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
