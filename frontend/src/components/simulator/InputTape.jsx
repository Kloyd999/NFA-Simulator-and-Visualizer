import React from "react";

export default function InputTape({ trace, stepIndex }) {
  const inputText = trace ? trace.input : "";
  const currentStep = trace?.steps?.[stepIndex] ?? null;
  const totalSteps = trace ? trace.steps.length - 1 : 0;
  const currentPos = currentStep?.symbolPosition ?? null;

  return (
    <div className="flex items-center gap-3 min-w-0">
      <span className="text-xs font-semibold text-slate-600 shrink-0">
        Input tape:
      </span>

      {!trace ? (
        <span className="text-xs text-slate-400 italic">
          No simulation active — open the Step tab and click Start Simulation
        </span>
      ) : inputText.length === 0 ? (
        <div
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border-2 border-indigo-500 bg-indigo-50 text-indigo-800 text-xs font-mono font-semibold"
          data-testid="empty-input-tape"
        >
          <span>ε (empty input)</span>
        </div>
      ) : (
        <div
          className="flex items-center gap-1 overflow-x-auto py-1 px-1"
          data-testid="input-tape-cells"
        >
          {Array.from(inputText).map((ch, idx) => {
            let status = "remaining";
            if (currentPos !== null) {
              if (idx < currentPos) status = "processed";
              else if (idx === currentPos) status = "current";
            }

            const cls =
              status === "processed"
                ? "bg-slate-200 border-slate-300 text-slate-500"
                : status === "current"
                ? "bg-blue-50 border-2 border-blue-600 text-blue-900 scale-110 shadow-xs font-bold"
                : "bg-white border-slate-300 text-slate-800";

            return (
              <div
                key={idx}
                data-status={status}
                className={`relative flex flex-col items-center justify-center min-w-[1.75rem] h-7 px-1.5 rounded border font-mono text-xs transition-transform shrink-0 ${cls}`}
              >
                <span>{ch}</span>
                {status === "current" && (
                  <span
                    className="absolute -bottom-2.5 text-[9px] leading-none text-blue-600"
                    aria-hidden="true"
                  >
                    ▲
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {trace && (
        <span className="text-xs font-medium text-slate-600 shrink-0 ml-auto">
          Step {stepIndex} of {totalSteps}
        </span>
      )}
    </div>
  );
}
