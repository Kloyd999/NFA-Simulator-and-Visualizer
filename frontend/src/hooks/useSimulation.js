import { useCallback, useState } from "react";
import { nfaApi } from "../api/client";

export function useSimulation() {
  const [inputString, setInputString] = useState("");
  const [trace, setTrace] = useState(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [clearedNotice, setClearedNotice] = useState("");

  const startSimulation = useCallback(
    async (nfa, customInput) => {
      const targetInput = customInput !== undefined ? customInput : inputString;
      if (customInput !== undefined) {
        setInputString(customInput);
      }

      setIsLoading(true);
      setError(null);
      setClearedNotice("");

      try {
        const result = await nfaApi.simulateStep(nfa, targetInput);
        setTrace(result);
        setStepIndex(0);
        return { ok: true, trace: result };
      } catch (err) {
        setTrace(null);
        setStepIndex(0);
        setError({
          message: err.message || "Simulation failed.",
          code: err.code,
          details: err.details || [],
        });
        return { ok: false, error: err };
      } finally {
        setIsLoading(false);
      }
    },
    [inputString]
  );

  const nextStep = useCallback(() => {
    setStepIndex((prev) => {
      if (!trace || prev >= trace.steps.length - 1) return prev;
      return prev + 1;
    });
  }, [trace]);

  const prevStep = useCallback(() => {
    setStepIndex((prev) => (prev > 0 ? prev - 1 : 0));
  }, []);

  const resetSimulation = useCallback(() => {
    setError(null);
    setClearedNotice("");
    if (trace) {
      setStepIndex(0);
    } else {
      setStepIndex(0);
    }
  }, [trace]);

  const clearSimulation = useCallback(() => {
    setTrace(null);
    setStepIndex(0);
    setError(null);
    setClearedNotice("");
  }, []);

  const handleNfaMutated = useCallback(({ silent = false } = {}) => {
    setTrace((prevTrace) => {
      if (prevTrace && !silent) {
        setClearedNotice(
          "NFA modified — simulation trace was cleared. Start simulation again to update."
        );
      } else if (silent) {
        setClearedNotice("");
      }
      return null;
    });
    setStepIndex(0);
    setError(null);
  }, []);

  const currentStep = trace?.steps?.[stepIndex] ?? null;
  const totalSteps = trace?.steps?.length ?? 0;
  const isFirstStep = stepIndex === 0;
  const isLastStep = Boolean(trace && stepIndex === totalSteps - 1);

  return {
    inputString,
    setInputString,
    trace,
    stepIndex,
    currentStep,
    totalSteps,
    isFirstStep,
    isLastStep,
    isLoading,
    error,
    clearedNotice,
    setClearedNotice,
    startSimulation,
    nextStep,
    prevStep,
    resetSimulation,
    clearSimulation,
    handleNfaMutated,
  };
}
