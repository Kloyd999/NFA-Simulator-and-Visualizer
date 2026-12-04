import React, { useState } from "react";
import { Play, AlertCircle, StepForward } from "lucide-react";
import { nfaApi } from "../../api/client";

export default function BatchSimulator({ nfa, onOpenInStepSimulator }) {
  const [rawText, setRawText] = useState("10\n\n11");
  const [batchResult, setBatchResult] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleRunBatch = async (e) => {
    e.preventDefault();
    const lines = rawText.split(/\r?\n/);
    setIsLoading(true);
    setError(null);
    try {
      const res = await nfaApi.simulateBatch(nfa, lines);
      setBatchResult(res);
    } catch (err) {
      setBatchResult(null);
      setError({
        message: err.message || "Batch simulation failed.",
        details: err.details || [],
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleRunBatch} className="space-y-2">
        <div className="flex items-center justify-between">
          <label
            htmlFor="batch-sim-textarea"
            className="text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            Batch Input Strings (one per line)
          </label>
          <span className="text-[11px] text-slate-400">
            Blank line = ε
          </span>
        </div>

        <textarea
          id="batch-sim-textarea"
          rows={5}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder={"01\n10\n001\n\n11"}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />

        <button
          type="submit"
          disabled={isLoading}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
        >
          <Play className="w-3.5 h-3.5" />
          {isLoading ? "Running..." : "Run All Inputs"}
        </button>
      </form>

      {error && (
        <div
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 space-y-1"
          role="alert"
        >
          <div className="flex items-center gap-1.5 font-semibold">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error.message}</span>
          </div>
          {error.details?.length > 0 && (
            <ul className="list-disc list-inside pl-1 space-y-0.5">
              {error.details.map((d, idx) => (
                <li key={idx}>
                  <span className="font-mono font-semibold">{d.code}</span>:{" "}
                  {d.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {batchResult && (
        <div className="space-y-3">
          {/* Summary counts */}
          <div className="grid grid-cols-4 gap-1.5 text-center text-xs">
            <div className="rounded-lg bg-slate-100 border border-slate-200 py-1.5 px-1">
              <div className="font-bold text-slate-800">
                {batchResult.summary.total}
              </div>
              <div className="text-[10px] text-slate-500">Total</div>
            </div>
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 py-1.5 px-1">
              <div className="font-bold text-emerald-700">
                {batchResult.summary.accepted}
              </div>
              <div className="text-[10px] text-emerald-600">Accepted</div>
            </div>
            <div className="rounded-lg bg-red-50 border border-red-200 py-1.5 px-1">
              <div className="font-bold text-red-700">
                {batchResult.summary.rejected}
              </div>
              <div className="text-[10px] text-red-600">Rejected</div>
            </div>
            <div className="rounded-lg bg-amber-50 border border-amber-200 py-1.5 px-1">
              <div className="font-bold text-amber-800">
                {batchResult.summary.invalid}
              </div>
              <div className="text-[10px] text-amber-700">Invalid</div>
            </div>
          </div>

          {/* Results Table */}
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white max-h-80 overflow-y-auto">
            <table className="min-w-full border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-100 border-b border-slate-200 text-slate-700">
                <tr>
                  <th className="px-2.5 py-2 text-left font-semibold">Input</th>
                  <th className="px-2.5 py-2 text-left font-semibold">Result</th>
                  <th className="px-2.5 py-2 text-right font-semibold">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {batchResult.results.map((row) => {
                  const isEmpty = row.input === "";
                  return (
                    <tr key={row.index} className="hover:bg-slate-50">
                      <td className="px-2.5 py-2 font-mono text-slate-900 break-all max-w-[8rem]">
                        {isEmpty ? (
                          <span className="px-1.5 py-0.5 rounded bg-violet-100 text-violet-800 font-semibold">
                            ε
                          </span>
                        ) : (
                          row.input
                        )}
                      </td>
                      <td className="px-2.5 py-2">
                        {row.status === "accepted" && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                            Accepted
                          </span>
                        )}
                        {row.status === "rejected" && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-100 text-red-800">
                            Rejected
                          </span>
                        )}
                        {row.status === "invalid" && (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
                              Invalid
                            </span>
                            <p className="text-[10px] text-amber-700 font-mono">
                              Bad symbol(s): {row.invalidSymbols.join(", ")}
                            </p>
                          </div>
                        )}
                      </td>
                      <td className="px-2.5 py-2 text-right">
                        {row.status !== "invalid" && (
                          <button
                            type="button"
                            onClick={() => onOpenInStepSimulator(row.input)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 bg-white text-[11px] font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-300 cursor-pointer"
                            title="Open in Step-by-Step Simulator"
                          >
                            <StepForward className="w-3 h-3" />
                            Step
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
