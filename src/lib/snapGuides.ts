import type { Geometry } from "./pagination";
import type { FloatBox } from "./floatImage";

/** Порог прилипания в экранных пикселях. */
export const SNAP_SCREEN_PX = 8;

export type Axis = "x" | "y";

/** Направляющая: линия на листе в координатах листа. */
export interface GuideLine {
  axis: Axis;
  /** Координата линии внутри листа (для x — по горизонтали, для y — по вертикали). */
  pos: number;
  kind: "center" | "margin" | "edge";
}

export interface SnapResult {
  box: FloatBox;
  guides: GuideLine[];
}

/** Ось, к которой может прилипнуть объект: одна или несколько целей. */
interface Target {
  axis: Axis;
  pos: number;
  kind: GuideLine["kind"];
}

/** Цели привязки на конкретном листе. Координаты внутри листа. */
export function buildTargets(
  geo: Geometry,
  others: FloatBox[],
  page: number,
  excludeIndex: number | null
): Target[] {
  const t: Target[] = [];

  // Центр листа
  t.push({ axis: "x", pos: geo.pageW / 2, kind: "center" });
  t.push({ axis: "y", pos: geo.pageH / 2, kind: "center" });

  // Границы текстовой области (поля страницы)
  t.push({ axis: "x", pos: geo.ml, kind: "margin" });
  t.push({ axis: "x", pos: geo.pageW - geo.mr, kind: "margin" });
  t.push({ axis: "y", pos: geo.mt, kind: "margin" });
  t.push({ axis: "y", pos: geo.pageH - geo.mb, kind: "margin" });

  // Края и центры других свободных картинок на этом же листе
  others.forEach((o, i) => {
    if (i === excludeIndex || o.page !== page) return;
    t.push({ axis: "x", pos: o.x, kind: "edge" });
    t.push({ axis: "x", pos: o.x + o.w, kind: "edge" });
    t.push({ axis: "x", pos: o.x + o.w / 2, kind: "center" });
    t.push({ axis: "y", pos: o.y, kind: "edge" });
    t.push({ axis: "y", pos: o.y + o.h, kind: "edge" });
    t.push({ axis: "y", pos: o.y + o.h / 2, kind: "center" });
  });

  return t;
}

/**
 * Точки объекта, которые участвуют в привязке: левый край, центр и правый край
 * по горизонтали; верх, центр и низ по вертикали.
 */
function anchorsOf(box: FloatBox, axis: Axis): number[] {
  if (axis === "x") return [box.x, box.x + box.w / 2, box.x + box.w];
  return [box.y, box.y + box.h / 2, box.y + box.h];
}

/**
 * Ищет ближайшую цель для одной оси.
 * Возвращает смещение, на которое нужно сдвинуть объект, и саму цель.
 */
function nearestOnAxis(
  box: FloatBox,
  axis: Axis,
  targets: Target[],
  threshold: number
): { delta: number; target: Target } | null {
  const anchors = anchorsOf(box, axis);
  let best: { delta: number; target: Target } | null = null;

  for (const target of targets) {
    if (target.axis !== axis) continue;
    for (const a of anchors) {
      const d = target.pos - a;
      if (Math.abs(d) > threshold) continue;
      if (!best || Math.abs(d) < Math.abs(best.delta)) {
        best = { delta: d, target };
      }
    }
  }
  return best;
}

/**
 * Применяет привязку к кандидату перетаскивания.
 * scale — текущий масштаб листа: порог задан в экранных пикселях.
 * snapEnabled — false, когда зажат Alt.
 */
export function snapBox(
  candidate: FloatBox,
  geo: Geometry,
  targets: Target[],
  scale: number,
  snapEnabled: boolean
): SnapResult {
  if (!snapEnabled) return { box: candidate, guides: [] };

  const threshold = SNAP_SCREEN_PX / Math.max(scale, 0.01);
  const xHit = nearestOnAxis(candidate, "x", targets, threshold);
  const yHit = nearestOnAxis(candidate, "y", targets, threshold);

  const box: FloatBox = { ...candidate };
  const guides: GuideLine[] = [];

  if (xHit) {
    box.x = candidate.x + xHit.delta;
    guides.push({ axis: "x", pos: xHit.target.pos, kind: xHit.target.kind });
  }
  if (yHit) {
    box.y = candidate.y + yHit.delta;
    guides.push({ axis: "y", pos: yHit.target.pos, kind: yHit.target.kind });
  }

  return { box, guides: dedupe(guides) };
}

function dedupe(guides: GuideLine[]): GuideLine[] {
  const seen = new Set<string>();
  return guides.filter((g) => {
    const key = `${g.axis}:${Math.round(g.pos)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}