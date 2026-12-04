import React, { useEffect, useRef, useState } from "react";
import { Handle, Position } from "@xyflow/react";

const STATUS_STYLES = {
  idle: "bg-white border-2 border-slate-700 text-slate-900",
  active:
    "bg-blue-100 border-4 border-blue-600 text-blue-950 shadow-md ring-2 ring-blue-300",
  accepted:
    "bg-emerald-100 border-4 border-emerald-600 text-emerald-950 shadow-md ring-2 ring-emerald-300",
  rejected:
    "bg-red-100 border-4 border-red-600 text-red-950 shadow-md ring-2 ring-red-300",
  inactive: "bg-slate-200 border-2 border-slate-400 text-slate-500",
};

const STATUS_BADGE = {
  active: { label: "ACTIVE", cls: "bg-blue-600 text-white" },
  accepted: { label: "ACCEPTED", cls: "bg-emerald-600 text-white" },
  rejected: { label: "REJECTED", cls: "bg-red-600 text-white" },
};

export default function StateNode({ data }) {
  const {
    name,
    isInitial,
    isAccepting,
    visualStatus = "idle",
    isSelected = false,
    isErrorHighlighted = false,
    onRenameRequest,
  } = data;

  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(name);
  const inputRef = useRef(null);

  useEffect(() => {
    setDraftName(name);
  }, [name]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const commitRename = () => {
    setIsEditing(false);
    if (draftName.trim() && draftName.trim() !== name && onRenameRequest) {
      onRenameRequest(name, draftName.trim());
    } else {
      setDraftName(name);
    }
  };

  const circleStyle = STATUS_STYLES[visualStatus] || STATUS_STYLES.idle;
  const badge = STATUS_BADGE[visualStatus];

  return (
    <div
      className="relative flex items-center justify-center select-none group"
      onDoubleClick={(e) => {
        e.stopPropagation();
        setIsEditing(true);
      }}
      title="Drag handle to connect · Double-click to rename"
    >
      {/* Initial state incoming arrow from the left (FR-B13) */}
      {isInitial && (
        <svg
          width="36"
          height="24"
          viewBox="0 0 36 24"
          className="absolute -left-9 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-label="Initial state arrow"
        >
          <line
            x1="2"
            y1="12"
            x2="28"
            y2="12"
            stroke="#1e293b"
            strokeWidth="2.5"
          />
          <polygon points="26,6 35,12 26,18" fill="#1e293b" />
        </svg>
      )}

      {/* Accepting state outer ring (double circle, FR-B13) */}
      {isAccepting && (
        <div
          className={`absolute -inset-1.5 rounded-full border-2 pointer-events-none ${
            visualStatus === "accepted"
              ? "border-emerald-600"
              : visualStatus === "rejected"
              ? "border-red-600"
              : visualStatus === "active"
              ? "border-blue-600"
              : visualStatus === "inactive"
              ? "border-slate-400"
              : "border-slate-700"
          }`}
        />
      )}

      {/* Main state circle */}
      <div
        className={`relative w-16 h-16 rounded-full flex items-center justify-center font-mono text-sm font-semibold transition-colors ${circleStyle} ${
          isSelected ? "outline-2 outline-offset-4 outline-indigo-500" : ""
        } ${isErrorHighlighted ? "ring-4 ring-amber-400" : ""}`}
      >
        {isEditing ? (
          <input
            ref={inputRef}
            value={draftName}
            maxLength={20}
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitRename();
              if (e.key === "Escape") {
                setDraftName(name);
                setIsEditing(false);
              }
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-12 text-center text-xs font-mono bg-white border border-indigo-500 rounded px-0.5 py-0.5 text-slate-900 focus:outline-none"
            aria-label={`Rename state ${name}`}
          />
        ) : (
          <span className="truncate max-w-[3.25rem] px-1">{name}</span>
        )}

        {/* Handles on all 4 sides in Loose mode for intuitive drag-to-connect & self-loops */}
        <Handle
          id="top"
          type="source"
          position={Position.Top}
          className="!bg-indigo-500 !border-2 !border-white opacity-40 group-hover:opacity-100 transition-opacity"
        />
        <Handle
          id="right"
          type="source"
          position={Position.Right}
          className="!bg-indigo-500 !border-2 !border-white opacity-40 group-hover:opacity-100 transition-opacity"
        />
        <Handle
          id="bottom"
          type="source"
          position={Position.Bottom}
          className="!bg-indigo-500 !border-2 !border-white opacity-40 group-hover:opacity-100 transition-opacity"
        />
        <Handle
          id="left"
          type="source"
          position={Position.Left}
          className="!bg-indigo-500 !border-2 !border-white opacity-40 group-hover:opacity-100 transition-opacity"
        />
      </div>

      {/* Accessibility text cue in addition to color (FR-H04) */}
      {badge && (
        <span
          className={`absolute -bottom-6 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wider whitespace-nowrap shadow-xs pointer-events-none ${badge.cls}`}
        >
          {badge.label}
        </span>
      )}
    </div>
  );
}
