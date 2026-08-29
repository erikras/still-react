export const REQUEST_TIMEOUT_MS = 2_500;

export function cloudFetch(value: { fetch?: typeof globalThis.fetch } | null): typeof globalThis.fetch {
  return value?.fetch ?? globalThis.fetch;
}
