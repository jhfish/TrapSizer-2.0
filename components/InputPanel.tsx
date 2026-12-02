"use client";

import { UnitSystem, getPressureUnit, getCapacityUnit, formatNumber, convertPressure, convertCapacity, convertPipeSize } from "@/lib/unitConversions";

interface InputPanelProps {
  pressure: number;
  setPressure: (value: number) => void;
  capacity: number;
  setCapacity: (value: number) => void;
  maxPressure: number;
  setMaxPressure: (value: number) => void;
  selectedTypes: string[];
  setSelectedTypes: (value: string[]) => void;
  selectedSizes: string[];
  setSelectedSizes: (value: string[]) => void;
  selectedMaterials: string[];
  setSelectedMaterials: (value: string[]) => void;
  selectedConnectionTypes: string[];
  setSelectedConnectionTypes: (value: string[]) => void;
  selectedFilters: string[];
  setSelectedFilters: (value: string[]) => void;
  unitSystem: UnitSystem;
  onUnitToggle: () => void;
  useConditions: boolean;
  setUseConditions: (value: boolean) => void;
}

const TYPE_OPTIONS = ["Float & Thermostatic", "Thermodynamic", "Thermostatic", "Inverted Bucket", "Bimetallic"];
const SIZE_OPTIONS = ['0.375"', '0.5"', '0.75"', '1"', '1.5"', '2"', '2.5"', '3"', '4"'];
const MATERIAL_OPTIONS = ["Carbon Steel", "Stainless Steel", "Alloy Steel", "Cast Iron"];
const CONNECTION_TYPE_OPTIONS = ["THD", "SW", "ANSI 150", "ANSI 300", "ANSI 600", "ANSI 900", "ANSI 1500"];
const FILTER_OPTIONS = ["Universal Trap", "Integral Strainer", "Blowdown", "Manufacturing Location", "Orientation"];

