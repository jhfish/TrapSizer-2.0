"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { CONVERSIONS, UnitSystem, getCapacityUnit } from "@/lib/unitConversions";
import { Family, ZoneTrap, buildFamilies, edgesAt, familyCovers } from "@/lib/selectionZones";
import { CurvePoint, interpolateCapacity } from "@/lib/interpolation";
import { TRAP_IMAGES } from "@/lib/trapImages";

export interface ChartTrapData extends ZoneTrap {
  maxPressure: number;
  tiSheet: string;
}

interface SelectionChartProps {
  traps: ChartTrapData[];
  pressure: number; // psi
  load: number; // lb/hr
  marginFactor: number;
  unitSystem: UnitSystem;
}

// Chart domain in imperial units.
const X_DOMAIN: [number, number] = [0.25, 4000];
const Y_DOMAIN: [number, number] = [10, 400000];

const TYPE_STYLE: Record<string, { label: string; colors: string[]; order: number }> = {
  Thermodynamic: { label: "Thermodynamic", colors: ["#bcd7f5", "#6fa8e8", "#2f6fc2"], order: 0 },
  "Float & Thermostatic": { label: "Float & thermostatic", colors: ["#f8b48c", "#ea7a3f"], order: 1 },
  "Inverted Bucket": { label: "Inverted bucket", colors: ["#9fe3dc", "#2fae9f"], order: 2 },
  Bimetallic: { label: "Bimetallic", colors: ["#c3b7f3", "#8a72e3"], order: 3 },
  Thermostatic: { label: "Balanced pressure", colors: ["#f5b8d2", "#de5f98"], order: 4 },
};
const FALLBACK_STYLE = { label: "Other", colors: ["#cbd5e1"], order: 9 };
const styleOf = (type: string) => TYPE_STYLE[type] ?? FALLBACK_STYLE;

const CAUTION =
  "General guidance only: verify every selection against the model's current TI sheet before final selection.";

const MARGIN = { top: 14, right: 14, bottom: 46, left: 54 };

function formatTick(v: number): string {
  if (v >= 1000) return `${Number((v / 1000).toPrecision(3))}k`;
  return String(Number(v.toPrecision(3)));
}

function formatValue(v: number): string {
  if (v >= 100) return Math.round(v).toLocaleString("en-US");
  return String(Number(v.toPrecision(3)));
}

const shortName = (n: string) => n.replace(/\s*\+\s*Connector/i, "").trim();

interface Tick {
  v: number; // display units
  major: boolean;
  label: boolean;
}

function logTicks(d0: number, d1: number, pxPerDecade: number, narrow: boolean): Tick[] {
  const labelled = pxPerDecade > 150 ? [1, 2, 5] : [1];
  const ticks: Tick[] = [];
  for (let n = Math.floor(Math.log10(d0)); n <= Math.ceil(Math.log10(d1)); n++) {
    for (const m of [1, 2, 5]) {
      const v = m * 10 ** n;
      if (v < d0 * 0.999 || v > d1 * 1.001) continue;
      ticks.push({ v, major: m === 1, label: labelled.includes(m) });
    }
  }
  if (narrow) {
    // Phones: drop alternate tick labels.
    let i = 0;
    for (const t of ticks) if (t.label) t.label = i++ % 2 === 0;
  }
  return ticks;
}

