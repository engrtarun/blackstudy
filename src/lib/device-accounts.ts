"use client";

const DEVICE_ACCOUNT_IDS_KEY = "bs_device_account_ids_v1";
const ACCOUNT_ID_RE = /^[0-9a-f-]{36}$/i;
const DEVICE_ACCOUNTS_CHANGE_EVENT = "bs-device-accounts-change";

export function subscribeToDeviceAccounts(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(DEVICE_ACCOUNTS_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(DEVICE_ACCOUNTS_CHANGE_EVENT, onStoreChange);
  };
}

export function getDeviceAccountIdsSnapshot() {
  if (typeof window === "undefined") return "[]";
  return window.localStorage.getItem(DEVICE_ACCOUNT_IDS_KEY) ?? "[]";
}

export function parseDeviceAccountIdsSnapshot(snapshot: string): string[] {
  try {
    const value: unknown = JSON.parse(snapshot);
    if (!Array.isArray(value)) return [];
    return Array.from(new Set(value.filter((id): id is string => typeof id === "string" && ACCOUNT_ID_RE.test(id))));
  } catch {
    return [];
  }
}

export function getDeviceAccountIds(): string[] {
  return parseDeviceAccountIdsSnapshot(getDeviceAccountIdsSnapshot());
}

export function rememberAccountOnDevice(id: string) {
  if (typeof window === "undefined" || !ACCOUNT_ID_RE.test(id)) return;
  const ids = getDeviceAccountIds().filter((savedId) => savedId !== id);
  window.localStorage.setItem(DEVICE_ACCOUNT_IDS_KEY, JSON.stringify([id, ...ids].slice(0, 8)));
  window.dispatchEvent(new Event(DEVICE_ACCOUNTS_CHANGE_EVENT));
}

export function forgetAccountOnDevice(id: string) {
  if (typeof window === "undefined") return;
  const ids = getDeviceAccountIds().filter((savedId) => savedId !== id);
  if (ids.length) window.localStorage.setItem(DEVICE_ACCOUNT_IDS_KEY, JSON.stringify(ids));
  else window.localStorage.removeItem(DEVICE_ACCOUNT_IDS_KEY);
  window.dispatchEvent(new Event(DEVICE_ACCOUNTS_CHANGE_EVENT));
}
