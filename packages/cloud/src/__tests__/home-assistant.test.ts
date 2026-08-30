import { describe, expect, it } from "vitest";
import { fetchHomeAssistant } from "../home-assistant.js";

describe("fetchHomeAssistant", () => {
  it("returns an empty list when entities are missing", async () => {
    await expect(fetchHomeAssistant(undefined)).resolves.toEqual([]);
    await expect(fetchHomeAssistant(null)).resolves.toEqual([]);
  });

  it("keeps valid items and drops invalid ones", async () => {
    await expect(
      fetchHomeAssistant([
        {
          entityId: "sensor.office_temp",
          state: "21.4",
          friendlyName: "Office",
        },
        {
          entityId: "",
          state: "off",
          friendlyName: "Dropped",
        },
      ]),
    ).resolves.toEqual([
      {
          entityId: "sensor.office_temp",
          state: "21.4",
          friendlyName: "Office",
        },
    ]);
  });
});
