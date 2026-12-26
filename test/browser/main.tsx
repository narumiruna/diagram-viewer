import {
  DiagramActionButton,
  DiagramRoot,
  DiagramSource,
  DiagramStatus,
  DiagramToolbar,
  DiagramViewer,
  type DiagramViewerProps,
  DiagramViewport,
  DiagramZoom,
  useDiagramAction,
} from "@narumitw/diagram-viewer"
import "@narumitw/diagram-viewer/styles.css"
import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react"
import { createRoot } from "react-dom/client"
import embed, { type Result } from "vega-embed"
import { classSource, classSvg, sequenceSource, sequenceSvg } from "./fixtures"

const params = new URLSearchParams(location.search)
const dark = params.get("theme") === "dark"
const initialClass = params.get("kind") === "class"
const frames = ["minimal", "drafting", "gallery", "reading", "studio"] as const
const initialFrame = frames.find((name) => name === params.get("frame"))

// Only the public package stylesheet is loaded. Hosts can supply CSS variables
// without a theme provider or app stylesheet.
const theme = {
  "--ndv-background": dark ? "#17212f" : "#ffffff",
  "--ndv-foreground": dark ? "#edf2f7" : "#202124",
  "--ndv-border": dark ? "#71839a" : "#b9c4d3",
  "--ndv-control": dark ? "#33465d" : "#eef0f3",
  "--ndv-focus": dark ? "#9dc5ff" : "#1463d6",
} as CSSProperties

// A frame alone uses its own palette. An explicit light/dark host still overrides it.
function hostStyle(frame: DiagramViewerProps["theme"]) {
  return frame && !params.has("theme") ? undefined : theme
}

function AppZoomButton() {
  const binding = useDiagramAction("zoomIn")
  return (
    <button {...binding} className="ndv-control app-zoom">
      <span aria-hidden="true">⊕ </span>Zoom in
    </button>
  )
}

function LiveChart() {
  const stage = useRef<HTMLDivElement>(null)
  const chart = useRef<Result | undefined>(undefined)
  const [ready, setReady] = useState(false)
  const [version, setVersion] = useState(0)
  const [error, setError] = useState("")

  useEffect(() => {
    let disposed = false
    if (!stage.current) return
    void embed(
      stage.current,
      {
        $schema: "https://vega.github.io/schema/vega-lite/v6.json",
        description: "Local amount chart with a minimum amount filter",
        width: 420,
        height: 160,
        background: dark ? "#17212f" : "#ffffff",
        data: {
          values: [
            { category: "A", amount: 2 },
            { category: "B", amount: 5 },
          ],
        },
        params: [
          {
            name: "minimum",
            value: 0,
            bind: { input: "range", min: 0, max: 5, step: 1, name: "Minimum amount " },
          },
        ],
        transform: [{ filter: "datum.amount >= minimum" }],
        mark: "bar",
        encoding: {
          x: { field: "category", type: "nominal" },
          y: { field: "amount", type: "quantitative" },
          color: { value: dark ? "#9dc5ff" : "#285faa" },
        },
        config: {
          axis: {
            labelColor: dark ? "#edf2f7" : "#202124",
            titleColor: dark ? "#edf2f7" : "#202124",
          },
        },
      },
      { actions: false, renderer: "svg", defaultStyle: false },
    ).then(
      (result) => {
        if (disposed) return result.finalize()
        chart.current = result
        // Vega's visible binding text does not create a native label. This is
        // host accessibility work, not part of the diagram package.
        stage.current?.querySelector("input")?.setAttribute("aria-label", "Minimum amount")
        setReady(true)
      },
      (failure: unknown) => setError(String(failure)),
    )
    return () => {
      disposed = true
      chart.current?.finalize()
      chart.current = undefined
    }
  }, [])

  async function updateChart() {
    if (!chart.current) return
    await chart.current.view
      .data("source_0", [
        { category: "C", amount: 4 },
        { category: "D", amount: 3 },
      ])
      .runAsync()
    setVersion((previous) => previous + 1)
  }

  return (
    <section aria-labelledby="live-title">
      <h2 id="live-title">Host-managed live chart</h2>
      <button type="button" onClick={() => void updateChart()} disabled={!ready}>
        Update chart data
      </button>
      <DiagramViewer
        source={'{"mark":"bar","params":[{"name":"minimum","bind":{"input":"range"}}]}'}
        hostManaged
        overview={params.has("liveOverview") || undefined}
        stageRef={stage}
        ready={ready}
        renderError={error}
        contentVersion={version}
        theme={initialFrame}
        style={hostStyle(initialFrame)}
        className="live-viewer"
        graphicName="amount chart"
        typeLabel="chart"
      />
    </section>
  )
}

