export type Thickness = 1 | 2 | 4;

export function isThickness(value: unknown): value is Thickness {
  return value === 1 || value === 2 || value === 4;
}
