import { describe, expect, it } from "vitest";
import { fetchToggl } from "../toggl.js";

describe("fetchToggl", () => {
  it("returns an empty list when entries are missing", async () => {
    await expect(fetchToggl(undefined)).resolves.toEqual([]);
    await expect(fetchToggl(null)).resolves.toEqual([]);
  });

  it("keeps valid items and drops invalid ones", async () => {
    await expect(
      fetchToggl([
        {
          id: "88",
          description: "Write hooks",
          start: "2026-08-30T08:00:00Z",
          stop: "2026-08-30T10:00:00Z",
          duration: "7200",
        },
        {
          id: "",
          description: "Dropped",
          start: "2026-08-30T08:00:00Z",
          stop: "",
          duration: "0",
        },
      ]),
    ).resolves.toEqual([
      {
          id: "88",
          description: "Write hooks",
          start: "2026-08-30T08:00:00Z",
          stop: "2026-08-30T10:00:00Z",
          duration: "7200",
        },
    ]);
  });
});
