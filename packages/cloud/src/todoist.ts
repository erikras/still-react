import { liveId, liveText, liveTimestamp, liveUrl, mapLiveArray } from "./live.js";
import type { CloudValue, TodoistTask } from "./types.js";

export async function fetchTodoist(
  tasks: readonly TodoistTask[] | null | undefined,
  _cloud: CloudValue | null = null,
): Promise<readonly TodoistTask[]> {
  return mapLiveArray(tasks, toTodoistTask);
}

function toTodoistTask(value: unknown): TodoistTask | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const item = value as Partial<TodoistTask> & { due?: unknown; priority?: unknown };
  const id = liveId(item.id);
  const content = liveText(item.content, "Untitled task");
  const url = liveUrl(item.url);
  if (!id || !content || !url) {
    return null;
  }
  const due =
    item.due === null || item.due === undefined ? null : liveTimestamp(item.due);
  if (item.due !== null && item.due !== undefined && due === null) {
    return null;
  }
  const priority =
    typeof item.priority === "number" && Number.isInteger(item.priority)
      ? item.priority
      : 1;
  return { id, content, due, priority, url };
}
