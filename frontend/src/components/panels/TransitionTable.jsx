import React, { useEffect, useState } from "react";
import { nfaApi } from "../../api/client";

export default function TransitionTable({
  nfa,
  selectedState,
  onSelectState,
}) {
  const [tableData, setTableData] = useState({ columns: ["ε"], rows: [] });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsLoading(true);
      setError("");
      try {
        const res = await nfaApi.table(nfa);
        if (!cancelled) {
          setTableData(res);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to generate transition table.");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [nfa]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
          Transition Function δ(q, a)
        </h3>
        {isLoading && (
          <span className="text-[11px] text-slate-400">Updating...</span>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      {tableData.rows.length === 0 ? (
        <p className="text-xs text-slate-500 italic">
          Add states to generate the transition table.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="min-w-full border-collapse text-xs font-mono">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 text-slate-700">
                <th className="px-3 py-2 text-left font-semibold border-r border-slate-200">
                  State
                </th>
                {tableData.columns.map((col) => (
                  <th
                    key={col}
                    className={`px-3 py-2 text-center font-semibold border-r last:border-r-0 border-slate-200 ${
                      col === "ε" ? "text-violet-700 bg-violet-50/50" : ""
                    }`}
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tableData.rows.map((row) => {
                const isSelected = selectedState === row.state;
                return (
                  <tr
                    key={row.state}
                    onClick={() => onSelectState?.(row.state)}
                    className={`border-b last:border-b-0 border-slate-200 cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-indigo-50"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <td className="px-3 py-2 font-semibold text-slate-900 border-r border-slate-200 whitespace-nowrap">
                      {row.label}
                    </td>
                    {tableData.columns.map((col) => {
                      const targets = row.cells[col] || [];
                      return (
                        <td
                          key={col}
                          className="px-3 py-2 text-center border-r last:border-r-0 border-slate-200 whitespace-nowrap"
                        >
                          {targets.length === 0 ? (
                            <span className="text-slate-400">∅</span>
                          ) : (
                            <span className="text-slate-800">
                              {`{${targets.join(",")}}`}
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-[11px] text-slate-500">
        Legend: <code className="font-mono">→</code> initial state,{" "}
        <code className="font-mono">*</code> accepting state,{" "}
        <code className="font-mono">∅</code> empty set.
      </p>
    </div>
  );
}
