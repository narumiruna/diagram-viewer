import { type DiagramTheme, getMermaidFlowchartTheme } from "@narumitw/diagram-viewer"

let renderId = 0

export async function renderFlowchart(source: string, theme: DiagramTheme, signal: AbortSignal) {
  signal.throwIfAborted()
  const { default: mermaid } = await import("mermaid")
  signal.throwIfAborted()
  const { config, background } = getMermaidFlowchartTheme(theme)
  const { theme: base, themeVariables, layout, flowchart, themeCSS } = config
  const id = `theme-flow-${++renderId}`
  const { svg } = await mermaid.render(id, source, {
    config: { theme: base, themeVariables, layout, flowchart, securityLevel: "strict" },
  })
  // Mermaid 13 no longer embeds themeCSS. Scope the trusted rules to this SVG,
  // including when it is opened as a thumbnail or download.
  const styled = svg.replace(/<\/svg>$/, () => `<style>#${id} { ${themeCSS} }</style></svg>`)
  return { theme, svg: styled, background }
}
