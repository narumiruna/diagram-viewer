import { expect, test } from "@playwright/test"

test("concurrent themes preserve explicit styles, labels, shapes and private markers", async ({
  page,
}) => {
  await page.goto("/flowcharts.html")
  const diagrams = page.locator("section > svg")
  await expect(diagrams).toHaveCount(5)
  for (const [theme, stroke] of Object.entries({
    minimal: "rgb(86, 102, 119)",
    drafting: "rgb(36, 91, 139)",
    gallery: "rgb(133, 81, 52)",
    reading: "rgb(70, 115, 94)",
    studio: "rgb(72, 102, 133)",
  })) {
    const svg = page.locator(`#${theme} > svg`)
    await expect(svg.locator(".node")).toHaveCount(4)
    await expect(svg.locator(".ndv-emphasis")).toHaveCount(0)
    await expect(svg.locator(".custom .label-container")).toHaveCSS("fill", "rgb(255, 245, 51)")
    await expect(svg.locator(".custom text")).toHaveCSS("fill", "rgb(35, 69, 103)")
    await expect(svg.locator(".node polygon")).toHaveCount(1)
    const long = svg.locator(".node").filter({ hasText: "shipping" })
    await expect(long.locator(".label-container")).toHaveCSS("stroke", "rgb(255, 0, 0)")
    expect((await long.textContent())?.replace(/\s/g, "")).toBe(
      "Amuchlongershippingdestinationlabel",
    )
    await expect(svg.locator(".edgeLabel text")).toHaveText(["Yes", "No"])
    const paths = svg.locator(".flowchart-link")
    await expect(paths).toHaveCount(3)
    await expect(paths.first()).toHaveCSS("stroke", "rgb(119, 34, 153)")
    await expect(paths.last()).toHaveCSS("stroke", stroke)
    expect(
      await paths.evaluateAll((edges) =>
        edges.every((edge) => {
          const marker = edge.getAttribute("marker-end")?.match(/^url\(#(.+)\)$/)?.[1]
          return marker && edge.closest("svg")?.contains(document.getElementById(marker))
        }),
      ),
    ).toBe(true)
  }
})
