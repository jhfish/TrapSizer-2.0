import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { parse } from "csv-parse/sync";
import * as XLSX from "xlsx";

interface TrapData {
  "Trap Name": string;
  "Connection Size": string;
  "Body Material": string;
  "Connection Type": string;
  "Type": string;
  "TI Sheet": string;
  "Max Differential Operating Pressure (psig)": number;
  [key: string]: any;
}

interface CapacityData {
  [key: string]: number | null;
}

const CONSERVATIVE_PERCENTAGE = 10;

function loadBinaryData(): TrapData[] {
  const filePath = path.join(process.cwd(), "public/SNAP5-binary-v1.8.csv");
  const fileContent = fs.readFileSync(filePath, "utf-8");
  const records = parse(fileContent, {
    columns: true,
    skip_empty_lines: true,
    relax_quotes: true,
    relax_column_count: true,
    trim: true,
  });
  return records;
}

function loadCapacityData(): Map<string, { pressures: number[], capacities: number[] }> {
  const filePath = path.join(process.cwd(), "public/snaptool-v1.8.xlsx");
  
  // Read file as buffer first (helps with macOS extended attributes)
  const fileBuffer = fs.readFileSync(filePath);
  const workbook = XLSX.read(fileBuffer, { type: 'buffer' });
  
  const sheetName = "Capacities";
  const worksheet = workbook.Sheets[sheetName];
  
  if (!worksheet) {
    throw new Error(`Capacities sheet not found. Available sheets: ${workbook.SheetNames.join(", ")}`);
  }
  
  // Read raw data first to get actual structure
  const rawData: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
  
  // Python uses header=2, meaning row index 2 (3rd row) contains the headers (trap names)
  const headers = rawData[2] || [];
  const trapNames = headers.slice(1).filter((name: any) => name && String(name).trim() !== "");
  
  // Build data rows starting from row 3 (index 3)
  const jsonData: any[] = [];
  for (let i = 3; i < rawData.length; i++) {
    const row = rawData[i];
    if (!row || row.length === 0) continue;
    
    const rowObj: any = {
      "Pressure (psig)": row[0]
    };
    
    // Map each column to its trap name
    for (let j = 0; j < trapNames.length; j++) {
      rowObj[trapNames[j]] = row[j + 1];
    }
    
    jsonData.push(rowObj);
  }
  
  const capacityMap = new Map<string, { pressures: number[], capacities: number[] }>();
  
  // Process each trap (each column)
  for (const trapName of trapNames) {
    const pressures: number[] = [];
    const capacities: number[] = [];
    
    // Iterate through all rows
    for (const row of jsonData) {
      const rowData = row as any;
      const pressure = rowData["Pressure (psig)"];
      const capacity = rowData[trapName];
      
      // Only add if both values exist and are numbers
      if (pressure != null && capacity != null && 
          !isNaN(Number(pressure)) && !isNaN(Number(capacity))) {
        pressures.push(Number(pressure));
        capacities.push(Number(capacity));
      }
    }
    
    if (pressures.length > 0) {
      capacityMap.set(trapName, { pressures, capacities });
    }
  }
  
  return capacityMap;
}

