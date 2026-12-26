import "@testing-library/jest-dom/vitest"
import { cleanup } from "@testing-library/react"
import { afterEach, beforeEach, vi } from "vitest"

beforeEach(() => {
  // jsdom does not lay out the React viewport. Supply the visible content box.
  for (const [dimension, size] of [
    ["clientWidth", 500],
    ["clientHeight", 300],
  ] as const) {
    vi.spyOn(HTMLElement.prototype, dimension, "get").mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.matches(".ndv-viewport:not([hidden])") ? size : 0
    })
  }
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

if (!window.matchMedia) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
}

Object.defineProperty(document, "execCommand", {
  writable: true,
  value: vi.fn(() => true),
})

// jsdom rejects synthetic pointer IDs because dispatchEvent does not activate pointers.
Element.prototype.setPointerCapture = () => {}
Element.prototype.releasePointerCapture = () => {}

Element.prototype.hasPointerCapture ??= () => false
Element.prototype.scrollIntoView ??= () => {}

Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
  configurable: true,
  value: vi.fn(() => null),
})

if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

if (!URL.createObjectURL) URL.createObjectURL = vi.fn(() => "blob:test")
if (!URL.revokeObjectURL) URL.revokeObjectURL = vi.fn()
