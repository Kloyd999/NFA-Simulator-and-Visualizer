import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

import { nfaToFlow, formatEdgeLabel } from "../utils/nfaToFlow";
import {
  computeAutoCurveOffset,
  computeEdgeGeometry,
  getQuadPoint,
  screenPointToChordBend,
} from "../utils/edgeRouting";
import App from "../App";
import InputTape from "../components/simulator/InputTape";
import StepSimulator from "../components/simulator/StepSimulator";

const N8_NFA = {
  alphabet: ["0", "1"],
  states: [
    { name: "q0", x: 120, y: 180, isInitial: true, isAccepting: false },
    { name: "q1", x: 320, y: 180, isInitial: false, isAccepting: false },
    { name: "q2", x: 520, y: 180, isInitial: false, isAccepting: true },
  ],
  transitions: [
    { source: "q0", target: "q0", symbol: "0", isEpsilon: false },
    { source: "q0", target: "q1", symbol: "1", isEpsilon: false },
    { source: "q1", target: "q2", symbol: "0", isEpsilon: false },
    { source: "q1", target: "q0", symbol: "1", isEpsilon: false },
    { source: "q1", target: "q2", symbol: "", isEpsilon: true },
    { source: "q2", target: "q2", symbol: "0", isEpsilon: false },
  ],
};

const TRACE_10 = {
  input: "10",
  accepted: true,
  finalStates: ["q2"],
  acceptingStatesReached: ["q2"],
  stepCount: 3,
  steps: [
    {
      index: 0,
      symbol: null,
      symbolPosition: null,
      activeBefore: [],
      movedTo: ["q0"],
      activeAfter: ["q0"],
      symbolTransitions: [],
      epsilonTransitions: [],
    },
    {
      index: 1,
      symbol: "1",
      symbolPosition: 0,
      activeBefore: ["q0"],
      movedTo: ["q1"],
      activeAfter: ["q1", "q2"],
      symbolTransitions: [{ source: "q0", target: "q1", symbol: "1" }],
      epsilonTransitions: [{ source: "q1", target: "q2" }],
    },
    {
      index: 2,
      symbol: "0",
      symbolPosition: 1,
      activeBefore: ["q1", "q2"],
      movedTo: ["q2"],
      activeAfter: ["q2"],
      symbolTransitions: [
        { source: "q1", target: "q2", symbol: "0" },
        { source: "q2", target: "q2", symbol: "0" },
      ],
      epsilonTransitions: [],
    },
  ],
};

describe("nfaToFlow utility", () => {
  it("U11: merges 0 and ε into one dashed edge while keeping underlying triples", () => {
    const { edges } = nfaToFlow(N8_NFA);
    const q1ToQ2 = edges.find((e) => e.source === "q1" && e.target === "q2");
    expect(q1ToQ2).toBeDefined();
    expect(q1ToQ2.data.label).toBe("0,ε");
    expect(q1ToQ2.data.hasEpsilon).toBe(true);
    expect(q1ToQ2.data.transitions).toHaveLength(2);
    expect(formatEdgeLabel(q1ToQ2.data.transitions)).toBe("0,ε");

    // Bidirectional check between q0 and q1
    const q0ToQ1 = edges.find((e) => e.source === "q0" && e.target === "q1");
    const q1ToQ0 = edges.find((e) => e.source === "q1" && e.target === "q0");
    expect(q0ToQ1.data.hasBidirectional).toBe(true);
    expect(q1ToQ0.data.hasBidirectional).toBe(true);

    // Self-loop check
    const q0Loop = edges.find((e) => e.source === "q0" && e.target === "q0");
    expect(q0Loop.data.isSelfLoop).toBe(true);
  });

  it("U06 & U07: highlights active states blue on intermediate step even if accepting, green only on last accepted step, gray when dead", () => {
    // Step 1 (intermediate): q2 is accepting and active, MUST be 'active' (blue), NOT 'accepted' (green)
    const step1Flow = nfaToFlow(N8_NFA, { trace: TRACE_10, stepIndex: 1 });
    const q2AtStep1 = step1Flow.nodes.find((n) => n.id === "q2");
    expect(q2AtStep1.data.visualStatus).toBe("active");

    // Step 2 (last step): q2 is accepting and active -> 'accepted'
    const step2Flow = nfaToFlow(N8_NFA, { trace: TRACE_10, stepIndex: 2 });
    const q2AtStep2 = step2Flow.nodes.find((n) => n.id === "q2");
    expect(q2AtStep2.data.visualStatus).toBe("accepted");

    // Dead set at final step -> all states inactive (gray)
    const deadTrace = {
      input: "aa",
      accepted: false,
      finalStates: [],
      acceptingStatesReached: [],
      stepCount: 3,
      steps: [
        { ...TRACE_10.steps[0] },
        { ...TRACE_10.steps[1], activeAfter: ["q1"] },
        {
          index: 2,
          symbol: "a",
          symbolPosition: 1,
          activeBefore: ["q1"],
          movedTo: [],
          activeAfter: [],
          symbolTransitions: [],
          epsilonTransitions: [],
        },
      ],
    };
    const deadFlow = nfaToFlow(N8_NFA, { trace: deadTrace, stepIndex: 2 });
    expect(deadFlow.nodes.every((n) => n.data.visualStatus === "inactive")).toBe(
      true
    );
  });
});

