import React, { useState } from "react";
import {
  Plus,
  Trash2,
  Edit2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ShieldCheck,
} from "lucide-react";

export default function BuildPanel({
  nfa,
  selectedState,
  onSelectState,
  onAddState,
  onRenameState,
  onRequestDeleteState,
  onSetInitialState,
  onToggleAcceptingState,
  onAddAlphabetSymbol,
  onRequestRemoveAlphabetSymbol,
  onOpenNewTransition,
  onEditEdge,
  onDeleteTransition,
  validationReport,
  isValidating,
  onValidateNfa,
  onHighlightErrorState,
}) {
  const [symbolInput, setSymbolInput] = useState("");
  const [alphabetMsg, setAlphabetMsg] = useState("");
  const [editingStateName, setEditingStateName] = useState(null);
  const [draftStateName, setDraftStateName] = useState("");
  const [stateMsg, setStateMsg] = useState("");

  const handleAddSymbol = (e) => {
    e.preventDefault();
    setAlphabetMsg("");
    const res = onAddAlphabetSymbol(symbolInput);
    if (!res.ok) {
      setAlphabetMsg(res.error);
      return;
    }
    setSymbolInput("");
  };

  const handleAddState = () => {
    setStateMsg("");
    const res = onAddState();
    if (!res.ok) {
      setStateMsg(res.error);
    }
  };

  const startRename = (stName) => {
    setEditingStateName(stName);
    setDraftStateName(stName);
    setStateMsg("");
  };

  const commitRename = (oldName) => {
    const res = onRenameState(oldName, draftStateName);
    if (!res.ok) {
      setStateMsg(res.error);
      return;
    }
    setEditingStateName(null);
    setStateMsg("");
  };

  return (
    <div className="space-y-5">
      {/* Validate NFA Section (UC-03) */}
      <section className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            NFA Validation
          </span>
          <button
            type="button"
            onClick={onValidateNfa}
            disabled={isValidating}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-800 text-white hover:bg-slate-900 disabled:opacity-50 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            {isValidating ? "Checking..." : "Validate NFA"}
          </button>
        </div>

        {validationReport && (
          <div className="space-y-1.5 text-xs">
            {validationReport.valid && validationReport.warnings.length === 0 && (
              <div className="flex items-center gap-1.5 text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-2.5 py-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>NFA is valid and ready for simulation.</span>
              </div>
            )}

            {validationReport.errors.map((err, i) => (
              <button
                key={`err-${i}`}
                type="button"
                onClick={() => {
                  if (err.ref?.state) {
                    onSelectState(err.ref.state);
                    onHighlightErrorState?.(err.ref.state);
                  }
                }}
                className="w-full text-left flex items-start gap-1.5 text-red-700 bg-red-50 border border-red-200 rounded px-2.5 py-1.5 hover:bg-red-100/70"
              >
                <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">{err.code}: </span>
                  <span>{err.message}</span>
                </div>
              </button>
            ))}

            {validationReport.warnings.map((warn, i) => (
              <button
                key={`warn-${i}`}
                type="button"
                onClick={() => {
                  if (warn.ref?.state) {
                    onSelectState(warn.ref.state);
                    onHighlightErrorState?.(warn.ref.state);
                  }
                }}
                className="w-full text-left flex items-start gap-1.5 text-amber-800 bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5 hover:bg-amber-100/70"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">{warn.code}: </span>
                  <span>{warn.message}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Alphabet Editor (FR-B06, FR-B15) */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            Input Alphabet (Σ)
          </h3>
          <span className="text-[11px] text-slate-400">
            {nfa.alphabet.length}/20
          </span>
        </div>

        <form onSubmit={handleAddSymbol} className="flex gap-2">
          <input
            type="text"
            maxLength={1}
            value={symbolInput}
            onChange={(e) => {
              setSymbolInput(e.target.value);
              setAlphabetMsg("");
            }}
            placeholder="Symbol (e.g. 0, 1, a)"
            aria-label="New alphabet symbol"
            className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={!symbolInput}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
        </form>

        {alphabetMsg && (
          <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded px-2 py-1">
            {alphabetMsg}
          </p>
        )}

        <div className="flex flex-wrap gap-1.5">
          {nfa.alphabet.length === 0 ? (
            <span className="text-xs text-slate-400 italic">
              No symbols defined yet (ε is always available on transitions).
            </span>
          ) : (
            nfa.alphabet.map((sym) => (
              <span
                key={sym}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-300 text-xs font-mono font-semibold text-slate-800"
              >
                {sym}
                <button
                  type="button"
                  onClick={() => onRequestRemoveAlphabetSymbol(sym)}
                  className="text-slate-400 hover:text-red-600 cursor-pointer"
                  aria-label={`Remove symbol ${sym}`}
                  title={`Remove symbol ${sym}`}
                >
                  ×
                </button>
              </span>
            ))
          )}
        </div>
      </section>

      {/* States List (FR-B01 to FR-B05) */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            States ({nfa.states.length}/50)
          </h3>
          <button
            type="button"
            onClick={handleAddState}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add State
          </button>
        </div>

        {stateMsg && (
          <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded px-2 py-1">
            {stateMsg}
          </p>
        )}

        <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
          {nfa.states.length === 0 ? (
            <p className="text-xs text-slate-400 italic">No states added yet.</p>
          ) : (
            nfa.states.map((st) => {
              const isSel = selectedState === st.name;
              const isRenaming = editingStateName === st.name;
              return (
                <div
                  key={st.name}
                  onClick={() => onSelectState(st.name)}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors ${
                    isSel
                      ? "bg-indigo-50/70 border-indigo-300"
                      : "bg-white border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {isRenaming ? (
                      <input
                        value={draftStateName}
                        maxLength={20}
                        autoFocus
                        onChange={(e) => setDraftStateName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") commitRename(st.name);
                          if (e.key === "Escape") {
                            setEditingStateName(null);
                            setStateMsg("");
                          }
                        }}
                        onBlur={() => commitRename(st.name)}
                        onClick={(e) => e.stopPropagation()}
                        className="w-20 rounded border border-indigo-400 px-1.5 py-0.5 font-mono text-xs bg-white"
                      />
                    ) : (
                      <span className="font-mono font-semibold text-slate-900 truncate">
                        {st.name}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <label
                      className="inline-flex items-center gap-1 cursor-pointer text-slate-600"
                      onClick={(e) => e.stopPropagation()}
                      title="Mark as initial state"
                    >
                      <input
                        type="radio"
                        name="initial-state"
                        checked={st.isInitial}
                        onChange={() => onSetInitialState(st.name)}
                        className="accent-indigo-600"
                      />
                      <span>Init</span>
                    </label>

                    <label
                      className="inline-flex items-center gap-1 cursor-pointer text-slate-600"
                      onClick={(e) => e.stopPropagation()}
                      title="Mark as accepting state"
                    >
                      <input
                        type="checkbox"
                        checked={st.isAccepting}
                        onChange={() => onToggleAcceptingState(st.name)}
                        className="accent-emerald-600"
                      />
                      <span>Accept</span>
                    </label>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        startRename(st.name);
                      }}
                      className="p-1 rounded text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                      aria-label={`Rename ${st.name}`}
                      title={`Rename ${st.name}`}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRequestDeleteState(st.name);
                      }}
                      className="p-1 rounded text-slate-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      aria-label={`Delete ${st.name}`}
                      title={`Delete ${st.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Transitions List (FR-B07 to FR-B11) */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            Transitions ({nfa.transitions.length})
          </h3>
          <button
            type="button"
            onClick={onOpenNewTransition}
            disabled={nfa.states.length === 0}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Transition
          </button>
        </div>

        <div className="space-y-1 max-h-52 overflow-y-auto pr-1">
          {nfa.transitions.length === 0 ? (
            <p className="text-xs text-slate-400 italic">
              Drag from a state handle to another state or click Add Transition.
            </p>
          ) : (
            nfa.transitions.map((tr, idx) => (
              <div
                key={`${tr.source}-${tr.target}-${tr.isEpsilon ? "eps" : tr.symbol}-${idx}`}
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono"
              >
                <span className="text-slate-800">
                  {tr.source}{" "}
                  <span className="text-slate-400">—</span>
                  <span
                    className={
                      tr.isEpsilon
                        ? "px-1 rounded bg-violet-100 text-violet-800 font-semibold"
                        : "px-1 rounded bg-slate-100 text-slate-900 font-semibold"
                    }
                  >
                    {tr.isEpsilon ? "ε" : tr.symbol}
                  </span>
                  <span className="text-slate-400">→</span> {tr.target}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onEditEdge(tr.source, tr.target)}
                    className="p-1 rounded text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                    aria-label={`Edit edge ${tr.source} to ${tr.target}`}
                    title="Edit transitions on this edge"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onDeleteTransition(tr.source, tr.target, tr.symbol, tr.isEpsilon)
                    }
                    className="p-1 rounded text-slate-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                    aria-label={`Delete transition ${tr.source} ${tr.isEpsilon ? "ε" : tr.symbol} ${tr.target}`}
                    title="Delete transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
