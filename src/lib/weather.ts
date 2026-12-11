import "server-only";

/**
 * Weather stays a free, key-less integration: Open-Meteo is fetched on the
 * server so the first render already has a temperature, and the browser only
 * asks for a location when the visitor explicitly taps "My location".
 */

export type WeatherSnapshot = {
  temperature: number;
  code: number;
  place: string;
};

export const DEFAULT_WEATHER_PLACE = "New Delhi";
const DELHI = { latitude: 28.6139, longitude: 77.209 };

function endpoint(latitude: number, longitude: number) {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(latitude));
  url.searchParams.set("longitude", String(longitude));
  url.searchParams.set("current", "temperature_2m,weather_code");
  url.searchParams.set("timezone", "Asia/Kolkata");
  return url;
}

export async function getDefaultWeather(): Promise<WeatherSnapshot | null> {
  try {
    const response = await fetch(endpoint(DELHI.latitude, DELHI.longitude), {
      next: { revalidate: 900 },
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as {
      current?: { temperature_2m?: number; weather_code?: number };
    };
    const temperature = data.current?.temperature_2m;
    const code = data.current?.weather_code;
    if (typeof temperature !== "number" || typeof code !== "number") return null;
    return { temperature, code, place: DEFAULT_WEATHER_PLACE };
  } catch {
    // A missing forecast must never take the calendar down.
    return null;
  }
}
