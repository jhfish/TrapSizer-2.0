// Capacity interpolation shared by the results table (server) and the
// selection chart (client), so both always agree on a trap's capacity.

export type CurvePoint = [pressure: number, capacity: number];

/**
 * Linear interpolation of capacity at differential pressure `p` from a
 * capacity curve (points sorted by pressure). Never extrapolates: returns
 * null outside the curve's pressure range, which is the range the trap is
 * rated for.
 */
export function interpolateCapacity(p: number, curve: CurvePoint[]): number | null {
  if (curve.length < 2 || !(p >= curve[0][0]) || p > curve[curve.length - 1][0]) return null;
  for (let i = 0; i < curve.length; i++) {
    const [x1, y1] = curve[i];
    if (p === x1) return y1;
    if (p < x1) {
      const [x0, y0] = curve[i - 1];
      return y0 + ((y1 - y0) * (p - x0)) / (x1 - x0);
    }
  }
  return null;
}