describe("InputTape component", () => {
  it("U14: renders empty-input placeholder for empty string", () => {
    const emptyTrace = {
      input: "",
      accepted: false,
      finalStates: ["q0"],
      acceptingStatesReached: [],
      stepCount: 1,
      steps: [TRACE_10.steps[0]],
    };
    render(<InputTape trace={emptyTrace} stepIndex={0} />);
    expect(screen.getByTestId("empty-input-tape")).toHaveTextContent("ε (empty input)");
    expect(screen.getByText("Step 0 of 0")).toBeInTheDocument();
  });

  it("U01: updates processed/current/remaining cells per step", () => {
    const { rerender } = render(<InputTape trace={TRACE_10} stepIndex={0} />);
    let cells = screen.getByTestId("input-tape-cells").children;
    expect(cells[0]).toHaveAttribute("data-status", "remaining");
    expect(cells[1]).toHaveAttribute("data-status", "remaining");

    rerender(<InputTape trace={TRACE_10} stepIndex={1} />);
    cells = screen.getByTestId("input-tape-cells").children;
    expect(cells[0]).toHaveAttribute("data-status", "current");
    expect(cells[1]).toHaveAttribute("data-status", "remaining");

    rerender(<InputTape trace={TRACE_10} stepIndex={2} />);
    cells = screen.getByTestId("input-tape-cells").children;
    expect(cells[0]).toHaveAttribute("data-status", "processed");
    expect(cells[1]).toHaveAttribute("data-status", "current");
  });
});

