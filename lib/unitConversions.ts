export type UnitSystem = 'imperial' | 'metric';

// Conversion factors from imperial to metric
export const CONVERSIONS = {
  psiToBar: 0.0689476,
  lbsPerHourToKgPerHour: 0.453592,
  inchesToMm: 25.4,
  
  // Inverse conversions
  barToPsi: 14.5038,
  kgPerHourToLbsPerHour: 2.20462,
  mmToInches: 0.0393701,
};

export function convertPressure(value: number, toMetric: boolean): number {
  return toMetric ? value * CONVERSIONS.psiToBar : value * CONVERSIONS.barToPsi;
}

export function convertCapacity(value: number, toMetric: boolean): number {
  // Simple lbs to kg conversion: 1 lb = 0.453592 kg
  return toMetric ? value * CONVERSIONS.lbsPerHourToKgPerHour : value * CONVERSIONS.kgPerHourToLbsPerHour;
}

// Helper to convert capacity strings that may have various formats
export function convertCapacityString(capacityStr: string, toMetric: boolean): string {
  if (!capacityStr || !toMetric) return capacityStr;
  
  // Match any numbers in the string and convert them
  return capacityStr.replace(/(\d+\.?\d*)\s*(lbs?\/hr|lb\/hr)/gi, (match, num) => {
    const converted = formatNumber(parseFloat(num) * CONVERSIONS.lbsPerHourToKgPerHour, 1);
    return `${converted} kg/hr`;
  });
}

// Nominal pipe size mapping (imperial to metric DN values)
const NOMINAL_PIPE_SIZES: { [key: string]: string } = {
  // Imperial to Metric (DN)
  '0.375"': 'DN10',
  '0.5"': 'DN15',
  '0.75"': 'DN20',
  '1"': 'DN25',
  '1.25"': 'DN32',
  '1.5"': 'DN40',
  '2"': 'DN50',
  '2.5"': 'DN65',
  '3"': 'DN80',
  '4"': 'DN100',
  '5"': 'DN125',
  '6"': 'DN150',
  '8"': 'DN200',
  // Metric to Imperial
  'DN10': '0.375"',
  'DN15': '0.5"',
  'DN20': '0.75"',
  'DN25': '1"',
  'DN32': '1.25"',
  'DN40': '1.5"',
  'DN50': '2"',
  'DN65': '2.5"',
  'DN80': '3"',
  'DN100': '4"',
  'DN125': '5"',
  'DN150': '6"',
  'DN200': '8"',
};

export function convertPipeSize(size: string, toMetric: boolean): string {
  // Normalize the input size (remove spaces, ensure proper format)
  const normalizedSize = size.trim();
  
  if (toMetric) {
    // Converting from inches to DN
    return NOMINAL_PIPE_SIZES[normalizedSize] || normalizedSize;
  } else {
    // Converting from DN to inches
    return NOMINAL_PIPE_SIZES[normalizedSize] || normalizedSize;
  }
}

export function getPressureUnit(isMetric: boolean): string {
  return isMetric ? 'bar' : 'psig';
}

export function getCapacityUnit(isMetric: boolean): string {
  return isMetric ? 'kg/hr' : 'lbs/hr';
}

export function formatNumber(value: number, decimals: number = 2): number {
  return Math.round(value * Math.pow(10, decimals)) / Math.pow(10, decimals);
}
