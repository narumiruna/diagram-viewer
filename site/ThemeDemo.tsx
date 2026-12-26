import { type DiagramTheme, DiagramViewer } from "@narumitw/diagram-viewer"
import { useEffect, useRef, useState } from "react"
import { renderFlowchart } from "./flowchart"

const choices = [
  ["minimal", "Modern minimal"],
  ["drafting", "Architectural drafting"],
  ["gallery", "Modern gallery"],
  ["reading", "Soft reading"],
  ["studio", "Studio"],
] as const

interface Example {
  theme: DiagramTheme
  svg: string
  background: string
}

export function ThemeDemo({
  source,
  original,
  touch,
}: {
  source: string
  original: string
  touch: boolean
}) {
  const controls = useRef<HTMLFieldSetElement>(null)
  const [requested, setRequested] = useState<DiagramTheme>()
  const [shown, setShown] = useState<Example>()
  const [failed, setFailed] = useState(false)

  function select(theme: DiagramTheme) {
    setFailed(false)
    setRequested(theme)
  }

  // Only load Mermaid when the selector is nearby or someone picks a theme.
  useEffect(() => {
    if (requested) return
    if (!controls.current || typeof IntersectionObserver === "undefined") {
      setRequested("minimal")
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setRequested((current) => current ?? "minimal")
      },
      { rootMargin: "300px" },
    )
    observer.observe(controls.current)
    return () => observer.disconnect()
  }, [requested])

  useEffect(() => {
    if (!requested || requested === shown?.theme || failed) return
    const studio: Example = { theme: "studio", svg: original, background: "#ffffff" }
    if (requested === "studio") {
      setShown(studio)
      return
    }

    const controller = new AbortController()
    const renderSource = `${source}
  accTitle: Browser requests go to a cache, which connects to the API and storage
  class cache ndv-emphasis`
    renderFlowchart(renderSource, requested, controller.signal).then(
      (diagram) => {
        if (!controller.signal.aborted) setShown(diagram)
      },
      () => {
        if (controller.signal.aborted) return
        setShown((previous) => previous ?? studio)
        setFailed(true)
      },
    )
    return () => controller.abort()
  }, [requested, shown?.theme, failed, original, source])

  return (
    <>
      <fieldset ref={controls} aria-label="Diagram theme" className="theme-choices">
        {choices.map(([theme, name]) => (
          <button
            type="button"
            key={name}
            aria-pressed={(shown?.theme ?? "minimal") === theme}
            onClick={() => select(theme)}
          >
            {name}
          </button>
        ))}
      </fieldset>
      <DiagramViewer
        {...shown}
        source={source}
        graphicName="Request flow"
        typeLabel="Flowchart"
        filename="request-flow"
        buttonDisplay={touch ? "icon-and-text" : "icon"}
        ready={!!shown}
        refreshing={!!shown && !failed && requested !== shown.theme}
        renderError={failed ? "Could not load the theme. Try again." : undefined}
        retryRender={failed ? () => setFailed(false) : undefined}
      />
    </>
  )
}