describe("App end-to-end UI workflows (U01-U10)", () => {
  beforeEach(() => {
    globalThis.fetch = vi.fn(async (url, opts) => {
      if (url.endsWith("/nfa/simulate/step/")) {
        const body = JSON.parse(opts.body);
        if (body.input === "10") {
          return new Response(JSON.stringify(TRACE_10), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response(
          JSON.stringify({
            input: "",
            accepted: false,
            finalStates: ["q0"],
            acceptingStatesReached: [],
            stepCount: 1,
            steps: [TRACE_10.steps[0]],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.endsWith("/nfa/table/")) {
        return new Response(
          JSON.stringify({ columns: ["ε"], rows: [] }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("U01-U06 & U08: step controls do not call network, hide verdict until final step, and clear trace on NFA edit", async () => {
    render(<App />);

    // Add state q0 in Build tab
    fireEvent.click(screen.getAllByRole("button", { name: /add state/i })[0]);
    expect(screen.getAllByText("q0").length).toBeGreaterThan(0);

    // Switch to Step tab and run simulation for "10"
    fireEvent.click(screen.getByRole("button", { name: /^step$/i }));
    const inputEl = screen.getByLabelText(/test input string/i);
    fireEvent.change(inputEl, { target: { value: "10" } });
    fireEvent.click(screen.getByRole("button", { name: /start simulation/i }));

    await waitFor(() => {
      expect(screen.getAllByText("Step 0 of 2")).toHaveLength(2);
    });

    const fetchCallsAfterStart = globalThis.fetch.mock.calls.filter((c) =>
      c[0].endsWith("/nfa/simulate/step/")
    ).length;
    expect(fetchCallsAfterStart).toBe(1);

    // U02: Previous disabled at step 0
    const prevBtn = screen.getByRole("button", { name: /previous/i });
    const nextBtn = screen.getByRole("button", { name: /next/i });
    const resetBtn = screen.getByRole("button", { name: /reset/i });
    expect(prevBtn).toBeDisabled();
    expect(nextBtn).not.toBeDisabled();

    // U01 & U06: Advance to step 1 (q2 active, no verdict yet)
    fireEvent.click(nextBtn);
    expect(screen.getAllByText("Step 1 of 2")).toHaveLength(2);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    // U03: Advance to step 2 (final step -> Accepted revealed, Next disabled)
    fireEvent.click(nextBtn);
    expect(screen.getAllByText("Step 2 of 2")).toHaveLength(2);
    expect(screen.getByRole("status")).toHaveTextContent("Accepted");
    expect(nextBtn).toBeDisabled();

    // U01: Previous returns to step 1 and hides final verdict again
    fireEvent.click(prevBtn);
    expect(screen.getAllByText("Step 1 of 2")).toHaveLength(2);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    // U04: Reset returns to step 0
    fireEvent.click(resetBtn);
    expect(screen.getAllByText("Step 0 of 2")).toHaveLength(2);

    // U05: Next/Previous/Reset made zero extra simulation API calls
    const fetchCallsAfterNav = globalThis.fetch.mock.calls.filter((c) =>
      c[0].endsWith("/nfa/simulate/step/")
    ).length;
    expect(fetchCallsAfterNav).toBe(1);

    // U08: Editing NFA clears trace with notice
    fireEvent.click(screen.getByRole("button", { name: /^build$/i }));
    fireEvent.click(screen.getAllByRole("button", { name: /add state/i })[0]);
    fireEvent.click(screen.getByRole("button", { name: /^step$/i }));
    expect(screen.getByText(/simulation trace was cleared/i)).toBeInTheDocument();
  });

  it("U09: deleting a state with transitions warns with exact transition count", () => {
    render(<App />);
    // Add q0 and q1
    fireEvent.click(screen.getAllByRole("button", { name: /add state/i })[0]);
    fireEvent.click(screen.getAllByRole("button", { name: /add state/i })[0]);

    // Add transition via dialog
    fireEvent.click(screen.getAllByRole("button", { name: /add transition/i })[0]);
    fireEvent.click(screen.getByRole("button", { name: /ε \(epsilon\)/i }));
    fireEvent.click(screen.getByRole("button", { name: /save transition/i }));

    // Click Delete q0
    fireEvent.click(screen.getByRole("button", { name: /delete q0/i }));
    expect(
      screen.getByText(/will also remove 1 connected transition/i)
    ).toBeInTheDocument();

    // Confirm delete
    fireEvent.click(screen.getByRole("button", { name: /delete state/i }));
    expect(screen.queryByRole("button", { name: /delete q0/i })).not.toBeInTheDocument();
  });

  it("Batch tab renders Accepted, Rejected, and Invalid with offending symbols", async () => {
    globalThis.fetch = vi.fn(async (url) => {
      if (url.endsWith("/nfa/simulate/batch/")) {
        return new Response(
          JSON.stringify({
            results: [
              { index: 0, input: "01", status: "accepted", finalStates: ["q0", "q2"] },
              { index: 1, input: "", status: "rejected", finalStates: ["q0"] },
              { index: 2, input: "02", status: "invalid", invalidSymbols: ["2"] },
            ],
            summary: { total: 3, accepted: 1, rejected: 1, invalid: 1 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(JSON.stringify({ columns: ["ε"], rows: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /^batch$/i }));
    fireEvent.change(screen.getByLabelText(/batch input strings/i), {
      target: { value: "01\n\n02" },
    });
    fireEvent.click(screen.getByRole("button", { name: /run all inputs/i }));

    await waitFor(() => {
      expect(screen.getByText(/bad symbol\(s\): 2/i)).toBeInTheDocument();
    });
    expect(screen.getAllByText("Accepted").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Rejected").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Invalid").length).toBeGreaterThan(0);
  });
});

describe("edgeRouting utility", () => {
  it("keeps edge straight when no state obstructs the path", () => {
    const offset = computeAutoCurveOffset({
      sx: 100,
      sy: 180,
      tx: 500,
      ty: 180,
      sourceId: "q0",
      targetId: "q3",
      obstacles: [
        { id: "q0", x: 100, y: 180, radius: 32 },
        { id: "q2", x: 300, y: 360, radius: 32 },
        { id: "q3", x: 500, y: 180, radius: 32 },
      ],
      hasBidirectional: false,
    });
    expect(offset).toBe(0);
  });

  it("automatically curves around an intermediate state in the middle (e.g. q0 -> q3 past q2)", () => {
    const obstacles = [
      { id: "q0", x: 100, y: 180, radius: 32 },
      { id: "q2", x: 300, y: 180, radius: 32 },
      { id: "q3", x: 500, y: 180, radius: 37 },
    ];
    const offset = computeAutoCurveOffset({
      sx: 100,
      sy: 180,
      tx: 500,
      ty: 180,
      sourceId: "q0",
      targetId: "q3",
      obstacles,
      hasBidirectional: false,
    });
    // Must curve well above q2 (negative normal offset for left-to-right horizontal edge)
    expect(offset).toBeLessThan(0);
    const geom = computeEdgeGeometry({
      sx: 100,
      sy: 180,
      tx: 500,
      ty: 180,
      sourceRadius: 32,
      targetRadius: 41,
      autoOffset: offset,
    });
    // Sample curve to verify clearance around q2
    for (let i = 1; i < 16; i++) {
      const pt = getQuadPoint(
        geom.startX,
        geom.startY,
        geom.mx,
        geom.my,
        geom.endX,
        geom.endY,
        i / 16
      );
      expect(Math.hypot(pt.x - 300, pt.y - 180)).toBeGreaterThan(32 + 16);
    }
  });

  it("round-trips manual drag handle position accurately through chord-frame bend", () => {
    const sx = 100;
    const sy = 180;
    const tx = 500;
    const ty = 180;
    const px = 315;
    const py = 70;

    const customBend = screenPointToChordBend({ sx, sy, tx, ty, px, py });
    const geom = computeEdgeGeometry({
      sx,
      sy,
      tx,
      ty,
      sourceRadius: 0,
      targetRadius: 0,
      customBend,
    });
    expect(geom.midCurveX).toBeCloseTo(px, 5);
    expect(geom.midCurveY).toBeCloseTo(py, 5);
  });
});
