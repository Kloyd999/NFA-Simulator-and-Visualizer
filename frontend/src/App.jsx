import React, { useCallback, useEffect, useState } from "react";
import { Save, FolderOpen, CheckCircle2, AlertCircle } from "lucide-react";

import { projectsApi, nfaApi } from "./api/client";
import { useNfa } from "./hooks/useNfa";
import { useSimulation } from "./hooks/useSimulation";

import GraphEditor from "./components/editor/GraphEditor";
import TransitionDialog from "./components/editor/TransitionDialog";
import BuildPanel from "./components/panels/BuildPanel";
import TransitionTable from "./components/panels/TransitionTable";
import InputTape from "./components/simulator/InputTape";
import StepSimulator from "./components/simulator/StepSimulator";
import BatchSimulator from "./components/simulator/BatchSimulator";
import ConfirmDialog from "./components/projects/ConfirmDialog";
import SaveDialog from "./components/projects/SaveDialog";
import ProjectModal from "./components/projects/ProjectModal";

const TABS = [
  { id: "build", label: "Build" },
  { id: "table", label: "Table" },
  { id: "step", label: "Step" },
  { id: "batch", label: "Batch" },
];

export default function App() {
  const simulation = useSimulation();
  const nfaHook = useNfa({ onMutate: simulation.handleNfaMutated });

  const {
    nfa,
    projectMeta,
    isDirty,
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
  } = nfaHook;

  const [activeTab, setActiveTab] = useState("build");
  const [selectedState, setSelectedState] = useState(null);
  const [highlightedErrorState, setHighlightedErrorState] = useState(null);

  // Validation state (UC-03)
  const [validationReport, setValidationReport] = useState(null);
  const [isValidating, setIsValidating] = useState(false);

  // Transition dialog state
  const [transitionModal, setTransitionModal] = useState({
    isOpen: false,
    mode: "create",
    source: "",
    target: "",
  });

  // Confirmation modal state
  const [confirmState, setConfirmState] = useState({
    isOpen: false,
    title: "",
    message: "",
    confirmLabel: "Confirm",
    confirmVariant: "danger",
    requireTypedText: "",
    onConfirm: null,
  });

  // Project / Save dialogs
  const [isProjectsOpen, setIsProjectsOpen] = useState(false);
  const [projectsRefreshTrigger, setProjectsRefreshTrigger] = useState(0);
  const [saveDialog, setSaveDialog] = useState({
    isOpen: false,
    mode: "save", // "save" | "rename"
    targetProject: null,
    isSaving: false,
    error: "",
  });

  // Toast banner
  const [toast, setToast] = useState(null);

  const showToast = useCallback((type, message) => {
    setToast({ type, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // Warn on browser tab close / reload when unsaved changes exist (FR-P08)
  useEffect(() => {
    const handler = (e) => {
      if (!isDirty) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  // Clear validation highlight after NFA edits
  useEffect(() => {
    setValidationReport(null);
    setHighlightedErrorState(null);
  }, [nfa]);

  const handleValidateNfa = async () => {
    setIsValidating(true);
    try {
      const report = await nfaApi.validate(nfa);
      setValidationReport(report);
    } catch (err) {
      showToast("error", err.message || "Failed to validate NFA.");
    } finally {
      setIsValidating(false);
    }
  };

  // Edge / Transition dialog handlers
  const handleConnectNodes = useCallback((source, target) => {
    setTransitionModal({
      isOpen: true,
      mode: "create",
      source,
      target,
    });
  }, []);

  const handleEditEdge = useCallback((source, target) => {
    setTransitionModal({
      isOpen: true,
      mode: "edit",
      source,
      target,
    });
  }, []);

  const handleOpenNewTransition = useCallback(() => {
    setTransitionModal({
      isOpen: true,
      mode: "create",
      source: "",
      target: "",
    });
  }, []);

  // Delete state with transition-count warning (FR-B03, U09)
  const handleRequestDeleteState = (stateName) => {
    const txCount = countTransitionsForState(stateName);
    setConfirmState({
      isOpen: true,
      title: `Delete State "${stateName}"?`,
      message:
        txCount > 0
          ? `Deleting state "${stateName}" will also remove ${txCount} connected transition${
              txCount === 1 ? "" : "s"
            }.`
          : `Are you sure you want to delete state "${stateName}"?`,
      confirmLabel: "Delete State",
      confirmVariant: "danger",
      requireTypedText: "",
      onConfirm: () => {
        deleteState(stateName);
        if (selectedState === stateName) setSelectedState(null);
        setConfirmState((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  // Remove alphabet symbol with confirmation if used (FR-B15)
  const handleRequestRemoveAlphabetSymbol = (symbol) => {
    const usedCount = countTransitionsForSymbol(symbol);
    if (usedCount === 0) {
      removeAlphabetSymbol(symbol);
      return;
    }
    setConfirmState({
      isOpen: true,
      title: `Remove Symbol "${symbol}"?`,
      message: `Symbol "${symbol}" is currently used by ${usedCount} transition${
        usedCount === 1 ? "" : "s"
      }. Removing it will also delete those transitions.`,
      confirmLabel: "Remove Symbol & Transitions",
      confirmVariant: "danger",
      requireTypedText: "",
      onConfirm: () => {
        removeAlphabetSymbol(symbol, { removeTransitions: true });
        setConfirmState((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  // Rename state handler with toast on error (double-click on graph)
  const handleRenameState = useCallback(
    (oldName, newName) => {
      const res = renameState(oldName, newName);
      if (!res.ok) {
        showToast("error", res.error);
      } else if (selectedState === oldName) {
        setSelectedState(res.name || newName);
      }
      return res;
    },
    [renameState, selectedState, showToast]
  );

  // Save Language flow (FR-P01, FR-P02, FR-P07)
  const handleQuickSave = async () => {
    if (!projectMeta.id) {
      setSaveDialog({
        isOpen: true,
        mode: "save",
        targetProject: null,
        isSaving: false,
        error: "",
      });
      return;
    }

    try {
      const saved = await projectsApi.update(projectMeta.id, {
        name: projectMeta.name,
        description: projectMeta.description,
        nfa,
      });
      markSaved(saved);
      showToast("success", `Saved "${saved.name}".`);
    } catch (err) {
      showToast("error", err.message || "Failed to save language.");
    }
  };

  const handleSaveDialogSubmit = async ({ name, description }) => {
    setSaveDialog((prev) => ({ ...prev, isSaving: true, error: "" }));
    try {
      if (saveDialog.mode === "rename" && saveDialog.targetProject) {
        const updated = await projectsApi.patch(saveDialog.targetProject.id, {
          name,
          description,
        });
        if (projectMeta.id === updated.id) {
          nfaHook.setProjectMeta({
            id: updated.id,
            name: updated.name,
            description: updated.description || "",
          });
        }
        setProjectsRefreshTrigger((c) => c + 1);
        showToast("success", `Renamed language to "${updated.name}".`);
      } else if (projectMeta.id) {
        const saved = await projectsApi.update(projectMeta.id, {
          name,
          description,
          nfa,
        });
        markSaved(saved);
        showToast("success", `Saved "${saved.name}".`);
      } else {
        const created = await projectsApi.create({ name, description, nfa });
        markSaved(created);
        showToast("success", `Created and saved "${created.name}".`);
      }
      setSaveDialog((prev) => ({ ...prev, isOpen: false, isSaving: false }));
    } catch (err) {
      const detailText =
        err.details?.length > 0
          ? `${err.message} (${err.details.map((d) => d.message).join("; ")})`
          : err.message;
      setSaveDialog((prev) => ({
        ...prev,
        isSaving: false,
        error: detailText || "Failed to save language.",
      }));
    }
  };

  // Unsaved-changes guard helper (FR-P08)
  const guardUnsavedChanges = (proceed) => {
    if (!isDirty) {
      proceed();
      return;
    }
    setConfirmState({
      isOpen: true,
      title: "Discard Unsaved Changes?",
      message: `You have unsaved changes in "${projectMeta.name}". Discard them and continue?`,
      confirmLabel: "Discard Changes",
      confirmVariant: "danger",
      requireTypedText: "",
      onConfirm: () => {
        setConfirmState((prev) => ({ ...prev, isOpen: false }));
        proceed();
      },
    });
  };

  const handleNewProject = () => {
    guardUnsavedChanges(() => {
      resetToNewProject();
      setSelectedState(null);
      setIsProjectsOpen(false);
      showToast("success", "Started a new blank NFA.");
    });
  };

  const handleOpenProject = (projectId) => {
    guardUnsavedChanges(async () => {
      try {
        const full = await projectsApi.get(projectId);
        loadProject(full);
        setSelectedState(null);
        setIsProjectsOpen(false);
        showToast("success", `Loaded "${full.name}".`);
      } catch (err) {
        showToast("error", err.message || "Failed to load language.");
      }
    });
  };

  const handleRequestDeleteProject = (proj) => {
    setConfirmState({
      isOpen: true,
      title: "Delete Saved Language?",
      message: `This will permanently delete "${proj.name}" and all its states and transitions.`,
      confirmLabel: "Delete Language",
      confirmVariant: "danger",
      requireTypedText: proj.name,
      onConfirm: async () => {
        try {
          await projectsApi.remove(proj.id);
          if (projectMeta.id === proj.id) {
            resetToNewProject();
          }
          setProjectsRefreshTrigger((c) => c + 1);
          setConfirmState((prev) => ({ ...prev, isOpen: false }));
          showToast("success", `Deleted "${proj.name}".`);
        } catch (err) {
          showToast("error", err.message || "Failed to delete language.");
        }
      },
    });
  };

  const handleOpenInStepSimulator = async (inputStr) => {
    setActiveTab("step");
    await simulation.startSimulation(nfa, inputStr);
  };

  return (
    <div className="h-dvh w-full flex flex-col bg-slate-100 text-slate-900 overflow-x-hidden">
      {/* Top Bar */}
      <header className="shrink-0 bg-white border-b border-slate-200 px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-indigo-600 text-white font-mono text-xs font-bold">
              ε
            </span>
            <h1 className="text-sm sm:text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
              NFA Simulator
            </h1>
          </div>

          <div className="h-4 w-px bg-slate-200 hidden sm:block" />

          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-xs sm:text-sm font-medium text-slate-700 truncate max-w-[11rem] sm:max-w-xs">
              {projectMeta.name}
            </span>
            {isDirty && (
              <span
                className="text-amber-600 font-bold text-sm"
                title="Unsaved changes"
                aria-label="Unsaved changes"
              >
                *
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleQuickSave}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Save
          </button>

          <button
            type="button"
            onClick={() => setIsProjectsOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-slate-800 border border-slate-300 text-xs font-medium hover:bg-slate-50 cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            Languages
          </button>
        </div>
      </header>

      {/* Main Content: Graph Canvas + Tabbed Panel */}
      <main className="flex-1 min-h-0 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden">
        {/* Graph Canvas (minimum 50% viewport height on narrow screens per Section 14.1) */}
        <section
          aria-label="NFA Transition Graph Canvas"
          className="flex-1 min-h-[50dvh] md:min-h-0 relative border-b md:border-b-0 md:border-r border-slate-200"
        >
          <GraphEditor
            nfa={nfa}
            trace={simulation.trace}
            stepIndex={simulation.stepIndex}
            selectedState={selectedState}
            highlightedErrorState={highlightedErrorState}
            onSelectState={setSelectedState}
            onAddState={addState}
            onRenameState={handleRenameState}
            onUpdateStatePosition={updateStatePosition}
            onConnectNodes={handleConnectNodes}
            onEditEdge={handleEditEdge}
            onOpenNewTransition={handleOpenNewTransition}
          />
        </section>

        {/* Work Tabs Sidebar / Stacked Panel */}
        <aside className="w-full md:w-96 lg:w-[26rem] shrink-0 bg-white flex flex-col md:min-h-0">
          <nav
            aria-label="Workspace Tabs"
            className="grid grid-cols-4 border-b border-slate-200 bg-slate-50 shrink-0"
          >
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                    active
                      ? "border-indigo-600 text-indigo-700 bg-white"
                      : "border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100/60"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex-1 p-4 md:overflow-y-auto">
            {activeTab === "build" && (
              <BuildPanel
                nfa={nfa}
                selectedState={selectedState}
                onSelectState={setSelectedState}
                onAddState={addState}
                onRenameState={handleRenameState}
                onRequestDeleteState={handleRequestDeleteState}
                onSetInitialState={setInitialState}
                onToggleAcceptingState={toggleAcceptingState}
                onAddAlphabetSymbol={addAlphabetSymbol}
                onRequestRemoveAlphabetSymbol={handleRequestRemoveAlphabetSymbol}
                onOpenNewTransition={handleOpenNewTransition}
                onEditEdge={handleEditEdge}
                onDeleteTransition={deleteTransition}
                validationReport={validationReport}
                isValidating={isValidating}
                onValidateNfa={handleValidateNfa}
                onHighlightErrorState={setHighlightedErrorState}
              />
            )}

            {activeTab === "table" && (
              <TransitionTable
                nfa={nfa}
                selectedState={selectedState}
                onSelectState={setSelectedState}
              />
            )}

            {activeTab === "step" && (
              <StepSimulator nfa={nfa} simulation={simulation} />
            )}

            {activeTab === "batch" && (
              <BatchSimulator
                nfa={nfa}
                onOpenInStepSimulator={handleOpenInStepSimulator}
              />
            )}
          </div>
        </aside>
      </main>

      {/* Bottom Bar: Input Tape + Color/Accessibility Legend */}
      <footer className="shrink-0 bg-white border-t border-slate-200 px-3 sm:px-4 py-2 flex flex-col lg:flex-row lg:items-center justify-between gap-2">
        <div className="flex-1 min-w-0">
          <InputTape trace={simulation.trace} stepIndex={simulation.stepIndex} />
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 shrink-0">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500 border border-blue-700" />
            Active
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 border border-emerald-700" />
            Accepted
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 border border-red-700" />
            Rejected
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-300 border border-slate-500" />
            Inactive
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-5 border-t-2 border-dashed border-slate-600" />
            ε-transition
          </span>
        </div>
      </footer>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-14 right-4 z-50 flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-xs font-medium shadow-lg border ${
            toast.type === "error"
              ? "bg-red-50 border-red-300 text-red-800"
              : "bg-emerald-50 border-emerald-300 text-emerald-800"
          }`}
        >
          {toast.type === "error" ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Modals */}
      <TransitionDialog
        isOpen={transitionModal.isOpen}
        mode={transitionModal.mode}
        initialSource={transitionModal.source}
        initialTarget={transitionModal.target}
        states={nfa.states}
        alphabet={nfa.alphabet}
        existingTransitions={nfa.transitions}
        onSave={({ source, target, symbols, includeEpsilon, autoAddSymbols }) => {
          setTransitionsForPair(source, target, symbols, includeEpsilon, {
            autoAddSymbols,
          });
        }}
        onDeleteEdge={(source, target) => {
          setTransitionsForPair(source, target, [], false);
        }}
        onClose={() =>
          setTransitionModal((prev) => ({ ...prev, isOpen: false }))
        }
      />

      <ProjectModal
        isOpen={isProjectsOpen}
        currentProjectId={projectMeta.id}
        refreshTrigger={projectsRefreshTrigger}
        onClose={() => setIsProjectsOpen(false)}
        onNewProject={handleNewProject}
        onOpenProject={handleOpenProject}
        onRenameProject={(proj) => {
          setSaveDialog({
            isOpen: true,
            mode: "rename",
            targetProject: proj,
            isSaving: false,
            error: "",
          });
        }}
        onRequestDeleteProject={handleRequestDeleteProject}
      />

      <SaveDialog
        isOpen={saveDialog.isOpen}
        title={saveDialog.mode === "rename" ? "Rename Language" : "Save Language"}
        submitLabel={saveDialog.mode === "rename" ? "Update Details" : "Save Language"}
        initialName={
          saveDialog.mode === "rename"
            ? saveDialog.targetProject?.name || ""
            : projectMeta.name
        }
        initialDescription={
          saveDialog.mode === "rename"
            ? saveDialog.targetProject?.description || ""
            : projectMeta.description
        }
        isSaving={saveDialog.isSaving}
        error={saveDialog.error}
        onSave={handleSaveDialogSubmit}
        onClose={() => setSaveDialog((prev) => ({ ...prev, isOpen: false }))}
      />

      <ConfirmDialog
        isOpen={confirmState.isOpen}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        confirmVariant={confirmState.confirmVariant}
        requireTypedText={confirmState.requireTypedText}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
}
