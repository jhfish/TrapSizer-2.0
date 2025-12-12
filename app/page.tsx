"use client";

import { useState, useEffect } from "react";
import Header from "@/components/Header";
import InputPanel from "@/components/InputPanel";
import ResultsTable from "@/components/ResultsTable";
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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unitSystem, setUnitSystem] = useState<UnitSystem>('imperial');

  // Auto-fetch when inputs change
  useEffect(() => {
    fetchResults();
  }, [
    pressure,
    capacity,
    maxPressure,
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
    setUnitSystem('imperial');
  };

  const fetchResults = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch("/api/steam-traps", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          pressure,
          capacity,
          maxPressure,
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
      setResults(data.results || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header onReset={handleReset} />
      <main className="flex-1 flex">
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
        />
        <ResultsTable 
          results={results} 
          loading={loading} 
          error={error}
          unitSystem={unitSystem}
        />
      </main>
    </div>
  );
}
