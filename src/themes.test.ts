import { describe, expect, it } from "vitest"
import { getMermaidFlowchartTheme } from "./index.js"

describe("Mermaid flowchart themes", () => {
  it.each([
    ["minimal", "#ffffff", "rounded"],
    ["drafting", "#fcfdff", "step"],
    ["gallery", "#fcfaf5", "linear"],
    ["reading", "#f6f9f4", "basis"],
    ["studio", "#ffffff", "step"],
  ] as const)("pairs %s with its export background and routing", (theme, background, curve) => {
    const result = getMermaidFlowchartTheme(theme)
    expect(result.background).toBe(background)
    expect(result.config.themeVariables.background).toBe(background)
    expect(result.config.flowchart.curve).toBe(curve)
    expect(result.config).not.toHaveProperty("securityLevel")
    expect(result.config).not.toHaveProperty("startOnLoad")
  })

  it("defaults to Modern minimal and returns independent configuration for each render", () => {
    const { config } = getMermaidFlowchartTheme()
    const next = getMermaidFlowchartTheme("minimal").config
    expect(config).toEqual(next)
    expect(config).not.toBe(next)
    expect(config.themeVariables).not.toBe(next.themeVariables)
    expect(config.flowchart).not.toBe(next.flowchart)
    expect(config.layered).not.toBe(next.layered)
  })
})
