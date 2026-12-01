export interface ServerEvent {
  event: string;
  data: unknown;
}

export interface EventStream {
  /** Resolves with the next unread event of that name, skipping others. */
  next(event: string, timeoutMs?: number): Promise<ServerEvent>;
  close(): Promise<void>;
}

/** A small server-sent events reader for tests; Node has no EventSource. */
export async function openEvents(url: string): Promise<EventStream> {
  const controller = new AbortController();
  const response = await fetch(url, { signal: controller.signal });
  const reader = (response.body as ReadableStream<Uint8Array>).getReader();
  const decoder = new TextDecoder();
  const queue: ServerEvent[] = [];
  const waiters = new Set<() => void>();
  let buffer = "";

  const pump = (async () => {
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) {
          return;
        }
        buffer += decoder.decode(value, { stream: true });
        let boundary = buffer.indexOf("\n\n");
        while (boundary >= 0) {
          const block = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          const event = /^event: (.*)$/mu.exec(block)?.[1];
          const data = /^data: (.*)$/mu.exec(block)?.[1];
          if (event !== undefined && data !== undefined) {
            queue.push({ event, data: JSON.parse(data) as unknown });
            for (const wake of waiters) {
              wake();
            }
          }
          boundary = buffer.indexOf("\n\n");
        }
      }
    } catch {
      // Aborted by close().
    }
  })();

  return {
    async next(event, timeoutMs = 10_000) {
      const deadline = Date.now() + timeoutMs;
      for (;;) {
        const index = queue.findIndex((candidate) => candidate.event === event);
        if (index >= 0) {
          return queue.splice(index, 1)[0] as ServerEvent;
        }
        const remaining = deadline - Date.now();
        if (remaining <= 0) {
          throw new Error(`No ${event} event within ${timeoutMs} ms.`);
        }
        await new Promise<void>((resolve) => {
          const wake = (): void => {
            waiters.delete(wake);
            clearTimeout(timer);
            resolve();
          };
          const timer = setTimeout(wake, remaining);
          waiters.add(wake);
        });
      }
    },
    async close() {
      controller.abort();
      await pump;
    },
  };
}
