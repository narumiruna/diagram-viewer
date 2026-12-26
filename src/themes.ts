export type DiagramTheme = "minimal" | "drafting" | "gallery" | "reading" | "studio"

const themes = {
  minimal: {
    background: "#ffffff",
    node: "#ffffff",
    border: "#aab5bf",
    text: "#232d38",
    emphasis: "#283442",
    emphasisText: "#ffffff",
    emphasisBorder: "#283442",
    line: "#566677",
    font: "Arial, sans-serif",
    size: 22,
    curve: "rounded" as const,
    routing: "stepped" as const,
    radius: 12,
    arrow: "M1 0L9 5L1 10",
  },
  drafting: {
    background: "#fcfdff",
    node: "#fcfdff",
    border: "#2c608e",
    text: "#1c4367",
    emphasis: "#e2f0fd",
    emphasisText: "#0c467b",
    emphasisBorder: "#105894",
    line: "#245b8b",
    font: "Consolas, Liberation Mono, monospace",
    size: 21,
    curve: "step" as const,
    routing: "rounded" as const,
    radius: 0,
    arrow: "M-5 1L10 5L-5 9Z",
  },
  gallery: {
    background: "#fcfaf5",
    node: "#fcfaf5",
    border: "#7d7165",
    text: "#352f2a",
    emphasis: "#994527",
    emphasisText: "#fffaf1",
    emphasisBorder: "#994527",
    line: "#855134",
    font: "Georgia, Times New Roman, serif",
    size: 25,
    curve: "linear" as const,
    routing: "straight" as const,
    radius: 1,
    arrow: "M-3 0L10 5L-3 10L0 5Z",
  },
  reading: {
    background: "#f6f9f4",
    node: "#ffffff",
    border: "#91ad9d",
    text: "#254338",
    emphasis: "#d9ede0",
    emphasisText: "#1f4836",
    emphasisBorder: "#689580",
    line: "#46735e",
    font: "Arial, sans-serif",
    size: 22,
    curve: "basis" as const,
    routing: "curved" as const,
    radius: 30,
    arrow: "M0 0Q5 3 9 5Q5 7 0 10",
  },
  studio: {
    background: "#ffffff",
    node: "#f1f6fc",
    border: "#486685",
    text: "#172e47",
    emphasis: "#d6eaff",
    emphasisText: "#172e47",
    emphasisBorder: "#486685",
    line: "#486685",
    font: "system-ui, sans-serif",
    size: 22,
    curve: "step" as const,
    routing: "stepped" as const,
    radius: 10,
    arrow: "M1 0L9 5L1 10",
  },
}

/** Render in the host with this config. Pair the resulting SVG with its PNG background. */
export function getMermaidFlowchartTheme(theme: DiagramTheme = "minimal") {
  const t = themes[theme]
  const strokeWidth = theme === "gallery" ? 1.25 : 1.6
  const open = theme === "minimal" || theme === "reading" || theme === "studio"
  return {
    background: t.background,
    config: {
      theme: "base" as const,
      look: "classic" as const,
      layout: "layered",
      // Mermaid 12 uses layered.edgeRouting; Mermaid 13 uses flowchart.curve.
      layered: { edgeRouting: t.routing },
      htmlLabels: false,
      themeVariables: {
        background: t.background,
        primaryColor: t.node,
        primaryTextColor: t.text,
        primaryBorderColor: t.border,
        nodeTextColor: t.text,
        strokeWidth,
        lineColor: t.line,
        edgeLabelBackground: t.background,
        fontFamily: t.font,
        fontSize: `${t.size}px`,
      },
      flowchart: {
        curve: t.curve,
        useMaxWidth: false,
        diagramPadding: 18,
        nodeSpacing: 74,
        rankSpacing: 91,
        padding: 18,
        minNodeWidth: 44,
        wrappingWidth: 220,
      },
      // Mermaid 13 puts shapes and text directly in .node. Only replace its variable
      // defaults, not explicit colors from classDef or style.
      themeCSS: `
        .node rect.label-container:not([rx]), .node > rect:not([rx]) { rx: ${t.radius}px; ry: ${t.radius}px; }
        .node .label-container { stroke-width: ${strokeWidth}px; }
        .node.ndv-emphasis .label-container, .node.ndv-emphasis > [fill^="var("] { fill: ${t.emphasis}; }
        .node.ndv-emphasis .label-container, .node.ndv-emphasis > [stroke^="var("] { stroke: ${t.emphasisBorder}; }
        .node.ndv-emphasis .label text, .node.ndv-emphasis > text:not([fill]) { fill: ${t.emphasisText}; }
        .edgeLabel text { paint-order: stroke; stroke: ${t.background}; stroke-width: 5px; stroke-linejoin: round; }
        .edgePaths .edge-thickness-normal { stroke-width: ${theme === "gallery" ? 1.6 : 2}px; }
        marker[id$="-pointEnd"] { overflow: visible; }
        marker[id$="-pointEnd"] .arrowMarkerPath { d: path("${t.arrow}"); stroke-linejoin: round; stroke-linecap: round; ${open ? "fill: none;" : ""} }
        ${open ? ".node .text-inner-tspan, .node > text:not([font-weight]) { font-weight: 600; }" : ""}
        ${theme === "gallery" ? ".node.ndv-emphasis .text-inner-tspan, .node.ndv-emphasis > text:not([font-style]) { font-style: italic; }" : ""}
        ${
          theme === "drafting"
            ? `
          .node.ndv-emphasis .text-inner-tspan, .node.ndv-emphasis > text:not([font-weight]) { font-weight: 600; }
          .node.ndv-emphasis rect.label-container, .node.ndv-emphasis > rect { outline: 1px solid ${t.emphasisBorder}; outline-offset: -5px; }
        `
            : ""
        }
      `,
    },
  }
}
