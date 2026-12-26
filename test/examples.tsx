import {
  DiagramActionButton,
  type DiagramRegion,
  DiagramRoot,
  DiagramSource,
  DiagramStatus,
  type DiagramTheme,
  DiagramToolbar,
  DiagramViewer,
  DiagramViewport,
  DiagramZoom,
  getMermaidFlowchartTheme,
  useDiagramAction,
} from "@narumitw/diagram-viewer"
import { createDiagramView } from "@narumitw/diagram-viewer/core"
import "@narumitw/diagram-viewer/styles.css"
import { useEffect, useId, useRef, useState } from "react"

const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"><text x="5" y="20">Trusted SVG</text></svg>'

export function DefaultExample() {
  return <DiagramViewer source="graph TD; A-->B" svg={svg} graphicName="Example diagram" />
}

export function FrameThemeExample() {
  return <DiagramViewer theme="gallery" source="graph TD; A-->B" svg={svg} />
}

type FlowchartConfig = ReturnType<typeof getMermaidFlowchartTheme>["config"]

// Call outside React. Only replace the previous viewer after the host succeeds.
export async function prepareFlowchart(
  theme: DiagramTheme,
  renderTrustedSvg: (config: FlowchartConfig, source: string) => Promise<string>,
) {
  const source = "flowchart LR\n  cache[Cache]"
  const { config, background } = getMermaidFlowchartTheme(theme)
  const renderSource = `${source}\n  accTitle: Cache\n  class cache ndv-emphasis`
  const svg = await renderTrustedSvg(config, renderSource)
  return <DiagramViewer source={source} theme={theme} svg={svg} background={background} />
}

export function ClassicExample() {
  return <DiagramViewer source="graph TD; A-->B" svg={svg} toolbar="classic" theme="studio" />
}

export function CanvasOverviewExample() {
  return (
    <DiagramViewer
      source="graph TD; A-->B"
      svg={svg}
      graphicName="Example diagram"
      toolbar="canvas"
      canvasControls="docked"
      overview
    />
  )
}

export function GroupedLabelsExample() {
  const heading = useId()
  return (
    <>
      <h2 id={heading}>Sample workflow</h2>
      <DiagramViewer
        source="graph TD; A-->B"
        svg={svg}
        toolbar="grouped"
        buttonDisplay="icon-and-text"
        viewportLabelledBy={heading}
      />
    </>
  )
}

export function SlideFocusExample({ region }: { region?: DiagramRegion }) {
  return (
    <DiagramViewer
      source="graph TD; A-->B"
      svg={svg}
      graphicName="Example diagram"
      focusRegion={region}
      keyboardPan="shift-arrows"
    />
  )
}

export function AppZoomButton() {
  const binding = useDiagramAction("zoomIn")
  return (
    <button {...binding} className="app-zoom">
      <span aria-hidden="true">+</span>
    </button>
  )
}

export function ComposedExample() {
  return (
    <DiagramRoot source="graph TD; A-->B" svg={svg}>
      <DiagramToolbar>
        <DiagramActionButton action="source">Source</DiagramActionButton>
        <AppZoomButton />
        <DiagramZoom />
        <button type="button" onClick={() => window.dispatchEvent(new Event("app-action"))}>
          App action
        </button>
      </DiagramToolbar>
      <DiagramViewport />
      <DiagramSource />
      <DiagramStatus />
    </DiagramRoot>
  )
}

/** The host supplies node semantics/actions and inline/expanded touch-action CSS. */
export function SelectableNodeCameraExample(
  viewport: HTMLElement,
  stage: HTMLElement,
  node: SVGElement,
  isExpanded: () => boolean,
) {
  node.setAttribute("data-diagram-node", "")
  return createDiagramView(viewport, stage, { isExpanded })
}

/** The host owns viewport size and signals when its current diagram accepts input. */
export function HostSizedCameraExample(
  viewport: HTMLElement,
  stage: HTMLElement,
  isReady: () => boolean,
) {
  return createDiagramView(viewport, stage, {
    manageInlineHeight: false,
    resetMode: "native",
    focusMaxScale: 2,
    isInteractionEnabled: isReady,
    getKeyboardPan: () => "shift-arrows",
  })
}

/** The host renderer owns and finalizes children; ready signals completion. */
export function HostMountExample() {
  const stage = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const mount = stage.current
    if (!mount) return
    // Substitute a local renderer call here. Do not pass unsanitized author HTML.
    const child = document.createElement("div")
    child.innerHTML = svg
    mount.append(child)
    setReady(true)
    return () => child.remove() // Finalize the renderer here too.
  }, [])
  return <DiagramViewer source="host source" hostManaged stageRef={stage} ready={ready} />
}
