import { readFile } from "node:fs/promises"
import { devices, expect, type Locator, type Page, test } from "@playwright/test"
import { checkAccessibility } from "./accessibility"

const site = "http://127.0.0.1:4176/diagram-viewer/"

function comparisons(page: Page) {
  return page.getByRole("region", { name: "Compare settings", exact: true })
}

function example(page: Page, name: string) {
  return comparisons(page).getByRole("article", { name, exact: true })
}

function button(example: Locator, name: string) {
  return example.getByRole("button", { name, exact: true })
}

test("the built Pages site compares four settings on a real viewer", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  const errors: string[] = []
  const requests: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  page.on("requestfailed", (request) => errors.push(request.url()))
  page.on("response", (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`)
    if (response.url().startsWith("http")) requests.push(response.url())
  })
  await page.goto(site)
  const compare = comparisons(page)
  await expect(compare.getByRole("article")).toHaveCount(9)
  await expect(compare.locator(".ndv-root")).toHaveCount(9)
  await expect(compare.locator('.ndv-root[data-ndv-theme="minimal"]')).toHaveCount(9)
  await expect(compare.locator(".ndv-stage > svg")).toHaveCount(9)
  expect(
    new Set(
      await compare
        .locator(".ndv-stage")
        .evaluateAll((nodes) => nodes.map((node) => node.innerHTML)),
    ).size,
  ).toBe(1)

  const classic = example(page, "Classic")
  const grouped = example(page, "Grouped")
  const canvas = example(page, "Canvas")
  await expect(classic.locator(".ndv-stage > svg")).toBeInViewport({ ratio: 0.1 })
  const code = classic.getByText(/<DiagramViewer/)
  await expect(code).toBeHidden()
  await classic.getByText("View JSX").press("Enter")
  await expect(code).toContainText('toolbar="classic"')
  await expect(code).toBeVisible()
  await classic.getByText("View JSX").press("Enter")
  for (const article of await compare.getByRole("article").all()) {
    const name = await article.getByRole("heading").textContent()
    const region = article.getByRole("region", { name: name ?? "", exact: true })
    await expect(region).toHaveAccessibleDescription(
      "Use arrow keys to pan, plus or minus to zoom, and zero to fit.",
    )
  }
  await expect(compare.getByRole("region", { name: /^Interactive diagram/ })).toHaveCount(0)
  await expect(classic.locator("fieldset")).toHaveCount(1)
  await expect(grouped.locator(".ndv-control-group")).toHaveCount(3)
  await expect(canvas.getByRole("group", { name: "Diagram view controls" })).toBeVisible()
  expect(
    (await canvas.getByRole("group", { name: "Diagram view controls" }).boundingBox())?.y,
  ).toBeGreaterThan((await canvas.locator(".ndv-viewport").boundingBox())?.y ?? Infinity)

  const docked = example(page, "Docked")
  const floating = example(page, "Floating")
  await expect(docked.locator(".ndv-canvas-controls")).toHaveCSS("pointer-events", "auto")
  await expect(docked.locator(".ndv-canvas-controls")).toHaveCSS("border-top-style", "solid")
  await expect(floating.locator(".ndv-canvas-controls")).toHaveCSS("border-top-style", "none")
  await expect(floating.locator(".ndv-canvas-controls")).toHaveCSS("pointer-events", "none")
  expect((await floating.boundingBox())?.x).toBeGreaterThan(
    (await docked.boundingBox())?.x ?? Infinity,
  )
  await expect(page.locator(".wide-reference")).toBeHidden()

  await expect(button(example(page, "Icons"), "Zoom in")).toHaveText("")
  await expect(button(example(page, "Icons and text"), "Zoom in")).toHaveText("Zoom in")

  const off = example(page, "Overview off")
  const on = example(page, "Overview on")
  const toggle = button(on, "Overview")
  await expect(button(off, "Overview")).toHaveCount(0)
  await expect(toggle).toHaveAttribute("aria-expanded", "false")
  await toggle.click()
  const frame = on.locator(".ndv-overview-frame")
  await expect(frame).toBeVisible()
  const initialFrame = await frame.boundingBox()
  const offZoom = await off.locator("output").textContent()
  await button(on, "Zoom in").click()
  await button(on, "Zoom in").click()
  await expect
    .poll(async () => (await frame.boundingBox())?.width)
    .toBeLessThan(initialFrame?.width ?? 0)
  await expect(off.locator("output")).toHaveText(offZoom ?? "")

  await expect(page.locator('link[rel="stylesheet"]')).toHaveAttribute(
    "href",
    /^\/diagram-viewer\/assets\//,
  )
  expect(requests.some((url) => url.endsWith(".js"))).toBe(true)
  expect(requests.some((url) => url.endsWith(".css"))).toBe(true)
  expect(requests.filter((url) => !url.startsWith(site))).toEqual([])
  expect(errors).toEqual([])
})

test("live result handles keyboard, pan, source, fullscreen, and downloads", async ({ page }) => {
  await page.goto(site)
  await page.keyboard.press("Tab")
  const jump = page.getByRole("link", { name: "Compare settings" })
  await expect(jump).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(page).toHaveURL(`${site}#compare`)
  await page.keyboard.press("Tab")
  await expect(example(page, "Classic").locator("button:focus-visible")).toHaveCount(1)

  const canvas = example(page, "Canvas")
  const viewport = canvas.locator(".ndv-viewport")
  await button(canvas, "Fit to screen").click()
  const fit = await canvas.locator("output").textContent()
  await viewport.press("+")
  await viewport.press("+")
  await expect(canvas.locator("output")).not.toHaveText(fit ?? "")
  await viewport.scrollIntoViewIfNeeded()
  const stage = canvas.locator(".ndv-stage")
  const transform = await stage.evaluate((el) => el.style.transform)
  const bounds = await viewport.boundingBox()
  if (!bounds) throw new Error("Expected a visible canvas viewport")
  const x = bounds.x + bounds.width / 2
  const y = bounds.y + bounds.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 50, y, { steps: 5 })
  await page.mouse.up()
  await expect.poll(() => stage.evaluate((el) => el.style.transform)).not.toBe(transform)
  await button(canvas, "Fit to screen").click()
  await expect(canvas.locator("output")).toHaveText(fit ?? "")

  await button(canvas, "Show source").click()
  await expect(canvas.getByRole("region", { name: "Diagram source" })).toContainText("flowchart LR")
  await button(canvas, "Show diagram").click()
  await expect(viewport).toBeVisible()
  await button(canvas, "Fullscreen").click()
  await button(canvas, "Exit fullscreen").click()
  await expect(button(canvas, "Fullscreen")).toBeFocused()
  for (const format of ["SVG", "PNG"]) {
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      button(canvas, `Download ${format}`).click(),
    ])
    expect(download.suggestedFilename()).toMatch(new RegExp(`\\.${format.toLowerCase()}$`))
    expect(await download.failure()).toBeNull()
  }
})

