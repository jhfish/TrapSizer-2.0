// Trap family grouping and exclusions used by both the results table and the
// selection chart. Edit the lists below to change what is shown.

/**
 * Traps that are never offered (table or chart). A trap is excluded when
 * its Body Material includes one of `bodyMaterials`, or its name matches
 * one of `namePatterns`. Empty: this installation includes every trap.
 * To exclude again, move entries from the commented lists below.
 */
export const EXCLUSIONS = {
  bodyMaterials: [] as string[], // e.g. "Cast Iron" (FTB, FT-15 … FT-200, FTI)
  namePatterns: [
    // /\bIBV-/, // IBV inverted buckets
    // /\bFTC62\b/,
    // /\bFTS62\b/,
    // /\bFTC80\b/,
    // /\bFTC23\b/,
    // /\bFTS23\b/,
    // /\bFTS150\b/,
    // /\bFTS300\b/,
    // /\bFTS14\b/,
    // /\bFT46\b/,
  ] as RegExp[],
};

export function isExcluded(trapName: string, bodyMaterials: string[]): boolean {
  if (bodyMaterials.some((m) => EXCLUSIONS.bodyMaterials.includes(m))) return true;
  return EXCLUSIONS.namePatterns.some((re) => re.test(trapName));
}

/**
 * Explicit family merges, checked in order before the generic rule.
 * Each entry: pattern on the trap name → family label.
 */
const FAMILY_OVERRIDES: [RegExp, string][] = [
  [/^UTD52L(HP)?\b/, "UTD52L / LHP"],
  [/^USM(21|32)\b/, "USM21 / USM32"],
  [/^3"&4" FT450/, "FT450 3″ & 4″"],
  [/^(3\/4|1|1\.5|2)" FT450-/, "FT450 ¾″–2″"],
  [/^SMC32\b/, "SMC32 / SMC32Y"],
  [/^BPC32\b/, "BPC32 / BPC32Y"],
  // Cast iron F&T series: pressure classes and sizes of one series form one family.
  [/^FTB-/, "FTB"],
  [/^FT-\d/, "FT-15 – FT-200"],
  [/^FTI-/, "FTI"],
  [/\bIBV-/, "IBV"],
  [/\bFT46-/, "FT46"],
  [/\bFTS14-/, "FTS14"],
];

/**
 * Family name for a trap: every orifice and size of one model forms one
 * family (e.g. UFT32-4.5 … UFT32-32 → "UFT32").
 */
export function familyOf(trapName: string): string {
  const name = trapName.trim();
  for (const [re, family] of FAMILY_OVERRIDES) if (re.test(name)) return family;
  return name
    .replace(/\s*\+\s*Connector/i, "")
    .replace(/\s*\((Cold|Hot) Capacity\)/i, "")
    .replace(/^[\d./"&\s-]+"\s*/, "") // leading size prefix, e.g. 1.5"
    .replace(/\s+[\d.]+"$/, "") // trailing size, e.g. TD42H 0.75"
    .replace(/[-/][\d.]+(-[\d.]+)*$/, "") // orifice suffix, e.g. -4.5, /6
    .trim();
}

/** Chart trap types (normalised from the CSV "Type" column). */
export type TrapType =
  | "Thermodynamic"
  | "Float & Thermostatic"
  | "Inverted Bucket"
  | "Bimetallic"
  | "Thermostatic";
