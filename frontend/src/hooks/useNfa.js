import { useCallback, useState } from "react";

export const MAX_STATES = 50;
export const MAX_ALPHABET_SYMBOLS = 20;
export const MAX_STATE_NAME_LENGTH = 20;

export function createEmptyNfa() {
  return {
    alphabet: [],
    states: [],
    transitions: [],
  };
}

export function useNfa({ onMutate } = {}) {
  const [nfa, setNfa] = useState(createEmptyNfa);
  const [projectMeta, setProjectMeta] = useState({
    id: null,
    name: "Untitled NFA",
    description: "",
  });
  const [isDirty, setIsDirty] = useState(false);

  const applyNfaUpdate = useCallback(
    (updater) => {
      setNfa((prev) => updater(prev));
      setIsDirty(true);
      onMutate?.();
    },
    [onMutate]
  );

  const addState = useCallback(
    (position = null) => {
      if (nfa.states.length >= MAX_STATES) {
        return { ok: false, error: `Maximum of ${MAX_STATES} states reached.` };
      }

      const existing = new Set(nfa.states.map((s) => s.name));
      let idx = 0;
      while (existing.has(`q${idx}`)) {
        idx += 1;
      }
      const name = `q${idx}`;
      const count = nfa.states.length;
      const x = position?.x ?? 120 + (count % 4) * 180;
      const y = position?.y ?? 140 + Math.floor(count / 4) * 140;

      const newState = {
        name,
        x: Math.round(x),
        y: Math.round(y),
        isInitial: count === 0,
        isAccepting: false,
      };

      applyNfaUpdate((prev) => ({
        ...prev,
        states: [...prev.states, newState],
      }));
      return { ok: true, state: newState };
    },
    [nfa.states, applyNfaUpdate]
  );

  const renameState = useCallback(
    (oldName, rawNewName) => {
      const newName = rawNewName.trim();
      if (!newName) {
        return { ok: false, error: "State name cannot be empty." };
      }
      if (newName.length > MAX_STATE_NAME_LENGTH) {
        return {
          ok: false,
          error: `State name cannot exceed ${MAX_STATE_NAME_LENGTH} characters.`,
        };
      }
      if (newName === oldName) {
        return { ok: true };
      }
      if (nfa.states.some((s) => s.name === newName)) {
        return { ok: false, error: `State "${newName}" already exists.` };
      }

      applyNfaUpdate((prev) => ({
        ...prev,
        states: prev.states.map((st) =>
          st.name === oldName ? { ...st, name: newName } : st
        ),
        transitions: prev.transitions.map((tr) => ({
          ...tr,
          source: tr.source === oldName ? newName : tr.source,
          target: tr.target === oldName ? newName : tr.target,
        })),
      }));
      return { ok: true, name: newName };
    },
    [nfa.states, applyNfaUpdate]
  );

  const countTransitionsForState = useCallback(
    (name) =>
      nfa.transitions.filter((t) => t.source === name || t.target === name).length,
    [nfa.transitions]
  );

  const deleteState = useCallback(
    (name) => {
      applyNfaUpdate((prev) => ({
        ...prev,
        states: prev.states.filter((st) => st.name !== name),
        transitions: prev.transitions.filter(
          (tr) => tr.source !== name && tr.target !== name
        ),
      }));
    },
    [applyNfaUpdate]
  );

  const setInitialState = useCallback(
    (name) => {
      applyNfaUpdate((prev) => ({
        ...prev,
        states: prev.states.map((st) => ({
          ...st,
          isInitial: st.name === name,
        })),
      }));
    },
    [applyNfaUpdate]
  );

  const toggleAcceptingState = useCallback(
    (name) => {
      applyNfaUpdate((prev) => ({
        ...prev,
        states: prev.states.map((st) =>
          st.name === name ? { ...st, isAccepting: !st.isAccepting } : st
        ),
      }));
    },
    [applyNfaUpdate]
  );

  const updateStatePosition = useCallback(
    (name, x, y) => {
      setNfa((prev) => ({
        ...prev,
        states: prev.states.map((st) =>
          st.name === name ? { ...st, x: Math.round(x), y: Math.round(y) } : st
        ),
      }));
      setIsDirty(true);
    },
    []
  );

  const addAlphabetSymbol = useCallback(
    (symbol) => {
      if (typeof symbol !== "string" || symbol.length !== 1) {
        return {
          ok: false,
          error: "Alphabet symbols must be a single character.",
        };
      }
      if (symbol === "ε") {
        return {
          ok: false,
          error: "ε (epsilon) cannot be added to the input alphabet.",
        };
      }
      if (nfa.alphabet.includes(symbol)) {
        return { ok: false, error: `Symbol "${symbol}" is already in the alphabet.` };
      }
      if (nfa.alphabet.length >= MAX_ALPHABET_SYMBOLS) {
        return {
          ok: false,
          error: `Alphabet cannot exceed ${MAX_ALPHABET_SYMBOLS} symbols.`,
        };
      }

      applyNfaUpdate((prev) => ({
        ...prev,
        alphabet: [...prev.alphabet, symbol],
      }));
      return { ok: true };
    },
    [nfa.alphabet, applyNfaUpdate]
  );

  const countTransitionsForSymbol = useCallback(
    (symbol) =>
      nfa.transitions.filter((tr) => !tr.isEpsilon && tr.symbol === symbol).length,
    [nfa.transitions]
  );

  const removeAlphabetSymbol = useCallback(
    (symbol, { removeTransitions = false } = {}) => {
      const usedCount = countTransitionsForSymbol(symbol);
      if (usedCount > 0 && !removeTransitions) {
        return { ok: false, usedCount };
      }

      applyNfaUpdate((prev) => ({
        ...prev,
        alphabet: prev.alphabet.filter((s) => s !== symbol),
        transitions: removeTransitions
          ? prev.transitions.filter((tr) => tr.isEpsilon || tr.symbol !== symbol)
          : prev.transitions,
      }));
      return { ok: true };
    },
    [countTransitionsForSymbol, applyNfaUpdate]
  );

  const setTransitionsForPair = useCallback(
    (source, target, symbols, includeEpsilon, { autoAddSymbols = [] } = {}) => {
      const uniqueSymbols = Array.from(new Set(symbols));
      applyNfaUpdate((prev) => {
        let nextAlphabet = prev.alphabet;
        if (autoAddSymbols.length > 0) {
          const added = autoAddSymbols.filter(
            (s) => s.length === 1 && s !== "ε" && !prev.alphabet.includes(s)
          );
          if (prev.alphabet.length + added.length <= MAX_ALPHABET_SYMBOLS) {
            nextAlphabet = [...prev.alphabet, ...added];
          }
        }

        const remaining = prev.transitions.filter(
          (tr) => !(tr.source === source && tr.target === target)
        );
        const created = uniqueSymbols.map((sym) => ({
          source,
          target,
          symbol: sym,
          isEpsilon: false,
        }));
        if (includeEpsilon) {
          created.push({
            source,
            target,
            symbol: "",
            isEpsilon: true,
          });
        }

        return {
          ...prev,
          alphabet: nextAlphabet,
          transitions: [...remaining, ...created],
        };
      });
    },
    [applyNfaUpdate]
  );

  const deleteTransition = useCallback(
    (source, target, symbol, isEpsilon) => {
      applyNfaUpdate((prev) => ({
        ...prev,
        transitions: prev.transitions.filter(
          (tr) =>
            !(
              tr.source === source &&
              tr.target === target &&
              Boolean(tr.isEpsilon) === Boolean(isEpsilon) &&
              (isEpsilon || tr.symbol === symbol)
            )
        ),
      }));
    },
    [applyNfaUpdate]
  );

  const loadProject = useCallback(
    (project) => {
      setNfa(project.nfa || createEmptyNfa());
      setProjectMeta({
        id: project.id,
        name: project.name,
        description: project.description || "",
      });
      setIsDirty(false);
      onMutate?.({ silent: true });
    },
    [onMutate]
  );

  const markSaved = useCallback((savedProject) => {
    setProjectMeta({
      id: savedProject.id,
      name: savedProject.name,
      description: savedProject.description || "",
    });
    setIsDirty(false);
  }, []);

  const resetToNewProject = useCallback(() => {
    setNfa(createEmptyNfa());
    setProjectMeta({
      id: null,
      name: "Untitled NFA",
      description: "",
    });
    setIsDirty(false);
    onMutate?.({ silent: true });
  }, [onMutate]);

  return {
    nfa,
    projectMeta,
    isDirty,
    setProjectMeta,
    setIsDirty,
    addState,
    renameState,
    countTransitionsForState,
    deleteState,
    setInitialState,
    toggleAcceptingState,
    updateStatePosition,
    addAlphabetSymbol,
    countTransitionsForSymbol,
    removeAlphabetSymbol,
    setTransitionsForPair,
    deleteTransition,
    loadProject,
    markSaved,
    resetToNewProject,
  };
}