const themes = [
  { id: "minimal", name: "Modern minimal", cache: [40, 52, 66], background: "#ffffff" },
  { id: "drafting", name: "Architectural drafting", cache: [226, 240, 253], background: "#fcfdff" },
  { id: "gallery", name: "Modern gallery", cache: [153, 69, 39], background: "#fcfaf5" },
  { id: "reading", name: "Soft reading", cache: [217, 237, 224], background: "#f6f9f4" },
  { id: "studio", name: "Studio", cache: [214, 234, 255], background: "#ffffff" },
] as const
type Theme = (typeof themes)[number]
const [minimal, ...variants] = themes

async function expectSelection(demo: Locator, theme: Theme) {
  const choices = demo.getByRole("group", { name: "Diagram theme" })
  await expect(button(choices, theme.name)).toHaveAttribute("aria-pressed", "true")
  await expect(choices.getByRole("button", { pressed: true })).toHaveCount(1)
  const viewer = demo.locator(".ndv-root")
  await expect(viewer).toHaveAttribute("data-ndv-theme", theme.id)
  await expect(viewer).toHaveAttribute("aria-busy", "false")
  await expect(viewer.locator(".ndv-stage > svg")).toBeVisible()
  await expect(button(viewer, "Overview")).toBeVisible()
}

