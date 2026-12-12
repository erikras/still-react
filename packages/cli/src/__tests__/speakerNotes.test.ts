import { describe, expect, it } from "vitest";
import { notesHtml, parseSpeakerNotes } from "../speakerNotes.js";

describe("parseSpeakerNotes", () => {
  it("files each numbered section under its screen and skips the rest", () => {
    const notes = parseSpeakerNotes(`# Talk

## Before the talk

- Charge the device.

## 1. Title

Hi, I'm Erik.

## 2) This device

[Hold it up.]

### A smaller heading stays in the notes

## 10

Last one.
`);

    expect(notes).toEqual({
      1: { title: "Title", html: "<p>Hi, I'm Erik.</p>" },
      2: {
        title: "This device",
        html: '<p class="cue">[Hold it up.]</p>\n<p>### A smaller heading stays in the notes</p>',
      },
      10: { title: "", html: "<p>Last one.</p>" },
    });
  });
});

describe("notesHtml", () => {
  it("joins wrapped lines, sets stage directions apart, and escapes everything else", () => {
    expect(
      notesHtml(`It's seven and a half inches
of e-ink.

[Set the device down.]

- One \`code\` item
- A **bold** one with *emphasis*

<script>alert(1)</script> & "quotes"`),
    ).toBe(
      [
        "<p>It's seven and a half inches of e-ink.</p>",
        '<p class="cue">[Set the device down.]</p>',
        "<ul><li>One <code>code</code> item</li><li>A <strong>bold</strong> one with <em>emphasis</em></li></ul>",
        "<p>&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;quotes&quot;</p>",
      ].join("\n"),
    );
  });
});
