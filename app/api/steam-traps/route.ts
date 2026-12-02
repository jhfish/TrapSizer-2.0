import { NextResponse } from "next/server";
import { selectTraps } from "@/lib/trapData";

// Returns the matching traps for the results table and, from the same filter
// pass, the capacity curves of every trap that passes the non-load filters
// for the selection chart. One request feeds both, so they always agree.
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const selection = selectTraps({
      pressure: Number(body.pressure) || 0,
      capacity: Number(body.capacity) || 0,
      maxPressure: Number(body.maxPressure) || 0,
      types: body.types ?? [],
      sizes: body.sizes ?? [],
      materials: body.materials ?? [],
      connectionTypes: body.connectionTypes ?? [],
      filters: body.filters ?? [],
    });
    return NextResponse.json(selection);
  } catch (error) {
    console.error("Error processing request:", error);
    return NextResponse.json({ error: "Failed to process steam trap data" }, { status: 500 });
  }
}
