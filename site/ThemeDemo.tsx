import { type DiagramTheme, DiagramViewer } from "@narumitw/diagram-viewer"
import { useEffect, useRef, useState } from "react"
import { renderFlowchart } from "./flowchart"

const choices = [
  [undefined, "Original"],
  ["minimal", "Modern minimal"],
  ["drafting", "Architectural drafting"],
  ["gallery", "Modern gallery"],
  ["reading", "Soft reading"],
] as const

interface Example {
  theme?: DiagramTheme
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
  const [shown, setShown] = useState<Example>({ svg: original, background: "#ffffff" })
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState<DiagramTheme>()
  const current = useRef<AbortController | undefined>(undefined)
  useEffect(() => () => current.current?.abort(), [])

  async function select(theme?: DiagramTheme) {
    current.current?.abort()
    setFailed(undefined)
    if (theme === shown.theme || !theme) {
      if (!theme) setShown({ svg: original, background: "#ffffff" })
      setPending(false)
      return
    }

    const controller = new AbortController()
    current.current = controller
    setPending(true)
    try {
      // Both the diagram and its render-only emphasis are trusted site constants.
      const diagram = await renderFlowchart(
        `${source}\n  class cache ndv-emphasis`,
        theme,
        controller.signal,
      )
      if (!controller.signal.aborted) setShown(diagram)
    } catch {
      if (!controller.signal.aborted) setFailed(theme)
    } finally {
      if (!controller.signal.aborted) setPending(false)
    }
  }

  return (
    <>
      <fieldset aria-label="Diagram theme" className="theme-choices">
        {choices.map(([theme, name]) => (
          <button
            type="button"
            key={name}
            aria-pressed={shown.theme === theme}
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
        refreshing={pending}
        renderError={
          failed ? "Could not load the theme. The previous diagram is still available." : undefined
        }
        retryRender={failed ? () => select(failed) : undefined}
      />
    </>
  )
}
