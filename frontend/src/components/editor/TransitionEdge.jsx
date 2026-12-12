import React, { useRef, useState } from "react";
import {
  BaseEdge,
  EdgeLabelRenderer,
  useInternalNode,
  useReactFlow,
} from "@xyflow/react";
import { RotateCcw } from "lucide-react";

import {
  computeAutoCurveOffset,
  computeEdgeGeometry,
  screenPointToChordBend,
} from "../../utils/edgeRouting";

const CIRCLE_RADIUS = 32;
const ACCEPTING_RING_RADIUS = 37;
const DRAG_THRESHOLD_PX = 4;

export default function TransitionEdge({
  id,
  source,
  target,
  data,
  selected,
}) {
  const sourceNode = useInternalNode(source);
  const targetNode = useInternalNode(target);
  const { screenToFlowPosition } = useReactFlow();
  const [isDragging, setIsDragging] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const didDragRef = useRef(false);

  if (!sourceNode || !targetNode) {
    return null;
  }

  const {
    label = "",
    isSelfLoop = false,
    hasBidirectional = false,
    isTraversed = false,
    obstacles = [],
    customBend = null,
    onEditEdge,
    onChangeEdgeBend,
    onResetEdgeBend,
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
  let controlX = 0;
  let controlY = 0;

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
    const autoOffset = computeAutoCurveOffset({
      sx,
      sy,
      tx,
      ty,
      sourceId: source,
      targetId: target,
      obstacles,
      hasBidirectional,
    });

    const geom = computeEdgeGeometry({
      sx,
      sy,
      tx,
      ty,
      sourceRadius,
      targetRadius,
      autoOffset,
      customBend,
    });

    edgePath = geom.edgePath;
    labelX = geom.midCurveX;
    labelY = geom.midCurveY;
    controlX = geom.mx;
    controlY = geom.my;
  }

  const handlePointerDown = (e, { requireThreshold = false } = {}) => {
    if (isSelfLoop || e.button !== 0 || !onChangeEdgeBend) return;
    e.stopPropagation();

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    let draggingActive = !requireThreshold;
    didDragRef.current = false;

    if (draggingActive) {
      setIsDragging(true);
    }

    const handlePointerMove = (moveEvent) => {
      const moved = Math.hypot(
        moveEvent.clientX - startClientX,
        moveEvent.clientY - startClientY
      );
      if (!draggingActive) {
        if (moved < DRAG_THRESHOLD_PX) return;
        draggingActive = true;
        setIsDragging(true);
      }

      didDragRef.current = true;
      const flowPt = screenToFlowPosition({
        x: moveEvent.clientX,
        y: moveEvent.clientY,
      });
      const bend = screenPointToChordBend({
        sx,
        sy,
        tx,
        ty,
        px: flowPt.x,
        py: flowPt.y,
      });
      onChangeEdgeBend(id, bend);
    };

    const handlePointerUp = () => {
      setIsDragging(false);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
  };

  const strokeColor = isTraversed
    ? "#2563eb"
    : selected || isDragging
    ? "#4f46e5"
    : "#475569";
  const strokeWidth = isTraversed ? 3.5 : selected || isDragging ? 2.75 : 2;
  const markerId = `arrow-${id.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
  const showHandleControls =
    !isSelfLoop && (isHovered || selected || isDragging || Boolean(customBend));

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

      {isDragging && !isSelfLoop && (
        <g pointerEvents="none">
          <line
            x1={sx}
            y1={sy}
            x2={controlX}
            y2={controlY}
            stroke="#818cf8"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
          <line
            x1={controlX}
            y1={controlY}
            x2={tx}
            y2={ty}
            stroke="#818cf8"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
        </g>
      )}

      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={`url(#${markerId})`}
        interactionWidth={18}
        style={{
          stroke: strokeColor,
          strokeWidth,
        }}
      />

      <EdgeLabelRenderer>
        <div
          className="nodrag nopan group"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          style={{
            position: "absolute",
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            pointerEvents: "all",
            display: "flex",
            alignItems: "center",
            gap: "2px",
          }}
        >
          {!isSelfLoop && (
            <button
              type="button"
              onPointerDown={(e) => handlePointerDown(e, { requireThreshold: false })}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onResetEdgeBend?.(id);
              }}
              className={`w-3.5 h-3.5 rounded-full border-2 shadow-xs transition-all cursor-grab active:cursor-grabbing shrink-0 ${
                isDragging
                  ? "bg-indigo-600 border-white ring-2 ring-indigo-300 opacity-100 scale-110"
                  : customBend
                  ? "bg-indigo-500 border-white opacity-90 hover:opacity-100 hover:scale-110"
                  : showHandleControls
                  ? "bg-white border-indigo-500 opacity-100 hover:bg-indigo-500 hover:scale-110"
                  : "bg-white border-slate-400 opacity-0 group-hover:opacity-100"
              }`}
              aria-label={`Drag to reshape transition ${source} to ${target}`}
              title="Drag to reshape arrow · Double-click to reset curve"
            />
          )}

          <button
            type="button"
            onPointerDown={(e) => handlePointerDown(e, { requireThreshold: true })}
            onClick={(e) => {
              e.stopPropagation();
              if (didDragRef.current) {
                didDragRef.current = false;
                return;
              }
              onEditEdge?.(source, target);
            }}
            onDoubleClick={(e) => {
              if (!isSelfLoop && customBend) {
                e.stopPropagation();
                onResetEdgeBend?.(id);
              }
            }}
            className={`px-2 py-0.5 rounded-full text-xs font-mono font-semibold border shadow-xs transition-colors ${
              isSelfLoop
                ? "cursor-pointer"
                : isDragging
                ? "cursor-grabbing"
                : "cursor-pointer"
            } ${
              isTraversed
                ? "bg-blue-600 text-white border-blue-700 ring-2 ring-blue-200"
                : selected || isDragging
                ? "bg-indigo-50 text-indigo-800 border-indigo-400"
                : "bg-white text-slate-800 border-slate-300 hover:border-indigo-400 hover:bg-indigo-50"
            }`}
            title={
              isSelfLoop
                ? `Edit transition ${source} → ${target}`
                : `Click to edit · Drag to reshape ${source} → ${target}`
            }
          >
            {label}
          </button>

          {!isSelfLoop && customBend && (isHovered || selected) && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onResetEdgeBend?.(id);
              }}
              className="p-0.5 rounded-full bg-white border border-slate-300 text-slate-500 hover:text-indigo-600 hover:border-indigo-400 shadow-xs cursor-pointer shrink-0"
              aria-label={`Reset curve for transition ${source} to ${target}`}
              title="Reset arrow to automatic curve"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          )}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}
