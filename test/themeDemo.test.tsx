import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { expect, it, vi } from "vitest"
import { renderFlowchart } from "../site/flowchart"
import { ThemeDemo } from "../site/ThemeDemo"

const renderer = vi.hoisted(() => ({ initialize: vi.fn(), render: vi.fn() }))
vi.mock("mermaid", () => ({ default: renderer }))

function select(name: string) {
  fireEvent.click(screen.getByRole("button", { name }))
}

const source = "flowchart LR\n  cache[Cache]"
const original = '<svg viewBox="0 0 20 20"><text>Original</text></svg>'
const minimal = '<svg viewBox="0 0 20 20"><text>Minimal</text></svg>'
const reading = '<svg viewBox="0 0 20 20"><text>Reading</text></svg>'

it("serializes initialize + render even when two different viewers request work", async () => {
  const first = Promise.withResolvers<{ svg: string }>()
  renderer.render.mockReturnValueOnce(first.promise).mockResolvedValueOnce({ svg: reading })
  const signal = new AbortController().signal
  const a = renderFlowchart(source, "minimal", signal)
  const b = renderFlowchart(source, "reading", signal)
  await waitFor(() => expect(renderer.render).toHaveBeenCalledTimes(1))
  expect(renderer.initialize).toHaveBeenCalledTimes(1)
  first.resolve({ svg: original })
  expect(await a).toMatchObject({ theme: "minimal", svg: original, background: "#ffffff" })
  expect(await b).toMatchObject({ theme: "reading", svg: reading, background: "#f6f9f4" })
  expect(renderer.initialize).toHaveBeenCalledTimes(2)
  expect(renderer.render.mock.calls[0]?.[0]).not.toBe(renderer.render.mock.calls[1]?.[0])
})

it("does not replace Studio when the initial render finishes late", async () => {
  const slow = Promise.withResolvers<{ svg: string }>()
  renderer.render.mockReturnValueOnce(slow.promise)
  const { container } = render(<ThemeDemo source={source} original={original} touch={false} />)
  await waitFor(() => expect(renderer.render).toHaveBeenCalledTimes(1))
  select("Studio")
  await act(async () => slow.resolve({ svg: minimal }))
  expect(container.querySelector(".ndv-stage")).toHaveTextContent("Original")
  expect(container.querySelector(".ndv-root")).toHaveAttribute("data-ndv-theme", "studio")
})

it("falls back to Studio if the default render fails and retries Modern minimal", async () => {
  renderer.render.mockRejectedValueOnce(new Error("Failed")).mockResolvedValueOnce({ svg: minimal })
  const { container } = render(<ThemeDemo source={source} original={original} touch={false} />)
  expect(await screen.findByText(/Could not load the theme/)).toBeVisible()
  const root = container.querySelector(".ndv-root")
  expect(root).toHaveAttribute("data-ndv-theme", "studio")
  expect(root).toHaveTextContent("Original")
  select("Retry Flowchart")
  await waitFor(() => expect(root).toHaveAttribute("data-ndv-theme", "minimal"))
  expect(root).toHaveTextContent("Minimal")
})

it("retains the last complete theme through slow, superseded and failed requests, then retries", async () => {
  const slow = Promise.withResolvers<{ svg: string }>()
  renderer.render
    .mockResolvedValueOnce({ svg: minimal })
    .mockResolvedValueOnce({ svg: reading })
    .mockReturnValueOnce(slow.promise)
    .mockRejectedValueOnce(new Error("Render failed"))
    .mockResolvedValueOnce({ svg: '<svg viewBox="0 0 20 20"><text>Gallery</text></svg>' })
  const { container } = render(<ThemeDemo source={source} original={original} touch={false} />)
  const root = container.querySelector(".ndv-root")
  const stage = container.querySelector(".ndv-stage")
  await waitFor(() => expect(stage).toHaveTextContent("Minimal"))
  select("Soft reading")
  await waitFor(() => expect(root).toHaveAttribute("data-ndv-theme", "reading"))
  select("Modern minimal")
  await waitFor(() => expect(renderer.render).toHaveBeenCalledTimes(3))
  select("Architectural drafting")
  select("Modern gallery")
  expect(root).toHaveAttribute("aria-busy", "true")
  expect(stage).toHaveTextContent("Reading")
  await act(async () => slow.resolve({ svg: original }))
  expect(await screen.findByText(/Could not load the theme/)).toBeVisible()
  expect(root).toHaveAttribute("data-ndv-theme", "reading")
  expect(stage).toHaveTextContent("Reading")
  expect(renderer.render).toHaveBeenCalledTimes(4)
  select("Retry Flowchart")
  await waitFor(() => expect(root).toHaveAttribute("data-ndv-theme", "gallery"))
  expect(stage).toHaveTextContent("Gallery")
  expect(screen.queryByText(/Could not load the theme/)).toBeNull()
  select("Studio")
  expect(stage).toHaveTextContent("Original")
  expect(root).toHaveAttribute("data-ndv-theme", "studio")
})

it("drops queued work when a viewer unmounts", async () => {
  const { unmount } = render(<ThemeDemo source={source} original={original} touch={false} />)
  select("Soft reading")
  unmount()
  renderer.render.mockResolvedValueOnce({ svg: original })
  const next = await renderFlowchart(source, "minimal", new AbortController().signal)
  expect(next.svg).toBe(original)
  expect(renderer.initialize).toHaveBeenCalledTimes(1)
  expect(renderer.render).toHaveBeenCalledWith(expect.any(String), source)
})