test("Themes supports keyboard navigation and keeps the camera and Overview across switches", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 900 })
  await page.goto(site)
  await page.getByRole("link", { name: "Themes", exact: true }).press("Enter")
  await expect(page).toHaveURL(`${site}#themes`)
  const demo = page.locator("#theme-demo")
  await expect(demo.locator("h2#themes")).toBeFocused()
  await page.keyboard.press("Tab")
  const first = button(demo, minimal.name)
  await expect(first).toBeFocused()
  await expectSelection(demo, minimal)
  const stage = demo.locator(".ndv-stage")
  const initial = await stage.elementHandle()
  const original = await example(page, "Canvas").locator(".ndv-stage").innerHTML()
  await expect(stage.locator(".ndv-emphasis")).toHaveText("Cache")

  await button(demo, "Overview").click()
  const viewport = demo.getByRole("region", { name: "Interactive Request flow" })
  const frame = demo.locator(".ndv-overview-frame")
  const frameLeft = () => frame.evaluate((node) => parseFloat(node.style.left))
  for (let i = 0; i < 3; i++) await viewport.press("+")
  await expect.poll(frameLeft).toBeGreaterThan(0)
  const beforePan = await frameLeft()
  await viewport.press("ArrowRight")
  await expect.poll(frameLeft).toBeGreaterThan(beforePan)
  const zoom = demo.getByLabel("Current zoom")
  const pannedZoom = await zoom.innerText()
  await first.focus()
  for (const theme of variants) {
    await page.keyboard.press("Tab")
    await expect(button(demo, theme.name)).toBeFocused()
    await page.keyboard.press("Space")
    await expectSelection(demo, theme)
    if (theme.id === "studio") expect(await stage.innerHTML()).toBe(original)
    await expect(button(demo, "Overview")).toHaveAttribute("aria-expanded", "true")
    await expect(frame).toBeVisible()
    await expect.poll(frameLeft).toBeGreaterThan(beforePan)
    await expect(zoom).toHaveText(pannedZoom)
    expect(await stage.evaluate((node, start) => node === start, initial)).toBe(true)
  }
  await viewport.press("0")
  await expect(viewport).toHaveAttribute("data-diagram-cropped", "false")
  await expect.poll(frameLeft).toBeCloseTo(0)
  await button(demo, "Fullscreen").click()
  await expect(demo.locator(".ndv-root:fullscreen")).toBeVisible()
  await expect(frame).toBeVisible()
  await button(demo, "Exit fullscreen").click()
  await expect(button(demo, "Fullscreen")).toBeFocused()
  await first.press("Enter")
  await expectSelection(demo, minimal)
  await expect(stage.locator(".ndv-emphasis")).toHaveText("Cache")
  expect(await stage.evaluate((node, start) => node === start, initial)).toBe(true)
  await initial.dispose()
})

async function download(demo: Locator, format: "SVG" | "PNG") {
  const pending = demo.page().waitForEvent("download")
  await button(demo, `Download ${format}`).click()
  const file = await pending
  expect(file.suggestedFilename()).toBe(`request-flow.${format.toLowerCase()}`)
  return readFile(await file.path())
}

async function inspectImages(
  thumbnail: HTMLImageElement,
  { svg, png, theme }: { svg: string; png: string; theme: Theme },
) {
  const live = thumbnail.closest(".ndv-root")?.querySelector<SVGSVGElement>(".ndv-stage > svg")
  const exported = new DOMParser().parseFromString(svg, "text/html").querySelector("svg")
  if (!live || !exported) throw new Error("Missing live or exported SVG")
  const sameDiagram = live.isEqualNode(exported)
  const canvas = document.createElement("canvas")
  canvas.width = Math.floor(live.viewBox.baseVal.width)
  canvas.height = Math.floor(live.viewBox.baseVal.height)
  const context = canvas.getContext("2d", { willReadFrequently: true })
  if (!context) throw new Error("Missing canvas context")
  const { width, height } = canvas
  // Decode SVGs as images: no page styles, fonts or marker definitions can leak in.
  const load = async (url: string) => {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  }
  const loadSvg = (source: string) => load(`data:image/svg+xml,${encodeURIComponent(source)}`)
  const raster = (image: HTMLImageElement, background = "transparent") => {
    context.clearRect(0, 0, width, height)
    context.fillStyle = background
    context.fillRect(0, 0, width, height)
    context.drawImage(image, 0, 0, width, height)
    return context.getImageData(0, 0, width, height).data
  }
  // Allow small rounding differences when compositing antialiased edges.
  const differences = (a: Uint8ClampedArray, b: Uint8ClampedArray) =>
    a.reduce((count, value, i) => count + Number(Math.abs(value - (b[i] ?? 0)) > 24), 0)
  const diagram = await loadSvg(svg)
  const bitmap = await load(`data:image/png;base64,${png}`)
  await thumbnail.decode()
  const pixels = raster(diagram)
  const expectedPng = raster(diagram, theme.background)
  const actualPng = raster(bitmap)
  const [r, g, b] = theme.cache
  let cachePixels = 0
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i] === r && pixels[i + 1] === g && pixels[i + 2] === b) cachePixels++
  }
  // Compare the rendered pixels with and without Mermaid 13's inline arrowheads.
  for (const marker of exported.querySelectorAll(".flowchart-link .marker")) marker.remove()
  const withoutArrows = await loadSvg(new XMLSerializer().serializeToString(exported))
  return {
    sameDiagram,
    cachePixels,
    transparent: pixels[3] === 0,
    arrowDifference: differences(pixels, raster(withoutArrows)),
    overviewDifference: differences(pixels, raster(thumbnail)),
    pngDifference: differences(expectedPng, actualPng),
    pngCorner: Array.from(actualPng.slice(0, 4)),
    fullSize: bitmap.naturalWidth === width && bitmap.naturalHeight === height,
  }
}

