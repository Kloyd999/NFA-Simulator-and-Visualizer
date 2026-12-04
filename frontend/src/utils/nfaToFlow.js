/**
 * Pure projection from the single-source-of-truth NFA object + current simulation step
 * into React Flow nodes and edges. Contains zero automata simulation math.
 */

export function formatEdgeLabel(transitions) {
  const symbols = [];
  let hasEpsilon = false;
  for (const tr of transitions) {
    if (tr.isEpsilon) {
      hasEpsilon = true;
    } else if (!symbols.includes(tr.symbol)) {
      symbols.push(tr.symbol);
    }
  }
  symbols.sort();
  if (hasEpsilon) {
    symbols.push("ε");
  }
  return symbols.join(",");
}

export function nfaToFlow(
  nfa,
  {
    trace = null,
    stepIndex = 0,
    selectedState = null,
    highlightedErrorState = null,
  } = {}
) {
  const steps = trace?.steps || [];
  const currentStep = trace && steps[stepIndex] ? steps[stepIndex] : null;
  const isLastStep = Boolean(trace && currentStep && stepIndex === steps.length - 1);
  const activeAfterSet = new Set(currentStep ? currentStep.activeAfter : []);

  const nodes = (nfa?.states || []).map((st) => {
    let visualStatus = "idle";
    if (currentStep) {
      const isActive = activeAfterSet.has(st.name);
      if (isLastStep) {
        if (trace.accepted) {
          if (isActive && st.isAccepting) {
            visualStatus = "accepted";
          } else if (isActive) {
            visualStatus = "active";
          } else {
            visualStatus = "inactive";
          }
        } else {
          if (activeAfterSet.size === 0) {
            visualStatus = "inactive";
          } else if (isActive) {
            visualStatus = "rejected";
          } else {
            visualStatus = "inactive";
          }
        }
      } else {
        visualStatus = isActive ? "active" : "inactive";
      }
    }

    return {
      id: st.name,
      type: "stateNode",
      position: { x: st.x, y: st.y },
      data: {
        name: st.name,
        isInitial: Boolean(st.isInitial),
        isAccepting: Boolean(st.isAccepting),
        visualStatus,
        isSelected: selectedState === st.name,
        isErrorHighlighted: highlightedErrorState === st.name,
      },
    };
  });

  // Group transitions by (source, target)
  const grouped = new Map();
  const pairSet = new Set();
  for (const tr of nfa?.transitions || []) {
    const key = `${tr.source}\u0000${tr.target}`;
    pairSet.add(key);
    if (!grouped.has(key)) {
      grouped.set(key, {
        source: tr.source,
        target: tr.target,
        transitions: [],
      });
    }
    grouped.get(key).transitions.push(tr);
  }

  const traversedSymbolMap = new Map();
  if (currentStep) {
    for (const st of currentStep.symbolTransitions || []) {
      const key = `${st.source}\u0000${st.target}`;
      if (!traversedSymbolMap.has(key)) traversedSymbolMap.set(key, new Set());
      traversedSymbolMap.get(key).add(st.symbol);
    }
    for (const et of currentStep.epsilonTransitions || []) {
      const key = `${et.source}\u0000${et.target}`;
      if (!traversedSymbolMap.has(key)) traversedSymbolMap.set(key, new Set());
      traversedSymbolMap.get(key).add("ε");
    }
  }

  const edges = [];
  for (const [key, group] of grouped.entries()) {
    const { source, target, transitions } = group;
    const isSelfLoop = source === target;
    const reverseKey = `${target}\u0000${source}`;
    const hasBidirectional = !isSelfLoop && pairSet.has(reverseKey);
    const hasEpsilon = transitions.some((t) => Boolean(t.isEpsilon));
    const traversedSet = traversedSymbolMap.get(key);
    const isTraversed = Boolean(traversedSet && traversedSet.size > 0);

    edges.push({
      id: `edge__${encodeURIComponent(source)}__${encodeURIComponent(target)}`,
      source,
      target,
      type: "transitionEdge",
      data: {
        source,
        target,
        label: formatEdgeLabel(transitions),
        transitions,
        hasEpsilon,
        isSelfLoop,
        hasBidirectional,
        isTraversed,
        traversedSymbols: traversedSet ? Array.from(traversedSet) : [],
      },
    });
  }

  return { nodes, edges };
}
