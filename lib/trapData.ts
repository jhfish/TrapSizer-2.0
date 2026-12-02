// Server-only: loads trap metadata (CSV) and capacity curves (xlsx), cached
// for the life of the server process, and applies the user's filters.
import fs from "fs";
import path from "path";
import { parse } from "csv-parse/sync";
import * as XLSX from "xlsx";
import { CurvePoint, clipCurve, interpolateCapacity } from "./interpolation";
import { familyOf, isExcluded } from "./trapFamilies";

export interface TrapRecord {
  "Trap Name": string;
  "Connection Size": string;
  "Body Material": string;
  "Connection Type": string;
  Type: string;
  "TI Sheet": string;
  "Max Differential Operating Pressure (psig)": number | string;
  [key: string]: any;
}

/** Capacities are reduced by this percentage before comparing with the load. */
export const CONSERVATIVE_PERCENTAGE = 5;

const splitList = (v: unknown): string[] =>
  v ? String(v).split(",").map((s) => s.trim()).filter(Boolean) : [];

let binaryCache: TrapRecord[] | null = null;
let capacityCache: Map<string, CurvePoint[]> | null = null;

export function loadBinaryData(): TrapRecord[] {
  if (binaryCache) return binaryCache;
  const filePath = path.join(process.cwd(), "public/SNAP5-binary-v1.8.csv");
  binaryCache = parse(fs.readFileSync(filePath, "utf-8"), {
    columns: true,
    skip_empty_lines: true,
    relax_quotes: true,
    relax_column_count: true,
    trim: true,
  }) as TrapRecord[];
  return binaryCache;
}

/** Sheet "Capacities": row 3 = trap names, column A = ΔP (psi), values lb/hr. */
export function loadCapacityData(): Map<string, CurvePoint[]> {
  if (capacityCache) return capacityCache;
  const filePath = path.join(process.cwd(), "public/snaptool-v1.8.xlsx");
  const workbook = XLSX.read(fs.readFileSync(filePath), { type: "buffer" });
  const worksheet = workbook.Sheets["Capacities"];
  if (!worksheet) {
    throw new Error(`Capacities sheet not found. Available sheets: ${workbook.SheetNames.join(", ")}`);
  }
  const raw: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
  const headers = raw[2] || [];
  const map = new Map<string, CurvePoint[]>();
  for (let col = 1; col < headers.length; col++) {
    // Headers can carry trailing spaces ("TD62LM "); the CSV names are trimmed.
    const name = headers[col] == null ? "" : String(headers[col]).trim();
    if (!name) continue;
    const curve: CurvePoint[] = [];
    for (let r = 3; r < raw.length; r++) {
      const row = raw[r];
      if (!row) continue;
      const p = row[0];
      const c = row[col];
      if (p != null && c != null && p !== "" && c !== "" && !isNaN(Number(p)) && !isNaN(Number(c))) {
        curve.push([Number(p), Number(c)]);
      }
    }
    curve.sort((a, b) => a[0] - b[0]);
    if (curve.length > 0) map.set(name, curve);
  }
  capacityCache = map;
  return map;
}

export interface Criteria {
  pressure: number;
  capacity: number;
  maxPressure: number;
  types: string[];
  sizes: string[];
  materials: string[];
  connectionTypes: string[];
  filters: string[];
}

/** Every filter except the load check: exclusions, max ΔP, type, size, … */
export function passesStaticFilters(trap: TrapRecord, c: Criteria): boolean {
  const materials = splitList(trap["Body Material"]);
  if (isExcluded(trap["Trap Name"], materials)) return false;
  if (c.maxPressure && Number(trap["Max Differential Operating Pressure (psig)"]) < c.maxPressure) return false;
  if (!c.filters.every((f) => trap[f] && trap[f] !== "N")) return false;
  const match = (selected: string[], available: string[]) =>
    selected.length === 0 || selected.some((s) => available.includes(s));
  return (
    match(c.sizes, splitList(trap["Connection Size"])) &&
    match(c.materials, materials) &&
    match(c.connectionTypes, splitList(trap["Connection Type"])) &&
    match(c.types, splitList(trap["Type"]))
  );
}

export interface ChartTrap {
  name: string;
  family: string;
  type: string;
  maxPressure: number;
  tiSheet: string;
  curve: CurvePoint[];
}

export interface Selection {
  results: Record<string, any>[];
  chartTraps: ChartTrap[];
  /** Required capacity = load × marginFactor (equivalent to the % derate). */
  marginFactor: number;
}

export function selectTraps(c: Criteria): Selection {
  const binaryData = loadBinaryData();
  let capacityData: Map<string, CurvePoint[]> | null = null;
  try {
    capacityData = loadCapacityData();
  } catch (err) {
    console.warn("Could not load capacity data:", err);
  }

  const hasPressure = Number(c.pressure) > 0;
  const hasCapacity = Number(c.capacity) > 0;
  const derate = (100 - CONSERVATIVE_PERCENTAGE) / 100;
  const results: Record<string, any>[] = [];
  const chartTraps: ChartTrap[] = [];

  for (const trap of binaryData) {
    if (!passesStaticFilters(trap, c)) continue;
    const trapName = trap["Trap Name"];
    const curve = clipCurve(
      capacityData?.get(trapName) ?? [],
      Number(trap["Max Differential Operating Pressure (psig)"])
    );

    chartTraps.push({
      name: trapName,
      family: familyOf(trapName),
      type: String(trap["Type"] || "").trim(),
      maxPressure: Number(trap["Max Differential Operating Pressure (psig)"]),
      tiSheet: trap["TI Sheet"] || "",
      curve,
    });

    const interpolated = hasPressure ? interpolateCapacity(Number(c.pressure), curve) : null;

    // With both ΔP and load given, a trap must be rated at that ΔP and have
    // enough capacity after the conservative derate.
    if (hasPressure && hasCapacity) {
      if (interpolated == null) continue;
      if (interpolated * derate < c.capacity) continue;
    }

    const result: Record<string, any> = {
      "Steam Trap": trapName,
      "Estimated Capacity (lbs/hr @ DP)":
        hasPressure && hasCapacity
          ? interpolated!.toFixed(2)
          : "Must enter both DP & Capacity to filter by capacity",
      "Available Sizes": splitList(trap["Connection Size"]).join(", "),
      "Available Materials": splitList(trap["Body Material"]).join(", "),
      "Available Connection Types": splitList(trap["Connection Type"]).join(", "),
      Type: splitList(trap["Type"]).join(", "),
      "TI Sheet": trap["TI Sheet"] || "",
      "Max Differential Operating Pressure (psig)": trap["Max Differential Operating Pressure (psig)"],
    };
    c.filters.forEach((f) => {
      if (trap[f]) result[f] = trap[f];
    });
    results.push(result);
  }

  return { results, chartTraps, marginFactor: 1 / derate };
}
