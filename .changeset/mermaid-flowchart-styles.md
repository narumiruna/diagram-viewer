---
"@narumitw/diagram-viewer": patch
---

Update `getMermaidFlowchartTheme` styles for Mermaid 13 flowcharts. To keep node emphasis in the viewer, Overview, and downloads, embed the returned `config.themeCSS` in the SVG as shown in the README. Mermaid 13 no longer embeds it automatically.
