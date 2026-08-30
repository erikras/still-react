import { describe, expect, it } from "vitest";
import { fetchGmail } from "../gmail.js";

describe("fetchGmail", () => {
  it("returns an empty inbox when mail is missing", async () => {
    await expect(fetchGmail(undefined)).resolves.toEqual({
      unreadCount: 0,
      latest: [],
    });
    await expect(fetchGmail(null)).resolves.toEqual({
      unreadCount: 0,
      latest: [],
    });
  });

  it("keeps valid messages and drops invalid ones", async () => {
    await expect(
      fetchGmail({
        unreadCount: 4,
        latest: [
          {
            from: "Ada Lovelace",
            subject: "Notes from the lab",
            url: "https://mail.google.com/mail/u/0/#inbox/abc",
          },
          {
            from: "No url",
            subject: "Dropped",
            url: "",
          },
        ],
      }),
    ).resolves.toEqual({
      unreadCount: 4,
      latest: [
        {
          from: "Ada Lovelace",
          subject: "Notes from the lab",
          url: "https://mail.google.com/mail/u/0/#inbox/abc",
        },
      ],
    });
  });
});