export default function InputPanel({
  pressure,
  setPressure,
  capacity,
  setCapacity,
  maxPressure,
  setMaxPressure,
  selectedTypes,
  setSelectedTypes,
  selectedSizes,
  setSelectedSizes,
  selectedMaterials,
  setSelectedMaterials,
  selectedConnectionTypes,
  setSelectedConnectionTypes,
  selectedFilters,
  setSelectedFilters,
  unitSystem,
  onUnitToggle,
  useConditions,
  setUseConditions,
}: InputPanelProps) {
  const isMetric = unitSystem === 'metric';
  const pressureUnit = getPressureUnit(isMetric);
  const capacityUnit = getCapacityUnit(isMetric);

  // Display values in selected unit system
  const displayPressure = isMetric ? formatNumber(convertPressure(pressure, true), 2) : pressure;
  const displayCapacity = isMetric ? formatNumber(convertCapacity(capacity, true), 2) : capacity;
  const displayMaxPressure = isMetric ? formatNumber(convertPressure(maxPressure, true), 2) : maxPressure;
  
  const handleMultiSelect = (
    value: string,
    selected: string[],
    setSelected: (value: string[]) => void
  ) => {
    if (selected.includes(value)) {
      setSelected(selected.filter((item) => item !== value));
    } else {
      setSelected([...selected, value]);
    }
  };

  return (
    <div className="w-full md:w-64 md:shrink-0 bg-gray-800 p-6 overflow-y-auto md:max-h-screen">
      <div className="mb-6">
        <h2 className="text-2xl font-bold mb-3">USER INPUTS</h2>
        <div className="flex flex-col items-center gap-2">
          <span className="text-sm text-gray-300">Unit System</span>
          <div className="relative inline-flex items-center">
            <span className={`text-sm font-medium mr-3 ${unitSystem === 'imperial' ? 'text-white' : 'text-gray-400'}`}>
              Imperial
            </span>
            <button
              onClick={onUnitToggle}
              className="relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-spirax-blue focus:ring-offset-2 focus:ring-offset-gray-800"
              style={{ backgroundColor: unitSystem === 'metric' ? '#0066cc' : '#4b5563' }}
              title="Toggle between Imperial and Metric units"
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  unitSystem === 'metric' ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
            <span className={`text-sm font-medium ml-3 ${unitSystem === 'metric' ? 'text-white' : 'text-gray-400'}`}>
              Metric
            </span>
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <label className="flex items-start gap-2 cursor-pointer rounded border border-gray-600 bg-gray-700/50 p-2">
          <input
            type="checkbox"
            checked={useConditions}
            onChange={(e) => setUseConditions(e.target.checked)}
            className="mt-0.5"
          />
          <span className="text-sm">
            <span className="font-semibold">Use process design conditions</span>
            <span className="block text-xs text-gray-400">
              Untick to list traps by type, size, material and the other filters only.
            </span>
          </span>
        </label>

        <fieldset disabled={!useConditions} className={`space-y-6 ${useConditions ? '' : 'opacity-40'}`}>
        <div>
          <label className="block text-sm font-medium mb-2">
            Normal Operating Differential Pressure ({pressureUnit})
          </label>
          <input
            type="number"
            value={displayPressure || ''}
            onChange={(e) => {
              const inputValue = Number(e.target.value) || 0;
              // Convert back to imperial for storage
              const imperialValue = isMetric ? convertPressure(inputValue, false) : inputValue;
              setPressure(imperialValue);
            }}
            className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white"
            min="0"
            step={isMetric ? "0.1" : "1"}
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">
            Required Capacity ({capacityUnit})
          </label>
          <input
            type="number"
            value={displayCapacity || ''}
            onChange={(e) => {
              const inputValue = Number(e.target.value);
              // Convert back to imperial for storage
              const imperialValue = isMetric ? convertCapacity(inputValue, false) : inputValue;
              setCapacity(imperialValue);
            }}
            className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white"
            step={isMetric ? "0.1" : "1"}
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">
            Max Differential Operating Pressure ({pressureUnit})
          </label>
          <input
            type="number"
            value={displayMaxPressure}
            onChange={(e) => {
              const inputValue = Number(e.target.value);
              // Convert back to imperial for storage
              const imperialValue = isMetric ? convertPressure(inputValue, false) : inputValue;
              setMaxPressure(imperialValue);
            }}
            className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white"
            step={isMetric ? "0.1" : "1"}
          />
        </div>
        </fieldset>

        <div>
          <label className="block text-sm font-medium mb-2">Trap Type</label>
          <div className="space-y-2">
            {TYPE_OPTIONS.map((type) => (
              <label key={type} className="flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedTypes.includes(type)}
                  onChange={() => handleMultiSelect(type, selectedTypes, setSelectedTypes)}
                  className="mr-2"
                />
                <span className="text-sm">{type}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Connection Size</label>
          <div className="space-y-2">
            {SIZE_OPTIONS.map((size) => {
              const displaySize = isMetric ? convertPipeSize(size, true) : size;
              return (
                <label key={size} className="flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedSizes.includes(size)}
                    onChange={() => handleMultiSelect(size, selectedSizes, setSelectedSizes)}
                    className="mr-2"
                  />
                  <span className="text-sm">{displaySize}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Body Material</label>
          <div className="space-y-2">
            {MATERIAL_OPTIONS.map((material) => (
              <label key={material} className="flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedMaterials.includes(material)}
                  onChange={() => handleMultiSelect(material, selectedMaterials, setSelectedMaterials)}
                  className="mr-2"
                />
                <span className="text-sm">{material}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Connection Types</label>
          <div className="space-y-2">
            {CONNECTION_TYPE_OPTIONS.map((connType) => (
              <label key={connType} className="flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedConnectionTypes.includes(connType)}
                  onChange={() => handleMultiSelect(connType, selectedConnectionTypes, setSelectedConnectionTypes)}
                  className="mr-2"
                />
                <span className="text-sm">{connType}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Additional Filters/Info</label>
          <div className="space-y-2">
            {FILTER_OPTIONS.map((filter) => (
              <label key={filter} className="flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedFilters.includes(filter)}
                  onChange={() => handleMultiSelect(filter, selectedFilters, setSelectedFilters)}
                  className="mr-2"
                />
                <span className="text-sm">{filter}</span>
              </label>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
