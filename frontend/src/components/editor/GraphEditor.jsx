import React, { useCallback, useMemo, useState } from "react";
import {
  Background,
  ConnectionMode,
  Controls,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from "@xyflow/react";
import { Plus, Maximize2, ArrowRightLeft } from "lucide-react";

import { nfaToFlow } from "../../utils/nfaToFlow";
import StateNode from "./StateNode";
import TransitionEdge from "./TransitionEdge";

const nodeTypes = { stateNode: StateNode };
const edgeTypes = { transitionEdge: TransitionEdge };

function GraphCanvas({
  nfa,
  trace,
  stepIndex,
  selectedState,
  highlightedErrorState,
  onSelectState,
  onAddState,
  onRenameState,
  onUpdateStatePosition,
  onConnectNodes,
  onEditEdge,
  onOpenNewTransition,
}) {
  const { fitView } = useReactFlow();
  const [edgeBends, setEdgeBends] = useState({});

  const handleChangeEdgeBend = useCallback((edgeId, bend) => {
    setEdgeBends((prev) => ({
      ...prev,
      [edgeId]: bend,
    }));
  }, []);

  const handleResetEdgeBend = useCallback((edgeId) => {
    setEdgeBends((prev) => {
      if (!(edgeId in prev)) return prev;
      const next = { ...prev };
      delete next[edgeId];
      return next;
    });
  }, []);

  const { nodes, edges } = useMemo(() => {
    const flow = nfaToFlow(nfa, {
      trace,
      stepIndex,
      selectedState,
      highlightedErrorState,
    });

    const obstacles = flow.nodes.map((node) => ({
      id: node.id,
      x: node.position.x + 32,
      y: node.position.y + 32,
      radius: node.data?.isAccepting ? 37 : 32,
    }));

    return {
      nodes: flow.nodes.map((node) => ({
        ...node,
        data: {
          ...node.data,
          onRenameRequest: onRenameState,
        },
      })),
      edges: flow.edges.map((edge) => ({
        ...edge,
        data: {
          ...edge.data,
          obstacles,
          customBend: edgeBends[edge.id] || null,
          onEditEdge,
          onChangeEdgeBend: handleChangeEdgeBend,
          onResetEdgeBend: handleResetEdgeBend,
        },
      })),
    };
  }, [
    nfa,
    trace,
    stepIndex,
    selectedState,
    highlightedErrorState,
    onRenameState,
    onEditEdge,
    edgeBends,
    handleChangeEdgeBend,
    handleResetEdgeBend,
  ]);

  const handleNodesChange = useCallback(
    (changes) => {
      for (const ch of changes) {
        if (ch.type === "position" && ch.position) {
          onUpdateStatePosition(ch.id, ch.position.x, ch.position.y);
        } else if (ch.type === "select" && ch.selected) {
          onSelectState?.(ch.id);
        }
      }
    },
    [onUpdateStatePosition, onSelectState]
  );

  const handleConnect = useCallback(
    (params) => {
      if (params?.source && params?.target) {
        onConnectNodes(params.source, params.target);
      }
    },
    [onConnectNodes]
  );

  return (
    <div className="relative w-full h-full min-h-[300px] bg-slate-50">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        connectionMode={ConnectionMode.Loose}
        onNodesChange={handleNodesChange}
        onConnect={handleConnect}
        onNodeClick={(_, node) => onSelectState?.(node.id)}
        onPaneClick={() => onSelectState?.(null)}
        fitView
        fitViewOptions={{ padding: 0.25 }}
        deleteKeyCode={null}
        proOptions={{ hideAttribution: true }}
      >
        <Background gap={20} size={1} color="#cbd5e1" />
        <Controls showInteractive={false} />
      </ReactFlow>

      {/* Canvas Quick Action Bar */}
      <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onAddState()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium shadow-sm hover:bg-indigo-700 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add State
        </button>

        <button
          type="button"
          onClick={onOpenNewTransition}
          disabled={nfa.states.length === 0}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-slate-800 border border-slate-300 text-xs font-medium shadow-sm hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
        >
          <ArrowRightLeft className="w-3.5 h-3.5" />
          Add Transition
        </button>

        <button
          type="button"
          onClick={() => fitView({ padding: 0.25, duration: 250 })}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white text-slate-700 border border-slate-300 text-xs font-medium shadow-sm hover:bg-slate-50 cursor-pointer"
          title="Fit graph to view"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          Fit View
        </button>
      </div>

      {/* Empty Canvas Hint */}
      {nfa.states.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="bg-white/90 border border-slate-200 rounded-xl px-5 py-4 text-center shadow-sm max-w-xs">
            <p className="text-sm font-medium text-slate-800">
              Your NFA canvas is empty
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Click <strong>Add State</strong> to create <code className="font-mono">q0</code>, then drag from a state handle to another state to add transitions.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function GraphEditor(props) {
  return (
    <ReactFlowProvider>
      <GraphCanvas {...props} />
    </ReactFlowProvider>
  );
}
