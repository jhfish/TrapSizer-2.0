// Zone geometry for the selection chart. Pure functions (no React, no DOM).
import { CurvePoint, interpolateCapacity } from "./interpolation";

export interface ZoneTrap {
  name: string;
  family: string;
  type: string;
  curve: CurvePoint[];
}

export interface Family {
  name: string;
  type: string;
  members: ZoneTrap[];
  /** Pressure range covered by any member (psi). */
  pMin: number;
  pMax: number;
  /** Range of the family's maximum rated capacity across its pressure range (lb/hr). */
  cMin: number;
  cMax: number;
  /** Polygons in data units; split where no member is rated. */
  polygons: CurvePoint[][];
  /** Rough zone size in log-decades², used for draw order. */
  area: number;
}

/**
 * A trap handles any load from zero up to its rated capacity, so every zone
 * runs from this floor (below the chart's capacity axis) up to the largest
 * member's capacity curve.
 */
export const BAND_FLOOR = 1e-3;

/** Zone edges at pressure p, or null where no member is rated. */
export function edgesAt(members: ZoneTrap[], p: number): { lower: number; upper: number } | null {
  let upper = -Infinity;
  for (const m of members) {
    const c = interpolateCapacity(p, m.curve);
    if (c == null || !(c > 0)) continue;
    if (c > upper) upper = c;
  }
  if (upper === -Infinity) return null;
  return { upper, lower: BAND_FLOOR };
}

/** True when some member is rated at p with capacity >= load: the results table's test. */
export function familyCovers(f: Family, p: number, load: number): boolean {
  const e = edgesAt(f.members, p);
  return e != null && load <= e.upper;
}

const STEP = 1e-6; // relative offset that turns an orifice drop-out into a vertical step

export function buildFamilies(traps: ZoneTrap[], domain: [number, number]): Family[] {
  const groups = new Map<string, ZoneTrap[]>();
  for (const t of traps) {
    if (t.curve.length < 2) continue; // no capacity data → nothing to draw
    const g = groups.get(t.family);
    if (g) g.push(t);
    else groups.set(t.family, [t]);
  }

  const families: Family[] = [];
  groups.forEach((members, name) => {
    const pMin = Math.min(...members.map((m) => m.curve[0][0]));
    const pMax = Math.max(...members.map((m) => m.curve[m.curve.length - 1][0]));

    // Sample at every table point, just outside each member's range ends
    // (so edges step where an orifice drops out) and on a fine log grid
    // (so crossings between member curves are followed).
    const xs = new Set<number>();
    for (const m of members) {
      for (const [p] of m.curve) xs.add(p);
      xs.add(m.curve[0][0] * (1 - STEP));
      xs.add(m.curve[m.curve.length - 1][0] * (1 + STEP));
    }
    const lo = Math.log10(Math.max(pMin, domain[0]));
    const hi = Math.log10(Math.min(pMax, domain[1]));
    for (let v = lo; v <= hi; v += 1 / 60) xs.add(10 ** v);
    const samples = Array.from(xs)
      .filter((p) => p > 0 && p >= pMin * (1 - 2 * STEP) && p <= pMax * (1 + 2 * STEP))
      .sort((a, b) => a - b);

    const polygons: CurvePoint[][] = [];
    let upper: CurvePoint[] = [];
    let lower: CurvePoint[] = [];
    let cMin = Infinity;
    let cMax = -Infinity;
    let area = 0;
    let prev: { p: number; w: number } | null = null;
    const flush = () => {
      if (upper.length >= 2) polygons.push([...upper, ...lower.reverse()]);
      upper = [];
      lower = [];
    };
    for (const p of samples) {
      const e = edgesAt(members, p);
      if (!e) {
        flush();
        prev = null;
        continue;
      }
      upper.push([p, e.upper]);
      lower.push([p, e.lower]);
      cMin = Math.min(cMin, e.upper);
      cMax = Math.max(cMax, e.upper);
      const w = Math.log10(e.upper / e.lower);
      if (prev) area += ((w + prev.w) / 2) * Math.log10(p / prev.p);
      prev = { p, w };
    }
    flush();

    families.push({
      name,
      type: members[0].type,
      members,
      pMin,
      pMax,
      cMin,
      cMax,
      polygons,
      area,
    });
  });
  return families;
}
