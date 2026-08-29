import { describe, expect, it } from "vitest";
import { fetchWeather, weatherCondition } from "../weather.js";
import type { CloudValue } from "../types.js";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("weatherCondition", () => {
  it("maps Open-Meteo codes", () => {
    expect(weatherCondition(0)).toBe("SUNNY");
    expect(weatherCondition(3)).toBe("CLOUDY");
    expect(weatherCondition(45)).toBe("FOG");
    expect(weatherCondition(51)).toBe("DRIZZLE");
    expect(weatherCondition(61)).toBe("RAIN");
    expect(weatherCondition(71)).toBe("SNOW");
    expect(weatherCondition(95)).toBe("STORM");
    expect(weatherCondition(12)).toBe("CLOUDY");
  });
});

describe("fetchWeather", () => {
  it("reads current temperature and condition", async () => {
    const cloud: CloudValue = {
      fetch: async () =>
        jsonResponse({
          current: { temperature_2m: 18.4, weather_code: 0 },
        }),
    };

    await expect(
      fetchWeather(
        { latitude: 40.4168, longitude: -3.7038, timezone: "Europe/Madrid" },
        cloud,
      ),
    ).resolves.toEqual({ temperature: "18C", condition: "SUNNY" });
  });

  it("rejects invalid payloads", async () => {
    const cloud: CloudValue = {
      fetch: async () => jsonResponse({ current: {} }),
    };

    await expect(
      fetchWeather(
        { latitude: 1, longitude: 2, timezone: "UTC" },
        cloud,
      ),
    ).rejects.toThrow("Open-Meteo returned invalid current weather");
  });
});
