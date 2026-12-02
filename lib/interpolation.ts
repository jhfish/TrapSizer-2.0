// Capacity interpolation shared by the results table (server) and the
// selection chart (client), so both always agree on a trap's capacity.

export type CurvePoint = [pressure: number, capacity: number];

/**
 * Interpolate capacity at differential pressure `p` from a capacity curve
 * (points sorted by pressure). Interpolates log-log between table points,
 * which is exact for the power-law (orifice) shape of trap capacity curves.
 * Falls back to linear for a segment touching a zero value. Never
 * extrapolates: returns null outside the curve's pressure range, which is
 * the range the trap is rated for.
 */
export function interpolateCapacity(p: number, curve: CurvePoint[]): number | null {
  if (curve.length === 0 || !(p >= curve[0][0]) || p > curve[curve.length - 1][0]) return null;
  for (let i = 0; i < curve.length; i++) {
    const [x1, y1] = curve[i];
    if (p === x1) return y1;
    if (p < x1) {
      const [x0, y0] = curve[i - 1];
      if (x0 > 0 && y0 > 0 && y1 > 0) {
        const t = Math.log(p / x0) / Math.log(x1 / x0);
        return Math.exp(Math.log(y0) + t * Math.log(y1 / y0));
      }
      return y0 + ((y1 - y0) * (p - x0)) / (x1 - x0);
    }
  }
  return null;
}
