import { describe, expect, it } from "vitest";
import { fetchSlack } from "../slack.js";

describe("fetchSlack", () => {
  it("returns an empty list when messages are missing", async () => {
    await expect(fetchSlack(undefined)).resolves.toEqual([]);
    await expect(fetchSlack(null)).resolves.toEqual([]);
  });

  it("keeps valid items and drops invalid ones", async () => {
    await expect(
      fetchSlack([
        {
          ts: "1725030000.000100",
          user: "U123",
          text: "Ship it",
        },
        {
          ts: "",
          user: "U999",
          text: "Dropped",
        },
      ]),
    ).resolves.toEqual([
      {
          ts: "1725030000.000100",
          user: "U123",
          text: "Ship it",
        },
    ]);
  });
});