function interpolate(x: number, xValues: number[], yValues: number[]): number | null {
  if (xValues.length < 2) return null;
  
  // Check if x is outside the bounds of available data
  // Only interpolate if x is between min and max, do NOT extrapolate
  const minX = Math.min(...xValues);
  const maxX = Math.max(...xValues);
  
  if (x < minX || x > maxX) {
    // Outside bounds - return null (matches Python's bounds_error=False, fill_value=None)
    return null;
  }
  
  // Find the two points to interpolate between
  let i = 0;
  while (i < xValues.length - 1 && xValues[i] < x) {
    i++;
  }
  
  // If x exactly matches a data point, return that value
  if (xValues[i] === x) {
    return yValues[i];
  }
  
  if (i > 0 && xValues[i - 1] === x) {
    return yValues[i - 1];
  }
  
  // Interpolate between points i-1 and i
  const x0 = xValues[i - 1];
  const x1 = xValues[i];
  const y0 = yValues[i - 1];
  const y1 = yValues[i];
  
  return y0 + ((y1 - y0) / (x1 - x0)) * (x - x0);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      pressure,
      capacity,
      maxPressure,
      types,
      sizes,
      materials,
      connectionTypes,
      filters,
    } = body;

    const binaryData = loadBinaryData();
    
    // Load capacity data for interpolation
    let capacityData: Map<string, { pressures: number[], capacities: number[] }> | null = null;
    try {
      capacityData = loadCapacityData();
    } catch (err) {
      console.warn("Could not load capacity data:", err);
    }
    
    const suitableTraps: any[] = [];

    let matchCount = 0;
    let skipCount = 0;
    
    for (const trap of binaryData) {
      const trapName = trap["Trap Name"];
      
      // Check if both pressure and capacity are valid numbers (not null, undefined, 0, NaN, or empty string)
      const hasPressure = pressure != null && pressure !== '' && pressure !== 0 && !isNaN(Number(pressure)) && Number(pressure) > 0;
      const hasCapacity = capacity != null && capacity !== '' && capacity !== 0 && !isNaN(Number(capacity)) && Number(capacity) > 0;
      
      // Calculate interpolated capacity if pressure is provided and capacity data exists
      let interpolatedCapacity: number | null = null;
      if (hasPressure && capacityData) {
        const trapCapacityData = capacityData.get(trapName);
        if (trapCapacityData && trapCapacityData.pressures.length > 0) {
          interpolatedCapacity = interpolate(
            Number(pressure),
            trapCapacityData.pressures,
            trapCapacityData.capacities
          );
        }
      }
      
      // Check if trap meets capacity requirement (with conservative percentage)
      // IMPORTANT: When both pressure AND capacity are provided, we MUST have valid capacity data
      if (hasPressure && hasCapacity) {
        // If no interpolated capacity available, skip this trap entirely
        if (interpolatedCapacity == null) {
          skipCount++;
          continue; // Skip - no capacity data or pressure out of bounds
        }
        
        // Check if adjusted capacity meets requirement
        const adjustedCapacity = interpolatedCapacity * ((100 - CONSERVATIVE_PERCENTAGE) / 100);
        if (adjustedCapacity < capacity) {
          skipCount++;
          continue; // Skip - doesn't meet capacity requirement
        }
      }
      
      matchCount++;
      
      // Check max pressure if specified
      if (maxPressure && trap["Max Differential Operating Pressure (psig)"] < maxPressure) {
        continue;
      }

      // Check binary filters
      const meetsFilters = filters.every((filter: string) => 
        trap[filter] && trap[filter] !== "N"
      );
      if (!meetsFilters) continue;

      // Parse available options
      const availableSizes = trap["Connection Size"]
        ? trap["Connection Size"].toString().split(",").map((s: string) => s.trim())
        : [];
      const availableMaterials = trap["Body Material"]
        ? trap["Body Material"].toString().split(",").map((m: string) => m.trim())
        : [];
      const availableConnectionTypes = trap["Connection Type"]
        ? trap["Connection Type"].toString().split(",").map((t: string) => t.trim())
        : [];
      const availableTypes = trap["Type"]
        ? trap["Type"].toString().split(",").map((t: string) => t.trim())
        : [];

      // Check if user selections match
      const sizeMatch = sizes.length === 0 || sizes.some((s: string) => availableSizes.includes(s));
      const materialMatch = materials.length === 0 || materials.some((m: string) => availableMaterials.includes(m));
      const connectionTypeMatch = connectionTypes.length === 0 || connectionTypes.some((t: string) => availableConnectionTypes.includes(t));
      const typeMatch = types.length === 0 || types.some((t: string) => availableTypes.includes(t));

      if (sizeMatch && materialMatch && connectionTypeMatch && typeMatch) {
        // Format capacity display
        let capacityDisplay: string;
        if (hasPressure && hasCapacity) {
          if (interpolatedCapacity != null) {
            capacityDisplay = interpolatedCapacity.toFixed(2);
          } else {
            capacityDisplay = "No capacity data available";
          }
        } else {
          capacityDisplay = "Must enter both DP & Capacity to filter by capacity";
        }
        
        const result: any = {
          "Steam Trap": trapName,
          "Estimated Capacity (lbs/hr @ DP)": capacityDisplay,
          "Available Sizes": availableSizes.join(", "),
          "Available Materials": availableMaterials.join(", "),
          "Available Connection Types": availableConnectionTypes.join(", "),
          "Type": availableTypes.join(", "),
          "TI Sheet": trap["TI Sheet"] || "",
          "Max Differential Operating Pressure (psig)": trap["Max Differential Operating Pressure (psig)"],
        };

        // Add filter values
        filters.forEach((filter: string) => {
          if (trap[filter]) {
            result[filter] = trap[filter];
          }
        });

        suitableTraps.push(result);
      }
    }

    return NextResponse.json({ results: suitableTraps });
  } catch (error) {
    console.error("Error processing request:", error);
    return NextResponse.json(
      { error: "Failed to process steam trap data" },
      { status: 500 }
    );
  }
}
