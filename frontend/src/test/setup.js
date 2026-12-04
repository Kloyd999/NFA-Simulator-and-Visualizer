import "@testing-library/jest-dom";

// Polyfill ResizeObserver for React Flow inside jsdom tests
if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
