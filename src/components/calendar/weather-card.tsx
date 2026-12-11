"use client";

import { useEffect, useState } from "react";
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  LocateFixed,
  Sun,
  type LucideIcon,
} from "lucide-react";
import type { WeatherSnapshot } from "@/lib/weather";
import { cn } from "@/lib/utils";

const DELHI = { latitude: 28.6139, longitude: 77.209, name: "New Delhi" };

type Conditions = { label: string; Icon: LucideIcon };

/** WMO weather codes, grouped the way a student actually reads them. */
function conditions(code: number): Conditions {
  if (code === 0) return { label: "Clear sky", Icon: Sun };
  if (code <= 2) return { label: "Mostly clear", Icon: CloudSun };
  if (code === 3) return { label: "Overcast", Icon: Cloud };
  if (code <= 48) return { label: "Fog", Icon: CloudFog };
  if (code <= 57) return { label: "Drizzle", Icon: CloudDrizzle };
  if (code <= 67) return { label: "Rain", Icon: CloudRain };
  if (code <= 77) return { label: "Snow", Icon: CloudSnow };
  if (code <= 82) return { label: "Showers", Icon: CloudRain };
  if (code <= 86) return { label: "Snow showers", Icon: CloudSnow };
  return { label: "Thunderstorm", Icon: CloudLightning };
}

async function readWeather(
  latitude: number,
  longitude: number,
  place: string,
): Promise<WeatherSnapshot> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(latitude));
  url.searchParams.set("longitude", String(longitude));
  url.searchParams.set("current", "temperature_2m,weather_code");
  url.searchParams.set("timezone", "Asia/Kolkata");
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error("weather unavailable");
  const data = (await response.json()) as {
    current?: { temperature_2m?: number; weather_code?: number };
  };
  const temperature = data.current?.temperature_2m;
  const code = data.current?.weather_code;
  if (typeof temperature !== "number" || typeof code !== "number") {
    throw new Error("weather unavailable");
  }
  return { temperature, code, place };
}

export function WeatherCard({
  variant = "card",
  tone = "light",
  initial = null,
  className,
}: {
  variant?: "card" | "chip" | "line";
  tone?: "light" | "dark";
  initial?: WeatherSnapshot | null;
  className?: string;
}) {
  const [weather, setWeather] = useState<WeatherSnapshot | null>(initial);
  const [state, setState] = useState<"loading" | "ready" | "error">(
    initial ? "ready" : "loading",
  );
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    if (initial) return;
    let active = true;
    readWeather(DELHI.latitude, DELHI.longitude, DELHI.name)
      .then((next) => {
        if (!active) return;
        setWeather(next);
        setState("ready");
      })
      .catch(() => {
        if (active) setState("error");
      });
    return () => {
      active = false;
    };
  }, [initial]);

  function useMyLocation() {
    if (!navigator.geolocation || locating) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        readWeather(
          Number(position.coords.latitude.toFixed(3)),
          Number(position.coords.longitude.toFixed(3)),
          "Your location",
        )
          .then((next) => {
            setWeather(next);
            setState("ready");
          })
          .catch(() => setState("error"))
          .finally(() => setLocating(false));
      },
      () => setLocating(false),
      { timeout: 8000, maximumAge: 600_000 },
    );
  }

  const info = weather ? conditions(weather.code) : null;
  const Icon = info?.Icon ?? CloudSun;
  const dark = tone === "dark";

  if (variant === "line") {
    return (
      <p
        className={cn(
          "inline-flex max-w-full items-center gap-1.5 text-xs",
          dark ? "text-white/55" : "text-[var(--cal-muted)]",
          className,
        )}
        aria-live="polite"
      >
        <Icon className={cn("size-3.5 shrink-0", dark ? "text-white/80" : "text-[var(--cal-danger)]")} aria-hidden />
        {state === "ready" && weather ? (
          <span className="truncate">
            <span className={dark ? "font-medium text-white/80" : "font-medium text-[var(--cal-ink)]"}>
              {Math.round(weather.temperature)}°
            </span>{" "}
            {info?.label} · {weather.place}
          </span>
        ) : state === "error" ? (
          <span>Weather unavailable</span>
        ) : (
          <span>Reading weather…</span>
        )}
      </p>
    );
  }

  if (variant === "chip") {
    return (
      <div
        className={cn(
          "inline-flex max-w-full items-center gap-2 rounded-full border px-3 py-1.5 text-xs backdrop-blur",
          dark
            ? "border-white/20 bg-white/10 text-white/80"
            : "border-line bg-card/80 text-muted",
          className,
        )}
        aria-live="polite"
      >
        <Icon className={cn("size-4 shrink-0", dark ? "text-white" : "text-lime")} aria-hidden />
        {state === "ready" && weather ? (
          <>
            <span className={cn("font-medium", dark ? "text-white" : "text-paper")}>
              {Math.round(weather.temperature)}°C
            </span>
            <span className="truncate">{info?.label}</span>
            <span className={dark ? "text-white/50" : "text-muted/70"}>· {weather.place}</span>
          </>
        ) : state === "error" ? (
          <span>Weather unavailable</span>
        ) : (
          <span>Reading weather…</span>
        )}
        <button
          type="button"
          onClick={useMyLocation}
          className={cn(
            "ml-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-wide transition-colors",
            dark
              ? "border-white/20 text-white/70 hover:border-white/50 hover:text-white"
              : "border-line text-muted hover:border-lime/50 hover:text-lime",
          )}
          aria-label="Use my location for weather"
        >
          <LocateFixed className={cn("size-3", locating && "animate-pulse")} aria-hidden />
          {locating ? "Locating" : "Here"}
        </button>
      </div>
    );
  }

  return (
    <section
      aria-label="Weather"
      className={cn(
        "rounded-xl border border-[var(--cal-card-line)] bg-[var(--cal-card)] p-4 shadow-[var(--cal-shadow)]",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--cal-faint)]">
          Weather
        </p>
        <button
          type="button"
          onClick={useMyLocation}
          className="inline-flex items-center gap-1 text-[9px] uppercase tracking-wide text-muted transition-colors hover:text-lime"
        >
          <LocateFixed className={cn("size-3", locating && "animate-pulse")} aria-hidden />
          {locating ? "Locating" : "My location"}
        </button>
      </div>
      <div className="mt-2 flex items-end gap-2.5" aria-live="polite">
        <Icon className="mb-1 size-7 shrink-0 text-lime" aria-hidden />
        <p className="text-4xl font-semibold leading-none tracking-[-0.05em] text-paper">
          {state === "ready" && weather ? `${Math.round(weather.temperature)}°` : "—"}
        </p>
        <div className="min-w-0 pb-0.5">
          <p className="truncate text-xs font-medium text-paper">
            {state === "ready" ? info?.label : state === "error" ? "Unavailable" : "Reading…"}
          </p>
          <p className="truncate text-[10px] text-muted">
            {state === "ready" && weather ? weather.place : "Open-Meteo"}
          </p>
        </div>
      </div>
    </section>
  );
}
