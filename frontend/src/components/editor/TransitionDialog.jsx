import React, { useEffect, useState } from "react";
import { X, Plus, Trash2 } from "lucide-react";

export default function TransitionDialog({
  isOpen,
  mode = "create", // "create" | "edit"
  initialSource = "",
  initialTarget = "",
  states = [],
  alphabet = [],
  existingTransitions = [],
  onSave,
  onDeleteEdge,
  onClose,
}) {
  const [source, setSource] = useState(initialSource);
  const [target, setTarget] = useState(initialTarget);
  const [selectedSymbols, setSelectedSymbols] = useState([]);
  const [includeEpsilon, setIncludeEpsilon] = useState(false);
  const [newSymbolInput, setNewSymbolInput] = useState("");
  const [pendingNewSymbols, setPendingNewSymbols] = useState([]);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    const src = initialSource || states[0]?.name || "";
    const tgt = initialTarget || states[0]?.name || "";
    setSource(src);
    setTarget(tgt);
    setNewSymbolInput("");
    setPendingNewSymbols([]);
    setFormError("");

    const matching = existingTransitions.filter(
      (t) => t.source === src && t.target === tgt
    );
    setSelectedSymbols(
      matching.filter((t) => !t.isEpsilon).map((t) => t.symbol)
    );
    setIncludeEpsilon(matching.some((t) => t.isEpsilon));
  }, [isOpen, initialSource, initialTarget, states, existingTransitions]);

  if (!isOpen) return null;

  const combinedAlphabet = Array.from(new Set([...alphabet, ...pendingNewSymbols]));

  const toggleSymbol = (sym) => {
    setFormError("");
    setSelectedSymbols((prev) =>
      prev.includes(sym) ? prev.filter((s) => s !== sym) : [...prev, sym]
    );
  };

  const handleAddCustomSymbol = () => {
    const ch = newSymbolInput;
    if (!ch || ch.length !== 1) {
      setFormError("Enter a single character symbol.");
      return;
    }
    if (ch === "ε") {
      setFormError("Use the ε toggle chip below instead of adding ε to the alphabet.");
      return;
    }
    if (!combinedAlphabet.includes(ch)) {
      setPendingNewSymbols((prev) => [...prev, ch]);
    }
    if (!selectedSymbols.includes(ch)) {
      setSelectedSymbols((prev) => [...prev, ch]);
    }
    setNewSymbolInput("");
    setFormError("");
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!source || !target) {
      setFormError("Select both source and target states.");
      return;
    }
    if (selectedSymbols.length === 0 && !includeEpsilon) {
      setFormError("Select at least one alphabet symbol or ε.");
      return;
    }
    onSave({
      source,
      target,
      symbols: selectedSymbols,
      includeEpsilon,
      autoAddSymbols: pendingNewSymbols,
    });
    onClose();
  };

  const lockEndpoints = mode === "edit" || (Boolean(initialSource) && Boolean(initialTarget));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="transition-dialog-title"
    >
      <div className="w-full max-w-md rounded-xl bg-white shadow-xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
          <h2 id="transition-dialog-title" className="text-sm font-semibold text-slate-900">
            {mode === "edit" ? "Edit Transition" : "Create Transition"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-200 text-slate-500"
            aria-label="Close transition dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                From State
              </label>
              <select
                value={source}
                disabled={lockEndpoints}
                onChange={(e) => setSource(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono bg-white disabled:bg-slate-100"
              >
                {states.map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                To State
              </label>
              <select
                value={target}
                disabled={lockEndpoints}
                onChange={(e) => setTarget(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono bg-white disabled:bg-slate-100"
              >
                {states.map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-600 mb-2">
              Select transition symbols and/or ε
            </p>
            <div className="flex flex-wrap gap-2">
              {combinedAlphabet.map((sym) => {
                const active = selectedSymbols.includes(sym);
                return (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => toggleSymbol(sym)}
                    className={`px-3 py-1 rounded-full text-sm font-mono border transition-colors cursor-pointer ${
                      active
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-white text-slate-700 border-slate-300 hover:border-indigo-400"
                    }`}
                  >
                    {sym}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setFormError("");
                  setIncludeEpsilon((v) => !v);
                }}
                className={`px-3 py-1 rounded-full text-sm font-mono border transition-colors cursor-pointer ${
                  includeEpsilon
                    ? "bg-violet-600 text-white border-violet-600"
                    : "bg-white text-violet-700 border-violet-300 hover:bg-violet-50"
                }`}
              >
                ε (epsilon)
              </button>
            </div>
            {combinedAlphabet.length === 0 && (
              <p className="text-xs text-slate-500 mt-1.5">
                No alphabet symbols defined yet. Add one below or select ε.
              </p>
            )}
          </div>

          <div className="pt-1 border-t border-slate-100">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Use a new symbol (adds it to the alphabet)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={1}
                value={newSymbolInput}
                onChange={(e) => setNewSymbolInput(e.target.value)}
                placeholder="e.g. a"
                className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono"
              />
              <button
                type="button"
                onClick={handleAddCustomSymbol}
                disabled={!newSymbolInput}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 text-slate-800 hover:bg-slate-200 disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                Add &amp; Select
              </button>
            </div>
          </div>

          {formError && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-slate-200">
            {mode === "edit" && onDeleteEdge ? (
              <button
                type="button"
                onClick={() => {
                  onDeleteEdge(source, target);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Edge
              </button>
            ) : (
              <span />
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 border border-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700"
              >
                Save Transition
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
