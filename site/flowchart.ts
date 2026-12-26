import { type DiagramTheme, getMermaidFlowchartTheme } from "@narumitw/diagram-viewer"

let queue = Promise.resolve()
let renderId = 0

// Mermaid configuration is global. Keep initialize and render in the same queue entry.
export function renderFlowchart(source: string, theme: DiagramTheme, signal: AbortSignal) {
  const result = queue.then(async () => {
    signal.throwIfAborted()
    const { default: mermaid } = await import("mermaid")
    signal.throwIfAborted()
    const { config, background } = getMermaidFlowchartTheme(theme)
    mermaid.initialize({ ...config, startOnLoad: false, securityLevel: "strict" })
    const { svg } = await mermaid.render(`theme-flow-${++renderId}`, source)
    return { theme, svg, background }
  })
  queue = result.then(
    () => undefined,
    () => undefined,
  )
  return result
}
