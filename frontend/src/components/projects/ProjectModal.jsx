import React, { useEffect, useState } from "react";
import { FolderOpen, Plus, Trash2, Edit2, X, Clock } from "lucide-react";
import { projectsApi } from "../../api/client";

export default function ProjectModal({
  isOpen,
  currentProjectId,
  onClose,
  onNewProject,
  onOpenProject,
  onRenameProject,
  onRequestDeleteProject,
  refreshTrigger = 0,
}) {
  const [projects, setProjects] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setIsLoading(true);
    setError("");
    projectsApi
      .list()
      .then((data) => {
        if (!cancelled) setProjects(data || []);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Failed to load projects.");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, refreshTrigger]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="projects-modal-title"
    >
      <div className="w-full max-w-2xl rounded-xl bg-white shadow-xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-indigo-600" />
            <h2 id="projects-modal-title" className="text-sm font-semibold text-slate-900">
              Saved NFA Projects
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onNewProject}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Blank NFA
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded hover:bg-slate-200 text-slate-500"
              aria-label="Close projects modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 overflow-y-auto space-y-3">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          {isLoading ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              Loading projects...
            </p>
          ) : projects.length === 0 ? (
            <div className="text-center py-8 space-y-2">
              <p className="text-sm font-medium text-slate-700">
                No saved projects yet
              </p>
              <p className="text-xs text-slate-500">
                Build an NFA in the editor and click Save to store it in the database.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {projects.map((proj) => {
                const isCurrent = proj.id === currentProjectId;
                return (
                  <div
                    key={proj.id}
                    className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                      isCurrent
                        ? "border-indigo-400 bg-indigo-50/40"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-900 break-words">
                          {proj.name}
                        </h3>
                        {isCurrent && (
                          <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-semibold shrink-0">
                            OPEN
                          </span>
                        )}
                      </div>
                      {proj.description && (
                        <p className="text-xs text-slate-600 line-clamp-2">
                          {proj.description}
                        </p>
                      )}
                      <div className="flex items-center gap-3 text-[11px] text-slate-500 pt-1">
                        <span>{proj.stateCount} state(s)</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(proj.updatedAt).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => onOpenProject(proj.id)}
                        className="px-3 py-1 rounded-md text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
                      >
                        Open
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onRenameProject(proj)}
                          className="p-1.5 rounded text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                          aria-label={`Rename ${proj.name}`}
                          title="Rename or edit details"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDeleteProject(proj)}
                          className="p-1.5 rounded text-slate-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          aria-label={`Delete ${proj.name}`}
                          title="Delete project"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
