import React from "react";
import {
  Play,
  SkipBack,
  SkipForward,
  RotateCcw,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Info,
} from "lucide-react";

function formatSet(items) {
  if (!items || items.length === 0) return "∅";
  return `{${items.join(", ")}}`;
}

export default function StepSimulator({
  nfa,
  simulation,
}) {
  const {
    inputString,
    setInputString,
    trace,
    stepIndex,
    currentStep,
    totalSteps,
    isFirstStep,
    isLastStep,
    isLoading,
    error,
    clearedNotice,
    startSimulation,
    nextStep,
    prevStep,
    resetSimulation,
  } = simulation;

  const handleStart = (e) => {
    e.preventDefault();
    startSimulation(nfa, inputString);
  };

  const processedStr =
    trace && currentStep
      ? currentStep.symbolPosition !== null
        ? trace.input.slice(0, currentStep.symbolPosition + 1)
        : ""
      : "";
  const remainingStr =
    trace && currentStep
      ? currentStep.symbolPosition !== null
        ? trace.input.slice(currentStep.symbolPosition + 1)
        : trace.input
      : "";

  const isDeadSet = Boolean(currentStep && currentStep.activeAfter.length === 0);

  return (
    <div className="space-y-4">
      <form onSubmit={handleStart} className="space-y-2">
        <label
          htmlFor="step-sim-input"
          className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
        >
          Test Input String
        </label>
        <div className="flex gap-2">
          <input
            id="step-sim-input"
            type="text"
            value={inputString}
            onChange={(e) => setInputString(e.target.value)}
            placeholder="Enter string (leave blank for ε)"
            className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            {isLoading ? "Running..." : "Start Simulation"}
          </button>
        </div>
      </form>

      {/* Trace Cleared Notice (U08) */}
      {clearedNotice && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{clearedNotice}</span>
        </div>
      )}

      {/* Validation / Input Errors (FR-VAL08) */}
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

      {/* Step Controls (FR-S01, FR-S07, FR-S08) */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={prevStep}
          disabled={!trace || isFirstStep}
          className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          <SkipBack className="w-3.5 h-3.5" />
          Previous
        </button>

        <button
          type="button"
          onClick={nextStep}
          disabled={!trace || isLastStep}
          className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          Next
          <SkipForward className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={resetSimulation}
          disabled={!trace}
          className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>

      {/* Verdict Banner — ONLY shown at the final step (FR-S09, U06) */}
      {trace && isLastStep && (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs ${
            trace.accepted
              ? "bg-emerald-50 border-emerald-300 text-emerald-900"
              : "bg-red-50 border-red-300 text-red-900"
          }`}
        >
          {trace.accepted ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          )}
          <div>
            <p className="font-bold text-sm">
              {trace.accepted ? "Accepted" : "Rejected"}
            </p>
            {trace.accepted ? (
              <p className="mt-0.5">
                Reached accepting state(s):{" "}
                <span className="font-mono font-semibold">
                  {formatSet(trace.acceptingStatesReached)}
                </span>
              </p>
            ) : (
              <p className="mt-0.5">
                {trace.finalStates.length === 0
                  ? "No active states remain."
                  : `Final active states ${formatSet(trace.finalStates)} include no accepting state.`}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Dead state alert during intermediate steps (FR-S10, Section 16 A7) */}
      {trace && !isLastStep && isDeadSet && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
          <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Dead state: No active states remain</p>
            <p className="text-[11px]">
              Remaining symbols will still be stepped through; final verdict is revealed at the last step.
            </p>
          </div>
        </div>
      )}

      {/* Step Details Info Panel (FR-S06) */}
      {trace && currentStep && (
        <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 text-xs">
          <div className="px-3 py-2 flex justify-between items-center bg-slate-50">
            <span className="font-semibold text-slate-700">
              Step {stepIndex} of {totalSteps - 1}
            </span>
            <span className="font-mono text-slate-600">
              {currentStep.index === 0
                ? "Init: ε-closure(q0)"
                : `Read '${currentStep.symbol}'`}
            </span>
          </div>

          <div className="px-3 py-2 grid grid-cols-2 gap-2">
            <div>
              <span className="text-[11px] text-slate-500 block">Full Input</span>
              <span className="font-mono font-semibold text-slate-900 break-all">
                {trace.input === "" ? "ε (empty)" : trace.input}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-500 block">Current Symbol</span>
              <span className="font-mono font-semibold text-indigo-700">
                {currentStep.symbol === null ? "— (initial)" : currentStep.symbol}
              </span>
            </div>
          </div>

          <div className="px-3 py-2 grid grid-cols-2 gap-2">
            <div>
              <span className="text-[11px] text-slate-500 block">Processed</span>
              <span className="font-mono text-slate-700 break-all">
                {processedStr === "" ? "—" : processedStr}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-500 block">Remaining</span>
              <span className="font-mono text-slate-700 break-all">
                {remainingStr === "" ? "—" : remainingStr}
              </span>
            </div>
          </div>

          <div className="px-3 py-2 space-y-1">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Active before:</span>
              <span className="font-mono font-medium text-slate-800">
                {currentStep.index === 0
                  ? "—"
                  : formatSet(currentStep.activeBefore)}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">
                {currentStep.index === 0 ? "Initial state:" : "After symbol move:"}
              </span>
              <span className="font-mono font-medium text-slate-800">
                {formatSet(currentStep.movedTo)}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Active after ε-closure:</span>
              <span
                className={`font-mono font-bold ${
                  isDeadSet ? "text-red-600" : "text-blue-700"
                }`}
              >
                {formatSet(currentStep.activeAfter)}
              </span>
            </div>
          </div>

          <div className="px-3 py-2 space-y-1.5">
            <span className="text-[11px] text-slate-500 block">
              Transitions traversed in this step
            </span>
            {currentStep.symbolTransitions.length === 0 &&
            currentStep.epsilonTransitions.length === 0 ? (
              <span className="text-slate-400 italic">None</span>
            ) : (
              <div className="flex flex-wrap gap-1.5 font-mono">
                {currentStep.symbolTransitions.map((t, i) => (
                  <span
                    key={`sym-${i}`}
                    className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200"
                  >
                    {t.source} —{t.symbol}→ {t.target}
                  </span>
                ))}
                {currentStep.epsilonTransitions.map((t, i) => (
                  <span
                    key={`eps-${i}`}
                    className="px-2 py-0.5 rounded bg-violet-50 text-violet-800 border border-violet-200"
                  >
                    {t.source} —ε→ {t.target}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