const slideSVG = `<svg viewBox="0 0 1000 500" xmlns="http://www.w3.org/2000/svg">
  <rect id="client-node" x="350" y="200" width="160" height="80" rx="8" fill="#9dc5ff"/>
  <text x="370" y="245">Client</text>
  <rect id="server-node" x="650" y="250" width="160" height="80" rx="8" fill="#9dc5ff"/>
  <text x="670" y="295">Server</text>
</svg>`

const slides = [
  { title: "Overview" },
  { title: "Client detail", region: { x: 340, y: 190, width: 180, height: 100 } },
  { title: "Server detail", region: { x: 640, y: 240, width: 180, height: 100 } },
]

function SlideDeck() {
  const [index, setIndex] = useState(0)

  const advance = useCallback((by: number) => {
    setIndex((current) => Math.min(slides.length - 1, Math.max(0, current + by)))
  }, [])

  useEffect(() => {
    function navigate(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.shiftKey ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      )
        return
      if (event.key === "ArrowRight") advance(1)
      if (event.key === "ArrowLeft") advance(-1)
    }
    document.addEventListener("keydown", navigate)
    return () => document.removeEventListener("keydown", navigate)
  }, [advance])

  const slide = slides[index]
  return (
    <main>
      <h1>{slide.title}</h1>
      <button type="button" onClick={() => advance(-1)} disabled={index === 0}>
        Previous slide
      </button>
      <button type="button" onClick={() => advance(1)} disabled={index === slides.length - 1}>
        Next slide
      </button>
      <DiagramViewer
        source="client -> server"
        svg={slideSVG}
        focusRegion={slide.region}
        keyboardPan="shift-arrows"
        graphicName="request diagram"
      />
    </main>
  )
}

const hostInk = `<svg viewBox="0 0 100 60">
  <path d="M5 10H95" stroke="currentColor"/>
  <path d="M5 20H95" style="stroke:var(--ndv-foreground)"/>
  <path d="M5 30H95" style="stroke:var(--ndv-background)"/>
  <path d="M5 40H95" style="stroke:var(--ndv-border)"/>
  <path d="M5 50H95" style="stroke:var(--ndv-control)"/>
  <path d="M5 55H95" style="stroke:var(--edge-ink)"/>
</svg>`

function PresetFixture() {
  const [frame, setFrame] = useState(initialFrame)
  const requestedToolbar = params.get("toolbar")
  const [toolbar, setToolbar] = useState<DiagramViewerProps["toolbar"]>(
    requestedToolbar === "classic" ||
      requestedToolbar === "grouped" ||
      requestedToolbar === "canvas"
      ? requestedToolbar
      : undefined,
  )
  const [content, setContent] = useState(params.has("missing") ? "missing" : "sequence")
  const [ready, setReady] = useState(!params.has("loading"))
  const [failed, setFailed] = useState(params.has("failed"))
  const [narrow, setNarrow] = useState(false)
  const [mounted, setMounted] = useState(true)
  const source = content === "class" ? classSource : sequenceSource
  // Move the viewBox origin but keep the artwork in the same place relative to it.
  const svg =
    failed || content === "missing"
      ? undefined
      : content === "class"
        ? classSvg(dark)
        : sequenceSvg(dark)
            .replace('viewBox="0 0 1100 500"', 'viewBox="-73 -41 1100 500"')
            .replace("<g fill=", '<g transform="translate(-73 -41)" fill=')
  const controls = params.get("controls")
  const display = params.get("display")
  const props = {
    toolbar,
    canvasControls: controls === "docked" || controls === "floating" ? controls : undefined,
    buttonDisplay: display === "icon" || display === "icon-and-text" ? display : undefined,
    overview: params.has("noOverview") ? false : params.has("overview") || undefined,
    source,
    svg: params.has("hostInk") ? hostInk : svg,
    ready,
    renderError: failed ? "Could not render the diagram." : undefined,
    retryRender: () => setFailed(false),
    theme: frame,
    style: params.has("hostInk")
      ? ({ color: "#b00020", "--edge-ink": "var(--ndv-foreground)" } as CSSProperties)
      : hostStyle(frame),
    className: "preset-viewer",
    graphicName: "document diagram",
    typeLabel: "sequence diagram",
    filename: "preset-document",
  } as const
  return (
    <main>
      <h1>Viewer presets</h1>
      <button type="button" onClick={() => setContent("class")}>
        Replace SVG
      </button>{" "}
      <button type="button" onClick={() => setReady(true)}>
        Finish loading
      </button>{" "}
      <button type="button" onClick={() => setNarrow((current) => !current)}>
        {narrow ? "Widen viewer" : "Narrow viewer"}
      </button>{" "}
      <button type="button" onClick={() => setMounted((current) => !current)}>
        {mounted ? "Unmount preset" : "Mount preset"}
      </button>{" "}
      {(["classic", "grouped", "canvas"] as const).map((name) => (
        <button type="button" key={name} onClick={() => setToolbar(name)}>
          Use {name} toolbar
        </button>
      ))}
      {params.has("frame") &&
        [...frames, undefined].map((name) => (
          <button type="button" key={name ?? "default"} onClick={() => setFrame(name)}>
            Use {name ?? "default"} frame
          </button>
        ))}
      <div style={{ width: narrow ? "min(100%, 360px)" : undefined }}>
        {mounted && <DiagramViewer {...props} />}
        {params.has("compare") && (
          <DiagramViewer
            {...props}
            toolbar="classic"
            canvasControls="floating"
            buttonDisplay="icon"
          />
        )}
      </div>
    </main>
  )
}

