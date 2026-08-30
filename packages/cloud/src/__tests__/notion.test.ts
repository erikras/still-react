import { describe, expect, it } from "vitest";
import { fetchNotion } from "../notion.js";

describe("fetchNotion", () => {
  it("returns an empty list when pages are missing", async () => {
    await expect(fetchNotion(undefined)).resolves.toEqual([]);
    await expect(fetchNotion(null)).resolves.toEqual([]);
  });

  it("keeps valid items and drops invalid ones", async () => {
    await expect(
      fetchNotion([
        {
          id: "p1",
          title: "Roadmap",
          url: "https://notion.so/roadmap",
          lastEdited: "2026-08-30T10:00:00Z",
        },
        {
          id: "p2",
          title: "No url",
          url: "",
          lastEdited: "2026-08-30T10:00:00Z",
        },
      ]),
    ).resolves.toEqual([
      {
          id: "p1",
          title: "Roadmap",
          url: "https://notion.so/roadmap",
          lastEdited: "2026-08-30T10:00:00Z",
        },
    ]);
  });
});
