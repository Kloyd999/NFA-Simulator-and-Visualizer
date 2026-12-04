import React from "react";
import { BaseEdge, EdgeLabelRenderer, useInternalNode } from "@xyflow/react";

const CIRCLE_RADIUS = 32;
const ACCEPTING_RING_RADIUS = 37;

export default function TransitionEdge({
  id,
  source,
  target,
  data,
  selected,
}) {
  const sourceNode = useInternalNode(source);
  const targetNode = useInternalNode(target);

  if (!sourceNode || !targetNode) {
    return null;
  }

  const {
    label = "",
    hasEpsilon = false,
    isSelfLoop = false,
    hasBidirectional = false,
    isTraversed = false,
    onEditEdge,
  } = data || {};

  const sWidth = sourceNode.measured?.width ?? 64;
  const sHeight = sourceNode.measured?.height ?? 64;
  const tWidth = targetNode.measured?.width ?? 64;
  const tHeight = targetNode.measured?.height ?? 64;

  const sx = sourceNode.internals.positionAbsolute.x + sWidth / 2;
  const sy = sourceNode.internals.positionAbsolute.y + sHeight / 2;
  const tx = targetNode.internals.positionAbsolute.x + tWidth / 2;
  const ty = targetNode.internals.positionAbsolute.y + tHeight / 2;

  const sourceRadius = sourceNode.data?.isAccepting
    ? ACCEPTING_RING_RADIUS
    : CIRCLE_RADIUS;
  const targetRadius =
    (targetNode.data?.isAccepting ? ACCEPTING_RING_RADIUS : CIRCLE_RADIUS) + 4;

  let edgePath = "";
  let labelX = 0;
  let labelY = 0;

  if (isSelfLoop) {
    const startX = sx - 13;
    const startY = sy - sourceRadius + 2;
    const endX = sx + 13;
    const endY = sy - targetRadius + 2;
    const c1x = sx - 36;
    const c1y = sy - sourceRadius - 62;
    const c2x = sx + 36;
    const c2y = sy - sourceRadius - 62;
    edgePath = `M ${startX} ${startY} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${endX} ${endY}`;
    labelX = sx;
    labelY = sy - sourceRadius - 50;
  } else {
    const dx = tx - sx;
    const dy = ty - sy;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = -dy / dist;
    const ny = dx / dist;
    const offset = hasBidirectional ? 32 : 0;

    const mx = (sx + tx) / 2 + nx * offset;
    const my = (sy + ty) / 2 + ny * offset;

    const sDx = mx - sx;
    const sDy = my - sy;
    const sLen = Math.hypot(sDx, sDy) || 1;
    const startX = sx + (sDx / sLen) * sourceRadius;
    const startY = sy + (sDy / sLen) * sourceRadius;

    const tDx = tx - mx;
    const tDy = ty - my;
    const tLen = Math.hypot(tDx, tDy) || 1;
    const endX = tx - (tDx / tLen) * targetRadius;
    const endY = ty - (tDy / tLen) * targetRadius;

    edgePath = `M ${startX} ${startY} Q ${mx} ${my} ${endX} ${endY}`;
    labelX = 0.25 * startX + 0.5 * mx + 0.25 * endX;
    labelY = 0.25 * startY + 0.5 * my + 0.25 * endY;
  }

  const strokeColor = isTraversed
    ? "#2563eb"
    : selected
    ? "#4f46e5"
    : "#475569";
  const strokeWidth = isTraversed ? 3.5 : selected ? 2.75 : 2;
  const markerId = `arrow-${id.replace(/[^a-zA-Z0-9_-]/g, "_")}`;

  return (
    <>
      <defs>
        <marker
          id={markerId}
          markerWidth="10"
          markerHeight="10"
          refX="7"
          refY="5"
          orient="auto"
          markerUnits="userSpaceOnUse"
        >
          <path d="M 0 1 L 8 5 L 0 9 z" fill={strokeColor} />
        </marker>
      </defs>

      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={`url(#${markerId})`}
        style={{
          stroke: strokeColor,
          strokeWidth,
          strokeDasharray: hasEpsilon ? "6 4" : undefined,
        }}
      />

      <EdgeLabelRenderer>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEditEdge?.(source, target);
          }}
          style={{
            position: "absolute",
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            pointerEvents: "all",
          }}
          className={`px-2 py-0.5 rounded-full text-xs font-mono font-semibold border shadow-xs transition-colors cursor-pointer ${
            isTraversed
              ? "bg-blue-600 text-white border-blue-700 ring-2 ring-blue-200"
              : selected
              ? "bg-indigo-50 text-indigo-800 border-indigo-400"
              : "bg-white text-slate-800 border-slate-300 hover:border-indigo-400 hover:bg-indigo-50"
          }`}
          title={`Edit transition ${source} → ${target}`}
        >
          {label}
        </button>
      </EdgeLabelRenderer>
    </>
  );
}