function App() {
  const [showClass, setShowClass] = useState(initialClass)
  const [mounted, setMounted] = useState(true)
  const [pinned, setPinned] = useState(false)
  const source = showClass ? classSource : sequenceSource
  const svg = showClass ? classSvg(dark) : sequenceSvg(dark)
  return (
    <main>
      <h1>Standalone diagram viewer</h1>
      <button type="button" onClick={() => setShowClass((previous) => !previous)}>
        Replace SVG
      </button>{" "}
      <button type="button" onClick={() => setMounted((previous) => !previous)}>
        {mounted ? "Unmount viewers" : "Mount viewers"}
      </button>
      {mounted && (
        <>
          <section aria-labelledby="default-title">
            <h2 id="default-title">Classic {showClass ? "class" : "sequence"} diagram</h2>
            <DiagramViewer
              source={source}
              svg={svg}
              style={theme}
              toolbar="classic"
              className="default-viewer"
              graphicName="document diagram"
              filename="standalone-document"
            />
          </section>
          <section aria-labelledby="custom-title">
            <h2 id="custom-title">Customized controls</h2>
            <DiagramRoot
              source={source}
              svg={svg}
              theme={initialFrame}
              style={
                {
                  ...hostStyle(initialFrame),
                  "--ndv-radius": "14px",
                  "--ndv-control": dark ? "#235847" : "#d8f4e7",
                } as CSSProperties
              }
              className="custom-viewer"
              graphicName="custom document diagram"
            >
              <DiagramToolbar aria-label="Custom diagram controls">
                <DiagramActionButton action="source" />
                <button
                  type="button"
                  className="ndv-control"
                  aria-pressed={pinned}
                  onClick={() => setPinned((previous) => !previous)}
                >
                  Pin diagram
                </button>
                <AppZoomButton />
                <DiagramZoom />
                <DiagramActionButton action="fit" className="app-fit">
                  <span aria-hidden="true">⤢</span>
                </DiagramActionButton>
                <DiagramActionButton action="fullscreen" />
              </DiagramToolbar>
              {params.has("wrapped") ? (
                <div className="viewport-wrapper">
                  <DiagramViewport />
                </div>
              ) : (
                <DiagramViewport />
              )}
              <DiagramSource />
              <DiagramStatus />
              {params.has("nested") && (
                <DiagramViewer
                  source={source}
                  svg={svg}
                  toolbar="classic"
                  theme="studio"
                  className="nested-viewer"
                />
              )}
            </DiagramRoot>
          </section>
          <LiveChart />
        </>
      )}
      <p>Local fixtures; no Morsel or Radix theme provider.</p>
    </main>
  )
}

const root = document.getElementById("root")
if (!root) throw new Error("Missing fixture root")
createRoot(root).render(
  params.has("focus") ? <SlideDeck /> : params.has("presets") ? <PresetFixture /> : <App />,
)
