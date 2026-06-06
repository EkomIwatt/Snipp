import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// Recharts' ResponsiveContainer needs real element dimensions; jsdom reports 0.
// Stub a sensible size so charts render in tests without warnings.
Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
  configurable: true,
  value: 640,
});
Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
  configurable: true,
  value: 320,
});

// jsdom has no ResizeObserver; Recharts' ResponsiveContainer needs it.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver =
  globalThis.ResizeObserver ?? (ResizeObserverStub as never);

afterEach(() => cleanup());
