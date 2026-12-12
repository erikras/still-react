/** One screen's speaker notes, ready to show. */
export interface ScreenNotes {
  /** The heading after its number: "Title" for "## 1. Title". */
  title: string;
  html: string;
}

/** What the speaker view shows: notes by one-based screen number. */
export interface SpeakerNotes {
  /** The notes file, relative to the project, for messages. */
  file: string;
  screens: Record<number, ScreenNotes>;
}

const SCREEN_HEADING = /^##\s+(\d+)[.)]?(?:\s+(.*))?$/u;
const OTHER_HEADING = /^#{1,2}\s/u;

/**
 * Splits a Markdown file into each screen's notes. "## 3. The device" starts
 * screen 3's notes; any other heading at that level or above ends them, so a
 * "## Before the talk" section stays out of the speaker view.
 */
export function parseSpeakerNotes(source: string): Record<number, ScreenNotes> {
  const screens: Record<number, ScreenNotes> = {};
  let current: { number: number; title: string; lines: string[] } | undefined;
  const finish = (): void => {
    if (current !== undefined) {
      screens[current.number] = { title: current.title, html: notesHtml(current.lines.join("\n")) };
    }
    current = undefined;
  };
  for (const line of source.split(/\r?\n/u)) {
    const heading = SCREEN_HEADING.exec(line);
    if (heading !== null) {
      finish();
      current = { number: Number(heading[1]), title: (heading[2] ?? "").trim(), lines: [] };
    } else if (OTHER_HEADING.test(line)) {
      finish();
    } else {
      current?.lines.push(line);
    }
  }
  finish();
  return screens;
}

/**
 * The little Markdown notes need: paragraphs, "-" lists, `code`, **bold**,
 * and *emphasis*. A paragraph in [brackets] is a stage direction, set apart
 * as a cue. Everything else is escaped text.
 */
export function notesHtml(markdown: string): string {
  return markdown
    .split(/\n\s*\n/u)
    .map((block) => block.trim())
    .filter((block) => block.length > 0)
    .map((block) => {
      const lines = block.split("\n").map((line) => line.trim());
      if (lines.every((line) => /^[-*]\s/u.test(line))) {
        return `<ul>${lines.map((line) => `<li>${inline(line.slice(2))}</li>`).join("")}</ul>`;
      }
      const text = lines.join(" ");
      return /^\[.*\]$/u.test(text) ? `<p class="cue">${inline(text)}</p>` : `<p>${inline(text)}</p>`;
    })
    .join("\n");
}

function inline(text: string): string {
  return escapeHtml(text)
    .replace(/`([^`]+)`/gu, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/gu, "<strong>$1</strong>")
    .replace(/(^|[^*\w])\*([^*\s][^*]*)\*(?![*\w])/gu, "$1<em>$2</em>");
}

function escapeHtml(value: string): string {
  return value.replace(/&/gu, "&amp;").replace(/</gu, "&lt;").replace(/>/gu, "&gt;").replace(/"/gu, "&quot;");
}
