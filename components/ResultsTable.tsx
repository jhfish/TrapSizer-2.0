"use client";

import { UnitSystem, getPressureUnit, getCapacityUnit, formatNumber, convertPressure, convertCapacity, convertPipeSize, convertCapacityString } from "@/lib/unitConversions";

interface ResultsTableProps {
  results: any[];
  loading: boolean;
  error: string | null;
  unitSystem: UnitSystem;
}

export default function ResultsTable({ results, loading, error, unitSystem }: ResultsTableProps) {
  const isMetric = unitSystem === 'metric';
  const pressureUnit = getPressureUnit(isMetric);
  const capacityUnit = getCapacityUnit(isMetric);

  // Helper function to convert capacity display string using simple lbs to kg ratio
  const convertCapacityDisplay = (capacityStr: string): string => {
    if (!capacityStr || !isMetric) return capacityStr;
    
    // Try to extract numbers and convert them
    // Handle format: "number lbs/hr @ number psig" or just "number"
    const match = capacityStr.match(/([\d.]+)(?:\s*lbs\/hr)?(?:\s*@\s*([\d.]+)(?:\s*psig)?)?/i);
    
    if (match) {
      const capacity = parseFloat(match[1]);
      const pressure = match[2] ? parseFloat(match[2]) : null;
      
      const convertedCapacity = formatNumber(convertCapacity(capacity, true), 1);
      
      if (pressure !== null) {
        const convertedPressure = formatNumber(convertPressure(pressure, true), 2);
        return `${convertedCapacity} kg/hr @ ${convertedPressure} bar`;
      } else {
        // If no pressure part, just return the converted capacity
        return `${convertedCapacity}`;
      }
    }
    
    // Fallback
    return capacityStr;
  };

  // Helper function to convert pressure value
  const convertPressureDisplay = (pressureValue: any): string => {
    if (!pressureValue || !isMetric) return pressureValue;
    
    const numericValue = parseFloat(pressureValue);
    if (!isNaN(numericValue)) {
      return formatNumber(convertPressure(numericValue, true), 2).toString();
    }
    return pressureValue;
  };

  // Helper function to convert size display
  const convertSizeDisplay = (sizeStr: string): string => {
    if (!sizeStr || !isMetric) return sizeStr;
    
    // Handle multiple sizes separated by comma
    const sizes = sizeStr.split(',').map(s => s.trim());
    const convertedSizes = sizes.map(size => {
      if (size.includes('"')) {
        return convertPipeSize(size, true);
      }
      return size;
    });
    return convertedSizes.join(', ');
  };
  // Without a design point there is no capacity to show, so drop the column.
  const showCapacity = results.some((r) => !isNaN(parseFloat(r['Estimated Capacity (lbs/hr @ DP)'])));

  if (loading) {
    return (
      <div className="flex-1 p-2 sm:p-8 overflow-auto">
        <p className="text-center text-lg">Loading results...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 p-2 sm:p-8 overflow-auto">
        <p className="text-center text-lg text-red-400">Error: {error}</p>
      </div>
    );
  }

  if (results.length === 0) {
    return (
      <div className="flex-1 p-2 sm:p-8 overflow-auto">
        <p className="text-red-400 italic text-center text-lg">
          No traps match the current selections.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 p-2 sm:p-8 overflow-auto">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse bg-white text-black">
          <thead>
            <tr className="bg-gray-200">
              <th className="border border-gray-400 px-4 py-2 text-left">Steam Trap</th>
              {showCapacity && (
                <th className="border border-gray-400 px-4 py-2 text-left">
                  Estimated Capacity ({isMetric ? 'kg/hr @ DP' : 'lbs/hr @ DP'})
                </th>
              )}
              <th className="border border-gray-400 px-4 py-2 text-left">Available Sizes</th>
              <th className="border border-gray-400 px-4 py-2 text-left">Available Materials</th>
              <th className="border border-gray-400 px-4 py-2 text-left">Available Connection Types</th>
              <th className="border border-gray-400 px-4 py-2 text-left">Type</th>
              <th className="border border-gray-400 px-4 py-2 text-left">TI Sheet</th>
              <th className="border border-gray-400 px-4 py-2 text-left">
                Max Differential Operating Pressure ({pressureUnit})
              </th>
              {results[0] && Object.keys(results[0]).filter(key => 
                !['Steam Trap', 'Estimated Capacity (lbs/hr @ DP)', 'Available Sizes', 'Available Materials', 
                  'Available Connection Types', 'Type', 'TI Sheet', 'Max Differential Operating Pressure (psig)'].includes(key)
              ).map(key => (
                <th key={key} className="border border-gray-400 px-4 py-2 text-left">{key}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {results.map((trap, index) => (
              <tr key={index} className="hover:bg-gray-100">
                <td className="border border-gray-400 px-4 py-2">{trap['Steam Trap']}</td>
                {showCapacity && (
                  <td className="border border-gray-400 px-4 py-2">
                    {convertCapacityDisplay(trap['Estimated Capacity (lbs/hr @ DP)'])}
                  </td>
                )}
                <td className="border border-gray-400 px-4 py-2">
                  {convertSizeDisplay(trap['Available Sizes'])}
                </td>
                <td className="border border-gray-400 px-4 py-2">{trap['Available Materials']}</td>
                <td className="border border-gray-400 px-4 py-2">{trap['Available Connection Types']}</td>
                <td className="border border-gray-400 px-4 py-2">{trap['Type']}</td>
                <td className="border border-gray-400 px-4 py-2">
                  {trap['TI Sheet'] && (
                    <a
                      href={trap['TI Sheet']}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline"
                    >
                      View TI Sheet
                    </a>
                  )}
                </td>
                <td className="border border-gray-400 px-4 py-2">
                  {convertPressureDisplay(trap['Max Differential Operating Pressure (psig)'])}
                </td>
                {Object.keys(trap).filter(key => 
                  !['Steam Trap', 'Estimated Capacity (lbs/hr @ DP)', 'Available Sizes', 'Available Materials', 
                    'Available Connection Types', 'Type', 'TI Sheet', 'Max Differential Operating Pressure (psig)'].includes(key)
                ).map(key => (
                  <td key={key} className="border border-gray-400 px-4 py-2">{trap[key]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
