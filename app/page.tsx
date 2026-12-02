"use client";

import { useState, useEffect, useRef } from "react";
import Header from "@/components/Header";
import InputPanel from "@/components/InputPanel";
import ResultsTable from "@/components/ResultsTable";
import SelectionChart, { ChartTrapData } from "@/components/SelectionChart";
import { UnitSystem } from "@/lib/unitConversions";

export default function Home() {
  const [pressure, setPressure] = useState<number>(30);
  const [capacity, setCapacity] = useState<number>(30);
  const [maxPressure, setMaxPressure] = useState<number>(25);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [selectedMaterials, setSelectedMaterials] = useState<string[]>([]);
  const [selectedConnectionTypes, setSelectedConnectionTypes] = useState<string[]>([]);
  const [selectedFilters, setSelectedFilters] = useState<string[]>([]);
  const [results, setResults] = useState<any[]>([]);
  const [chartTraps, setChartTraps] = useState<ChartTrapData[]>([]);
  const [marginFactor, setMarginFactor] = useState<number>(1);
  // Only the latest request may update state, so the chart and table never
  // show results from different inputs.
  const requestSeq = useRef(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unitSystem, setUnitSystem] = useState<UnitSystem>('imperial');
  const [view, setView] = useState<'chart' | 'table'>('chart');
  // When off, pressure, load and max ΔP are ignored (their values are kept
  // for when it's turned back on) and traps are listed by the other filters.
  const [useConditions, setUseConditions] = useState(true);
  const effPressure = useConditions ? pressure : 0;
  const effCapacity = useConditions ? capacity : 0;
  const effMaxPressure = useConditions ? maxPressure : 0;

  // Auto-fetch when inputs change
  useEffect(() => {
    fetchResults();
  }, [
    effPressure,
    effCapacity,
    effMaxPressure,
    selectedTypes,
    selectedSizes,
    selectedMaterials,
    selectedConnectionTypes,
    selectedFilters,
  ]);

  const handleUnitToggle = () => {
    setUnitSystem(prev => prev === 'imperial' ? 'metric' : 'imperial');
  };

  const handleReset = () => {
    setPressure(30);
    setCapacity(30);
    setMaxPressure(25);
    setSelectedTypes([]);
    setSelectedSizes([]);
    setSelectedMaterials([]);
    setSelectedConnectionTypes([]);
    setSelectedFilters([]);
    setUseConditions(true);
    setUnitSystem('imperial');
  };

  const fetchResults = async () => {
    const seq = ++requestSeq.current;
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch("/api/steam-traps", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          pressure: effPressure,
          capacity: effCapacity,
          maxPressure: effMaxPressure,
          types: selectedTypes,
          sizes: selectedSizes,
          materials: selectedMaterials,
          connectionTypes: selectedConnectionTypes,
          filters: selectedFilters,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to fetch results");
      }

      const data = await response.json();
      if (seq !== requestSeq.current) return;
      setResults(data.results || []);
      setChartTraps(data.chartTraps || []);
      setMarginFactor(data.marginFactor || 1);
    } catch (err) {
      if (seq !== requestSeq.current) return;
      setError(err instanceof Error ? err.message : "An error occurred");
      setResults([]);
      setChartTraps([]);
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header onReset={handleReset} />
      <main className="flex-1 flex flex-col md:flex-row min-w-0">
        <InputPanel
          pressure={pressure}
          setPressure={setPressure}
          capacity={capacity}
          setCapacity={setCapacity}
          maxPressure={maxPressure}
          setMaxPressure={setMaxPressure}
          selectedTypes={selectedTypes}
          setSelectedTypes={setSelectedTypes}
          selectedSizes={selectedSizes}
          setSelectedSizes={setSelectedSizes}
          selectedMaterials={selectedMaterials}
          setSelectedMaterials={setSelectedMaterials}
          selectedConnectionTypes={selectedConnectionTypes}
          setSelectedConnectionTypes={setSelectedConnectionTypes}
          selectedFilters={selectedFilters}
          setSelectedFilters={setSelectedFilters}
          unitSystem={unitSystem}
          onUnitToggle={handleUnitToggle}
          useConditions={useConditions}
          setUseConditions={setUseConditions}
        />
        <div className="flex-1 flex flex-col min-w-0">
          <div className="px-2 pt-3 sm:px-8 sm:pt-8 flex items-center gap-3">
            <div
              role="tablist"
              aria-label="Results view"
              className="inline-flex rounded-md bg-gray-800 p-1 shadow"
            >
              {([
                ['chart', 'Chart'],
                ['table', `Table (${results.length})`],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={view === key}
                  onClick={() => setView(key)}
                  className={`px-4 py-1.5 rounded text-sm font-semibold transition-colors ${
                    view === key ? 'bg-white text-[#002855]' : 'text-gray-300 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {view === 'chart' ? (
          <div className="px-2 pt-3 pb-3 sm:px-8 sm:pt-4 sm:pb-8">
            <SelectionChart
              traps={chartTraps}
              pressure={effPressure}
              load={effCapacity}
              marginFactor={marginFactor}
              unitSystem={unitSystem}
            />
          </div>
          ) : (
          <ResultsTable
            results={results}
            loading={loading}
            error={error}
            unitSystem={unitSystem}
          />
          )}
        </div>
      </main>
    </div>
  );
}
