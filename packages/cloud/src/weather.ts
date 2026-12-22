import { REQUEST_TIMEOUT_MS, cloudFetch } from "./request.js";
import type { CloudValue, Weather, WeatherLocation } from "./types.js";

export const OPEN_METEO_ENDPOINT = "https://api.open-meteo.com/v1/forecast";

export const MISSING_WEATHER: Weather = {
  temperature: "--",
  condition: "--",
};

interface OpenMeteoResponse {
  current?: {
    temperature_2m?: unknown;
    weather_code?: unknown;
  };
}

export async function fetchWeather(
  location: WeatherLocation,
  cloud: CloudValue | null = null,
): Promise<Weather> {
  const url = new URL(OPEN_METEO_ENDPOINT);
  url.searchParams.set("latitude", String(location.latitude));
  url.searchParams.set("longitude", String(location.longitude));
  url.searchParams.set("current", "temperature_2m,weather_code");
  url.searchParams.set("timezone", location.timezone);

  const response = await cloudFetch(cloud)(url, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`Open-Meteo request failed with ${response.status}`);
  }

  const payload = (await response.json()) as OpenMeteoResponse;
  const temperature = payload.current?.temperature_2m;
  const weatherCode = payload.current?.weather_code;
  if (
    typeof temperature !== "number" ||
    !Number.isFinite(temperature) ||
    typeof weatherCode !== "number" ||
    !Number.isFinite(weatherCode)
  ) {
    throw new Error("Open-Meteo returned invalid current weather");
  }

  return {
    temperature: `${Math.round(temperature)}C`,
    condition: weatherCondition(weatherCode),
  };
}

export function weatherCondition(code: number): string {
  if (code === 0 || code === 1) return "SUNNY";
  if (code === 2 || code === 3) return "CLOUDY";
  if (code === 45 || code === 48) return "FOG";
  if (code >= 51 && code <= 57) return "DRIZZLE";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return "RAIN";
  }
  if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) {
    return "SNOW";
  }
  if (code >= 95 && code <= 99) return "STORM";
  return "CLOUDY";
}