export default function SelectionChart({
  traps,
  pressure,
  load,
  marginFactor,
  unitSystem,
}: SelectionChartProps) {
  const uid = useId().replace(/:/g, "");
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<{ x: number; y: number; p: number; c: number } | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => setWidth(Math.floor(entries[0].contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const isMetric = unitSystem === "metric";
  const kx = isMetric ? CONVERSIONS.psiToBar : 1;
  const ky = isMetric ? CONVERSIONS.lbsPerHourToKgPerHour : 1;
  const pUnit = isMetric ? "bar" : "psi";
  const cUnit = getCapacityUnit(isMetric);

  const families = useMemo(() => buildFamilies(traps, X_DOMAIN), [traps]);
  const noData = useMemo(
    () => Array.from(new Set(traps.filter((t) => t.curve.length < 2).map((t) => shortName(t.name)))),
    [traps]
  );

  // Colour per family: shades cycle within its trap type.
  const colorOf = useMemo(() => {
    const m = new Map<string, string>();
    const seen: Record<string, number> = {};
    for (const f of [...families].sort((a, b) => a.pMin - b.pMin || a.name.localeCompare(b.name))) {
      const s = styleOf(f.type);
      const i = (seen[f.type] = (seen[f.type] ?? -1) + 1);
      m.set(f.name, s.colors[i % s.colors.length]);
    }
    return m;
  }, [families]);

  const hasPoint = pressure > 0 && load > 0;
  const required = load * marginFactor;
  const covering = useMemo(
    () => new Set(hasPoint ? families.filter((f) => familyCovers(f, pressure, required)).map((f) => f.name) : []),
    [families, hasPoint, pressure, required]
  );

  // Draw order: dimmed below highlighted, big below small.
  const ordered = useMemo(
    () =>
      [...families].sort(
        (a, b) => Number(covering.has(a.name)) - Number(covering.has(b.name)) || b.area - a.area
      ),
    [families, covering]
  );

  const narrow = width > 0 && width < 520;
  const height = Math.round(Math.max(300, Math.min(700, width * 0.6)));
  const iw = Math.max(10, width - MARGIN.left - MARGIN.right);
  const ih = height - MARGIN.top - MARGIN.bottom;
  const lx0 = Math.log10(X_DOMAIN[0]);
  const lx1 = Math.log10(X_DOMAIN[1]);
  const ly0 = Math.log10(Y_DOMAIN[0]);
  const ly1 = Math.log10(Y_DOMAIN[1]);
  // Scales take imperial values; unit conversion only changes tick labels.
  const fx = (p: number) => MARGIN.left + ((Math.log10(p) - lx0) / (lx1 - lx0)) * iw;
  const fy = (c: number) => MARGIN.top + ih - ((Math.log10(c) - ly0) / (ly1 - ly0)) * ih;
  const invX = (px: number) => 10 ** (lx0 + ((px - MARGIN.left) / iw) * (lx1 - lx0));
  const invY = (py: number) => 10 ** (ly0 + ((MARGIN.top + ih - py) / ih) * (ly1 - ly0));

  const xTicks = logTicks(X_DOMAIN[0] * kx, X_DOMAIN[1] * kx, iw / (lx1 - lx0), narrow);
  const yTicks = logTicks(Y_DOMAIN[0] * ky, Y_DOMAIN[1] * ky, ih / (ly1 - ly0), narrow);

  // A sub-model's capacity curve as a line. Capacities interpolate linearly
  // between table points, which bends on log axes, so each segment is sampled.
  const curvePath = (curve: CurvePoint[]) => {
    const pts: string[] = [];
    curve.forEach(([p, c], i) => {
      if (i > 0) {
        const [p0] = curve[i - 1];
        for (let k = 1; k < 8; k++) {
          const pk = p0 + ((p - p0) * k) / 8;
          const ck = interpolateCapacity(pk, curve);
          if (ck && ck > 0) pts.push(`L${fx(pk).toFixed(1)},${fy(ck).toFixed(1)}`);
        }
      }
      if (c > 0) pts.push(`${pts.length ? "L" : "M"}${fx(p).toFixed(1)},${fy(c).toFixed(1)}`);
    });
    return pts.join("");
  };
  const pathOf = (poly: [number, number][]) =>
    poly.map(([p, c], i) => `${i ? "L" : "M"}${fx(p).toFixed(1)},${fy(c).toFixed(1)}`).join("") + "Z";

  const inDomain = (v: number, d: [number, number]) => v >= d[0] && v <= d[1];
  const dotVisible = hasPoint && inDomain(pressure, X_DOMAIN) && inDomain(required, Y_DOMAIN);
  const dx = hasPoint ? fx(pressure) : 0;
  const dy = hasPoint ? fy(required) : 0;
  const dyLoad = hasPoint ? fy(load) : 0;
  const safetyFactor = Number((1 / marginFactor).toFixed(3));
  const safetyPct = Math.round((1 - 1 / marginFactor) * 100);
  const dotLabel1 = `${formatValue(pressure * kx)} ${pUnit} · ${formatValue(required * ky)} ${cUnit}`;
  const dotLabel2 = `load ${formatValue(load * ky)} incl. ${safetyPct}% safety factor`;
  const labelLeft = dx > MARGIN.left + iw - 190;
  // Design-point label box, kept clear of zone labels.
  const dotBox = useMemo(() => {
    if (!dotVisible) return null;
    const w = 190;
    return { x0: labelLeft ? dx - 12 - w : dx - 8, x1: labelLeft ? dx + 8 : dx + 12 + w, y0: dy - 20, y1: dy + 14 };
  }, [dotVisible, dx, dy, labelLeft]);

  // Label placement: greedy, highlighted and small zones first. Each label
  // goes where its zone is thickest and it clears labels already placed;
  // horizontal if it fits inside the zone, vertical when the zone is narrow.
  // A label that fits nowhere is dropped (the tooltip still names the zone).
  const labels = useMemo(() => {
    type L = { x: number; y: number; vertical: boolean; size: number };
    const out = new Map<string, L>();
    if (width === 0) return out;
    const top = MARGIN.top;
    const bottom = MARGIN.top + ih;
    const placed: { x0: number; x1: number; y0: number; y1: number }[] = dotBox ? [dotBox] : [];
    const free = (b: { x0: number; x1: number; y0: number; y1: number }) =>
      b.x0 >= MARGIN.left && b.x1 <= MARGIN.left + iw && b.y0 >= top && b.y1 <= bottom &&
      placed.every((o) => b.x1 < o.x0 - 2 || b.x0 > o.x1 + 2 || b.y1 < o.y0 - 2 || b.y0 > o.y1 + 2);
    const queue = [...families].sort(
      (a, b) =>
        Number(covering.has(b.name)) - Number(covering.has(a.name)) || a.area - b.area
    );
    for (const f of queue) {
      const x0 = Math.max(MARGIN.left, fx(f.pMin));
      const x1 = Math.min(MARGIN.left + iw, fx(f.pMax));
      if (x1 - x0 < 2) continue;
      const size = narrow ? 9.5 : 10.5;
      const textW = f.name.length * size * 0.58;
      const cols: { x: number; yU: number; yL: number; t: number }[] = [];
      for (let x = x0 + 1; x <= x1 - 1; x += 3) {
        const e = edgesAt(f.members, invX(x));
        if (!e) continue;
        const yU = Math.max(top, fy(e.upper));
        // Bands run down to the chart floor; keep labels near the band's top edge.
        const yL = Math.min(bottom, fy(e.lower), yU + 60);
        if (yL > yU) cols.push({ x, yU, yL, t: yL - yU });
      }
      const byThickness = [...cols].sort((a, b) => b.t - a.t);
      let best: L | null = null;
      // 1) horizontal, fully inside the zone
      for (const c of byThickness) {
        if (c.t < size + 4) break;
        const y = (c.yU + c.yL) / 2;
        const box = { x0: c.x - textW / 2, x1: c.x + textW / 2, y0: y - size / 2 - 1, y1: y + size / 2 + 1 };
        const inside = cols.every((o) => o.x < box.x0 || o.x > box.x1 || (o.yU <= box.y0 && o.yL >= box.y1));
        if (box.x0 >= x0 && box.x1 <= x1 && inside && free(box)) {
          best = { x: c.x, y, vertical: false, size };
          break;
        }
      }
      // 2) vertical inside the zone, shrinking the font a little if needed
      if (!best) {
        for (const s of [size, size - 1.5]) {
          const h = f.name.length * s * 0.58;
          for (const c of byThickness) {
            if (c.t < h + 2) break;
            const y = (c.yU + c.yL) / 2;
            const box = { x0: c.x - s / 2 - 1, x1: c.x + s / 2 + 1, y0: y - h / 2, y1: y + h / 2 };
            if (free(box)) {
              best = { x: c.x, y, vertical: true, size: s };
              break;
            }
          }
          if (best) break;
        }
      }
      if (!best) continue;
      const w = best.vertical ? best.size : textW;
      const h = best.vertical ? f.name.length * best.size * 0.58 : best.size;
      placed.push({ x0: best.x - w / 2, x1: best.x + w / 2, y0: best.y - h / 2, y1: best.y + h / 2 });
      out.set(f.name, best);
    }
    return out;
    // fx/fy/invX depend only on width/height.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [families, covering, width, height, narrow, dotBox]);

  // Tooltip: every zone under the pointer, topmost first.
  const hovered: Family[] = useMemo(() => {
    if (!hover) return [];
    return [...ordered].reverse().filter((f) => {
      const e = edgesAt(f.members, hover.p);
      return e != null && hover.c >= e.lower && hover.c <= e.upper;
    });
  }, [hover, ordered]);

  // Sub-models of the hovered family, one line per distinct curve (the IBV
  // body-material rows share curves).
  const hoverCurves = useMemo(() => {
    const f = hovered[0];
    if (!f) return [];
    const seen = new Set<string>();
    return f.members.filter((m) => {
      const k = JSON.stringify(m.curve);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [hovered]);

  const onPointer = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    if (x < MARGIN.left || x > MARGIN.left + iw || y < MARGIN.top || y > MARGIN.top + ih) {
      setHover(null);
      return;
    }
    setHover({ x, y, p: invX(x), c: invY(y) });
  };


  const swatch = (f: Family) => (
    <span
      className="inline-block w-3 h-3 rounded-sm mr-1.5 align-[-1px] border border-black/20"
      style={{ background: colorOf.get(f.name) }}
    />
  );

  return (
    <section className="bg-white text-gray-900 rounded-md shadow p-3 sm:p-4" aria-label="Steam trap selection chart">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-1">
        <h2 className="text-lg font-bold text-[#002855]">Selection chart</h2>
        <p className="text-xs text-gray-600">
          Condensate load vs differential pressure · {families.length} model famil{families.length === 1 ? "y" : "ies"}
        </p>
      </div>
      <p className="text-sm font-semibold text-red-600 mb-2" role="note">
        {CAUTION}
      </p>

      <div ref={wrapRef} className="relative w-full select-none" style={{ height: width ? undefined : 320 }}>
        {width > 0 && (
          <svg
            width={width}
            height={height}
            role="img"
            aria-label={`Log-log chart of trap capacity ranges. ${covering.size} families meet the design point.`}
            onPointerMove={onPointer}
            onPointerDown={onPointer}
            onPointerLeave={() => setHover(null)}
            style={{ touchAction: "pan-y", fontFamily: "Arial, sans-serif" }}
          >
            <defs>
              <clipPath id={`${uid}-plot`}>
                <rect x={MARGIN.left} y={MARGIN.top} width={iw} height={ih} />
              </clipPath>
            </defs>

            {/* Grid */}
            <rect x={MARGIN.left} y={MARGIN.top} width={iw} height={ih} fill="#fff" />
            {xTicks.map((t) => (
              <line
                key={`gx${t.v}`}
                x1={fx(t.v / kx)}
                x2={fx(t.v / kx)}
                y1={MARGIN.top}
                y2={MARGIN.top + ih}
                stroke={t.major ? "#9ca3af" : "#e5e7eb"}
                strokeWidth={t.major ? 1 : 0.8}
              />
            ))}
            {yTicks.map((t) => (
              <line
                key={`gy${t.v}`}
                x1={MARGIN.left}
                x2={MARGIN.left + iw}
                y1={fy(t.v / ky)}
                y2={fy(t.v / ky)}
                stroke={t.major ? "#9ca3af" : "#e5e7eb"}
                strokeWidth={t.major ? 1 : 0.8}
              />
            ))}

            {/* Zones */}
            <g clipPath={`url(#${uid}-plot)`}>
              {ordered.map((f) => {
                const lit = !hasPoint || covering.has(f.name);
                const isHover = hovered[0]?.name === f.name;
                return (
                  <g key={f.name} opacity={lit ? 1 : 0.22}>
                    {f.polygons.map((poly, k) => (
                      <path
                        key={k}
                        d={pathOf(poly)}
                        fill={colorOf.get(f.name)}
                        fillOpacity={0.45}
                        stroke={colorOf.get(f.name)}
                        strokeWidth={1.2}
                        strokeLinejoin="round"
                      />
                    ))}
                    {(isHover || (hasPoint && covering.has(f.name))) &&
                      f.polygons.map((poly, k) => (
                        <path
                          key={`o${k}`}
                          d={pathOf(poly)}
                          fill="none"
                          stroke={isHover ? "#111827" : "#002855"}
                          strokeWidth={isHover ? 1.6 : 1.1}
                          strokeOpacity={0.8}
                        />
                      ))}
                  </g>
                );
              })}
              {hoverCurves.map((m) => (
                <path
                  key={`c${m.name}`}
                  d={curvePath(m.curve)}
                  fill="none"
                  stroke="#111827"
                  strokeWidth={1}
                  strokeDasharray="3 2"
                  strokeOpacity={0.85}
                  pointerEvents="none"
                />
              ))}
              {ordered.map((f) => {
                const l = labels.get(f.name);
                if (!l) return null;
                const lit = !hasPoint || covering.has(f.name);
                return (
                  <text
                    key={`l${f.name}`}
                    x={l.x}
                    y={l.y}
                    fontSize={l.size}
                    fontWeight={700}
                    textAnchor="middle"
                    dominantBaseline="central"
                    transform={l.vertical ? `rotate(-90 ${l.x} ${l.y})` : undefined}
                    fill="#111827"
                    stroke="#fff"
                    strokeWidth={2.6}
                    strokeLinejoin="round"
                    paintOrder="stroke"
                    opacity={lit ? 1 : 0.35}
                    pointerEvents="none"
                  >
                    {f.name}
                  </text>
                );
              })}
            </g>

            {/* Axes */}
            <rect x={MARGIN.left} y={MARGIN.top} width={iw} height={ih} fill="none" stroke="#6b7280" />
            {xTicks
              .filter((t) => t.label)
              .map((t) => (
                <text key={`tx${t.v}`} x={fx(t.v / kx)} y={MARGIN.top + ih + 15} fontSize={11} textAnchor="middle" fill="#374151">
                  {formatTick(t.v)}
                </text>
              ))}
            {yTicks
              .filter((t) => t.label)
              .map((t) => (
                <text
                  key={`ty${t.v}`}
                  x={MARGIN.left - 6}
                  y={fy(t.v / ky)}
                  fontSize={11}
                  textAnchor="end"
                  dominantBaseline="central"
                  fill="#374151"
                >
                  {formatTick(t.v)}
                </text>
              ))}
            <text x={MARGIN.left + iw / 2} y={height - 8} fontSize={12} textAnchor="middle" fill="#111827">
              Differential pressure across trap ({pUnit})
            </text>
            <text
              x={14}
              y={MARGIN.top + ih / 2}
              fontSize={12}
              textAnchor="middle"
              fill="#111827"
              transform={`rotate(-90 14 ${MARGIN.top + ih / 2})`}
            >
              Condensate load ({cUnit})
            </text>

            {/* Design point */}
            {dotVisible && (
              <g pointerEvents="none">
                {inDomain(load, Y_DOMAIN) && marginFactor !== 1 && (
                  <>
                    <line x1={dx} x2={dx} y1={dyLoad} y2={dy} stroke="#dc2626" strokeWidth={1.2} strokeDasharray="2 2" />
                    <circle cx={dx} cy={dyLoad} r={3.5} fill="#fff" stroke="#dc2626" strokeWidth={1.5} />
                  </>
                )}
                <circle cx={dx} cy={dy} r={6} fill="#dc2626" stroke="#fff" strokeWidth={2} />
                <g
                  fontSize={11}
                  fontWeight={700}
                  fill="#b91c1c"
                  stroke="#fff"
                  strokeWidth={3}
                  paintOrder="stroke"
                  strokeLinejoin="round"
                  textAnchor={labelLeft ? "end" : "start"}
                >
                  <text x={dx + (labelLeft ? -10 : 10)} y={dy - 6}>
                    {dotLabel1}
                  </text>
                  {marginFactor !== 1 && (
                    <text x={dx + (labelLeft ? -10 : 10)} y={dy + 8} fontWeight={400} fontSize={10}>
                      {dotLabel2}
                    </text>
                  )}
                </g>
              </g>
            )}
          </svg>
        )}

        {hover && hovered.length > 0 && (
          <Tooltip
            x={hover.x}
            y={hover.y}
            width={width}
            families={hovered}
            p={hover.p}
            color={(f) => colorOf.get(f.name)!}
            kx={kx}
            ky={ky}
            pUnit={pUnit}
            cUnit={cUnit}
          />
        )}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-gray-700">
        {Object.entries(TYPE_STYLE)
          .filter(([type]) => families.some((f) => f.type === type))
          .map(([type, s]) => (
            <span key={type} className="inline-flex items-center">
              {s.colors.map((c) => (
                <span key={c} className="inline-block w-3 h-3 border border-black/10" style={{ background: c }} />
              ))}
              <span className="ml-1.5">{s.label}</span>
            </span>
          ))}
      </div>

      {/* Families at the design point */}
      <div className="mt-3 text-sm space-y-1.5">
        {!hasPoint ? (
          <p className="text-gray-600">
            No design point set: every trap that matches the other filters is shown. Enter a differential pressure
            and a required capacity to check them against a load.
          </p>
        ) : (
          <>
            {!dotVisible && <p className="text-red-600">The design point is outside the chart range.</p>}
            {(
              [
                ["Meet the process criteria", ordered.filter((f) => covering.has(f.name)).reverse(), ""],
                ["Do not meet", ordered.filter((f) => !covering.has(f.name)).reverse(), "text-gray-500"],
              ] as const
            ).map(([title, list, cls]) => (
              <div key={title} className={cls}>
                <span className="font-semibold">{title}: </span>
                {list.length === 0 ? (
                  <span className="text-gray-600">none</span>
                ) : (
                  list.map((f) => (
                    <span key={f.name} className="inline-flex items-center mr-3 whitespace-nowrap">
                      {swatch(f)}
                      {f.name}
                    </span>
                  ))
                )}
              </div>
            ))}
          </>
        )}
        {hasPoint && marginFactor !== 1 && (
          <p className="text-xs text-gray-700">
            <span className="font-semibold">{safetyPct}% safety factor included:</span> each trap&apos;s rated
            capacity is reduced by {safetyPct}% (× {safetyFactor}) before it is compared with the load, so the red
            dot is plotted at load ÷ {safetyFactor} ({formatValue(load * ky)} → {formatValue(required * ky)}{" "}
            {cUnit}). The hollow dot marks the load as entered. The results table applies the same factor.
          </p>
        )}
        {noData.length > 0 && (
          <p className="text-xs text-gray-500">No capacity data to chart: {noData.join(", ")}.</p>
        )}
      </div>

      {/* TI-sheet drawings for the families on screen */}
      {families.length > 0 && (
        <div className="mt-3 -mx-1 flex gap-2 overflow-x-auto pb-1" aria-label="Trap drawings">
          {[...ordered].reverse().map((f) => {
            const src = TRAP_IMAGES[f.name];
            const lit = !hasPoint || covering.has(f.name);
            const ti = traps.find((t) => t.family === f.name)?.tiSheet || "";
            const card = (
              <>
                <div className="h-16 w-24 flex items-center justify-center bg-white">
                  {src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={src} alt={`${f.name} drawing`} loading="lazy" className="max-h-16 max-w-24 object-contain" />
                  ) : (
                    <span className="text-[10px] text-gray-400">no drawing</span>
                  )}
                </div>
                <div className="mt-1 flex items-center justify-center text-[11px] font-semibold leading-tight text-center">
                  {swatch(f)}
                  {f.name}
                </div>
              </>
            );
            return (
              <div
                key={f.name}
                className={`shrink-0 w-28 rounded border p-1 transition-opacity ${
                  lit ? "border-[#002855]/40" : "border-gray-200 opacity-40"
                }`}
                title={ti ? `${f.name}: open TI sheet` : f.name}
              >
                {ti ? (
                  <a href={ti} target="_blank" rel="noopener noreferrer" className="block hover:opacity-80">
                    {card}
                  </a>
                ) : (
                  card
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function Tooltip({
  x,
  y,
  width,
  families,
  p,
  color,
  kx,
  ky,
  pUnit,
  cUnit,
}: {
  x: number;
  y: number;
  width: number;
  families: Family[];
  p: number;
  color: (f: Family) => string;
  kx: number;
  ky: number;
  pUnit: string;
  cUnit: string;
}) {
  const f = families[0];
  const others = families.slice(1);
  const w = Math.min(280, width - 16);
  const left = x + 14 + w > width ? Math.max(8, x - 14 - w) : x + 14;
  // Each sub-model's capacity at the pointer's pressure, largest first.
  const atP = new Map<string, number>();
  for (const m of f.members) {
    const c = interpolateCapacity(p, m.curve);
    if (c != null) atP.set(shortName(m.name), Math.max(c, atP.get(shortName(m.name)) ?? 0));
  }
  const rated = Array.from(atP.entries()).sort((a, b) => b[1] - a[1]);
  const models = Array.from(new Set(f.members.map((m) => shortName(m.name))));
  return (
    <div
      className="absolute z-10 pointer-events-none rounded-md border border-gray-300 bg-white/95 text-gray-900 shadow-lg p-2.5 text-xs leading-snug"
      style={{ left, top: Math.max(4, y - 10), width: w }}
    >
      <div className="flex items-center gap-1.5 font-bold text-sm">
        <span className="inline-block w-3 h-3 rounded-sm border border-black/20" style={{ background: color(f) }} />
        {f.name}
      </div>
      <div className="text-gray-600 mb-1">
        {styleOf(f.type).label}
      </div>
      <div>
        <span className="font-semibold">Pressure range:</span> {formatValue(f.pMin * kx)}–{formatValue(f.pMax * kx)} {pUnit}
      </div>
      <div>
        <span className="font-semibold">Max capacity:</span> {formatValue(f.cMin * ky)}–{formatValue(f.cMax * ky)} {cUnit}
      </div>
      <div className="mt-1">
        <span className="font-semibold">
          Sub-models rated at {formatValue(p * kx)} {pUnit} ({rated.length} of {models.length}):
        </span>
        <ul className="mt-0.5">
          {rated.slice(0, 8).map(([n, c]) => (
            <li key={n} className="flex justify-between gap-2">
              <span>{n}</span>
              <span className="tabular-nums">{formatValue(c * ky)} {cUnit}</span>
            </li>
          ))}
        </ul>
        {rated.length > 8 && <div className="text-gray-600">… +{rated.length - 8} more</div>}
      </div>
      {others.length > 0 && (
        <div className="mt-1 text-gray-600">Also here: {others.map((o) => o.name).join(", ")}</div>
      )}
    </div>
  );
}
