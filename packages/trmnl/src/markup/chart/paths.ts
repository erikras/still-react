export interface Point {
  x: number;
  y: number;
}

export function linePath(points: readonly Point[], curve: boolean): string {
  return curve ? splinePath(points) : polylinePath(points);
}

function polylinePath(points: readonly Point[]): string {
  return points.map((p, i) => `${i === 0 ? "M" : "L"}${n(p.x)} ${n(p.y)}`).join(" ");
}

/**
 * Highcharts' spline: control points 1/2.5 of the way to each neighbor, kept
 * on one line through the point, and held level where the curve turns so it
 * never overshoots a value.
 */
function splinePath(points: readonly Point[]): string {
  const smoothing = 1.5;
  const denom = smoothing + 1;
  const right: (Point | undefined)[] = [];
  return points
    .map((point, i) => {
      const last = points[i - 1];
      const next = points[i + 1];
      let left: Point | undefined;
      if (last && next) {
        const leftX = (smoothing * point.x + last.x) / denom;
        const rightX = (smoothing * point.x + next.x) / denom;
        let leftY = (smoothing * point.y + last.y) / denom;
        let rightY = (smoothing * point.y + next.y) / denom;
        if (rightX !== leftX) {
          const correction = ((rightY - leftY) * (rightX - point.x)) / (rightX - leftX) + point.y - rightY;
          leftY += correction;
          rightY += correction;
        }
        if (leftY > last.y && leftY > point.y) {
          leftY = Math.max(last.y, point.y);
          rightY = 2 * point.y - leftY;
        } else if (leftY < last.y && leftY < point.y) {
          leftY = Math.min(last.y, point.y);
          rightY = 2 * point.y - leftY;
        }
        if (rightY > next.y && rightY > point.y) {
          rightY = Math.max(next.y, point.y);
          leftY = 2 * point.y - rightY;
        } else if (rightY < next.y && rightY < point.y) {
          rightY = Math.min(next.y, point.y);
          leftY = 2 * point.y - rightY;
        }
        left = { x: leftX, y: leftY };
        right[i] = { x: rightX, y: rightY };
      }
      if (!last) {
        return `M${n(point.x)} ${n(point.y)}`;
      }
      const c1 = right[i - 1] ?? last;
      const c2 = left ?? point;
      return `C${n(c1.x)} ${n(c1.y)} ${n(c2.x)} ${n(c2.y)} ${n(point.x)} ${n(point.y)}`;
    })
    .join(" ");
}

/** The region between a top edge and a bottom edge, both drawn left to right. */
export function bandPath(top: readonly Point[], bottom: readonly Point[], curve: boolean): string {
  if (top.length === 0) return "";
  const back = linePath([...bottom].reverse(), curve).replace(/^M/u, "L");
  return `${linePath(top, curve)} ${back} Z`;
}

export function arcPath(cx: number, cy: number, r: number, start: number, end: number): string {
  const large = end - start > Math.PI ? 1 : 0;
  return `M${n(cx + r * Math.cos(start))} ${n(cy + r * Math.sin(start))} A${n(r)} ${n(r)} 0 ${large} 1 ${n(cx + r * Math.cos(end))} ${n(cy + r * Math.sin(end))}`;
}

/** A pie slice, or a donut slice when inner > 0. Angles in radians, clockwise from 3 o'clock. */
export function slicePath(cx: number, cy: number, r: number, inner: number, start: number, end: number): string {
  if (end - start >= Math.PI * 2 - 1e-9) {
    end = start + Math.PI * 2 - 1e-4;
  }
  const large = end - start > Math.PI ? 1 : 0;
  const p = (radius: number, angle: number) => `${n(cx + radius * Math.cos(angle))} ${n(cy + radius * Math.sin(angle))}`;
  const outer = `M${p(r, start)} A${n(r)} ${n(r)} 0 ${large} 1 ${p(r, end)}`;
  return inner > 0
    ? `${outer} L${p(inner, end)} A${n(inner)} ${n(inner)} 0 ${large} 0 ${p(inner, start)} Z`
    : `${outer} L${n(cx)} ${n(cy)} Z`;
}

/** A number for a path or a style, with at most three decimals. */
export function n(value: number): number {
  return Math.round(value * 1000) / 1000;
}