async function expectOutputs(demo: Locator, theme: Theme) {
  const svg = (await download(demo, "SVG")).toString()
  const png = await download(demo, "PNG")
  expect(png.toString("ascii", 1, 4)).toBe("PNG")
  if (theme.id === "studio") {
    expect(svg).toBe(await readFile(new URL("../site/diagram.svg", import.meta.url), "utf8"))
  } else {
    const flow = demo.locator(".ndv-stage > svg")
    await expect(flow.locator(".node text")).toHaveText(["Browser", "Cache", "API", "Storage"])
    await expect(flow.locator(".node.ndv-emphasis")).toHaveText("Cache")
    await expect(flow).toHaveAccessibleName(
      "Browser requests go to a cache, which connects to the API and storage",
    )
    await expect(flow.locator(".ndv-emphasis rect")).toHaveCSS(
      "fill",
      `rgb(${theme.cache.join(", ")})`,
    )
    const edges = flow.locator(".flowchart-link:has(path.marker)")
    expect(
      await edges.evaluateAll((paths) => paths.map((path) => path.getAttribute("data-id")).sort()),
    ).toEqual(["L_browser_cache_0", "L_cache_api_0", "L_cache_storage_0"])
  }

  const image = demo.locator(".ndv-overview-image img")
  await expect(image).toBeVisible()
  const result = await image.evaluate(inspectImages, { svg, png: png.toString("base64"), theme })
  expect(result).toMatchObject({ sameDiagram: true, transparent: true, fullSize: true })
  expect(result.cachePixels).toBeGreaterThan(1000)
  if (theme.id !== "studio") expect(result.arrowDifference).toBeGreaterThan(20)
  expect(result.overviewDifference).toBe(0)
  expect(result.pngCorner).toEqual([...Buffer.from(theme.background.slice(1), "hex"), 255])
  expect(result.pngDifference).toBe(0)
}

test("Themes keeps source and copy unchanged and matches Overview and downloads to each diagram", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  await page.goto(`${site}#themes`)
  const demo = page.locator("#theme-demo")
  const source = await example(page, "Canvas").locator(".ndv-source code").textContent()
  expect(source).not.toContain("ndv-emphasis")
  expect(source).not.toContain("accTitle")
  await expectSelection(demo, minimal)
  await button(demo, "Overview").click()
  for (const theme of [...variants, minimal]) {
    await test.step(theme.name, async () => {
      await button(demo, theme.name).click()
      await expectSelection(demo, theme)
      await expectOutputs(demo, theme)
      await button(demo, "Show source").click()
      const shown = demo.getByRole("region", { name: "Diagram source" })
      await expect(shown).toBeVisible()
      expect(await shown.textContent()).toBe(source)
      await page.evaluate(() => navigator.clipboard.writeText(""))
      await button(demo, "Copy source").click()
      await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(source)
      await button(demo, "Show Flowchart").click()
      await expect(demo.locator(".ndv-overview-frame")).toBeVisible()
    })
  }
})

for (const width of [320, 390, 768, 1024, 1360]) {
  test(`Themes fits at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 })
    await page.goto(`${site}#themes`)
    const demo = page.locator("#theme-demo")
    for (const theme of themes) {
      if (theme.id !== "minimal") await button(demo, theme.name).click()
      await expectSelection(demo, theme)
      await page.mouse.move(0, 0)
      await expect(demo.locator(".ndv-viewport")).toHaveAttribute("data-diagram-cropped", "false")
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      if (width === 1360) await checkAccessibility(page, "#theme-demo")
      await demo.screenshot({
        path: testInfo.outputPath(`themes-${width}-${theme.id}.png`),
        animations: "disabled",
      })
    }
  })
}

test("intermediate and narrow screens keep live results readable", async ({ page }) => {
  await page.setViewportSize({ width: 880, height: 900 })
  await page.goto(site)
  const docked = example(page, "Docked")
  const floating = example(page, "Floating")
  await expect(floating.locator(".ndv-canvas-controls")).toHaveCSS("pointer-events", "none")
  expect((await floating.boundingBox())?.x).toBe((await docked.boundingBox())?.x)
  await expect(page.locator(".wide-reference")).toBeHidden()

  await page.setViewportSize({ width: 320, height: 800 })
  await expect(floating.locator(".ndv-canvas-controls")).toHaveCSS("pointer-events", "auto")
  const reference = page.getByRole("img", { name: /Wide viewers show Docked/ })
  await reference.scrollIntoViewIfNeeded()
  await expect(reference).toBeVisible()
  await expect
    .poll(() => reference.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBe(656)
  expect((await floating.boundingBox())?.y).toBeGreaterThan(
    (await docked.boundingBox())?.y ?? Infinity,
  )
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test("section links work by keyboard and on direct load", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await page.goto(site)
  await page.getByRole("link", { name: "Install", exact: true }).press("Enter")
  await expect(page).toHaveURL(`${site}#install`)
  const install = page.getByRole("heading", { name: "Use it in your app" })
  await expect(install).toBeInViewport()
  await expect(install).toBeFocused()

  const sections = {
    toolbar: "Toolbar layout",
    "canvas-controls": "Canvas control placement",
    "button-display": "Button labels",
    overview: "Overview map",
    themes: "Themes",
    install: "Use it in your app",
  }
  for (const [id, name] of Object.entries(sections)) {
    await page.goto("about:blank")
    await page.goto(`${site}#${id}`)
    await expect(comparisons(page).getByRole("article")).toHaveCount(9)
    await expect(page.getByRole("heading", { name, exact: true })).toBeInViewport()
  }
})

test("tooltips fit at the screen edge, remain hoverable, and dismiss on Escape", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto(site)
  const classic = example(page, "Classic")
  const trigger = button(classic, "Download PNG")
  const tooltip = classic.getByRole("tooltip", { name: "Download PNG" })
  await trigger.hover()
  await expect(tooltip).toBeVisible()
  const bounds = await tooltip.boundingBox()
  if (!bounds) throw new Error("Expected a tooltip")
  expect(bounds.x).toBeGreaterThanOrEqual(0)
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(320)
  expect(bounds.y).toBeGreaterThanOrEqual(0)
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(720)
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2, { steps: 8 })
  await expect(tooltip).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(tooltip).toHaveCount(0)
  await trigger.focus()
  await expect(tooltip).toBeVisible()
  await page.mouse.move(0, 0)
  await expect(tooltip).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(tooltip).toHaveCount(0)
  await expect(trigger).toBeFocused()
})

test("touch demos show action labels before activation", async ({ browser }) => {
  const page = await browser.newPage(devices["iPhone 13"])
  try {
    await page.goto(site)
    const classic = example(page, "Classic")
    await expect(classic.locator(".ndv-stage > svg")).toBeInViewport({ ratio: 0.1 })
    const icons = example(page, "Icons")
    const zoom = button(icons, "Zoom in")
    await expect(zoom).toHaveText("Zoom in")
    await expect(icons.getByText(/shows labels on touch screens/)).toBeVisible()
    const previousZoom = await icons.locator("output").textContent()
    await zoom.tap()
    await expect(icons.locator("output")).not.toHaveText(previousZoom ?? "")
    await expect(icons.getByRole("tooltip")).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  } finally {
    await page.close()
  }
})

test("the HTML introduction and documentation work without JavaScript", async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false })
  try {
    await page.goto(site)
    await expect(page.getByRole("heading", { name: "Diagram Viewer", exact: true })).toBeVisible()
    await expect(page.locator("noscript p")).toHaveText(
      "Enable JavaScript to use the interactive examples.",
    )
    await expect(page.getByText("Main branch preview", { exact: false }).first()).toBeVisible()
    await expect(page.getByText(/latest stable release/)).toBeVisible()
    await expect(page.getByRole("link", { name: "release notes" })).toHaveAttribute(
      "href",
      "https://github.com/narumiruna/diagram-viewer/blob/main/CHANGELOG.md",
    )
    await expect(page.getByText("npm install @narumitw/diagram-viewer")).toBeVisible()
    await expect(page.getByRole("link", { name: "Full documentation" })).toHaveAttribute(
      "href",
      "https://github.com/narumiruna/diagram-viewer#readme",
    )
  } finally {
    await page.close()
  }
})
