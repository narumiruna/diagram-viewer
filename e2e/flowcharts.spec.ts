import { expect, test } from "@playwright/test"

test("concurrent themes preserve explicit styles, labels, shapes and arrow colors", async ({
  page,
}) => {
  await page.goto("/flowcharts.html")
  const diagrams = page.locator("section > svg")
  await expect(diagrams).toHaveCount(5)
  for (const [theme, { stroke, radius }] of Object.entries({
    minimal: { stroke: "rgb(86, 102, 119)", radius: "12px" },
    drafting: { stroke: "rgb(36, 91, 139)", radius: "0px" },
    gallery: { stroke: "rgb(133, 81, 52)", radius: "1px" },
    reading: { stroke: "rgb(70, 115, 94)", radius: "30px" },
    studio: { stroke: "rgb(72, 102, 133)", radius: "10px" },
  })) {
    const svg = page.locator(`#${theme} > svg`)
    await expect(svg.locator(".node")).toHaveCount(4)
    await expect(svg.locator(".ndv-emphasis")).toHaveCount(0)
    await expect(svg.locator(".custom rect")).toHaveCSS("rx", radius)
    await expect(svg.locator(".custom rect")).toHaveCSS("fill", "rgb(255, 245, 51)")
    await expect(svg.locator(".custom text")).toHaveCSS("fill", "rgb(35, 69, 103)")
    await expect(svg.locator(".node polygon")).toHaveCount(1)
    const long = svg.locator(".node").filter({ hasText: "shipping" })
    await expect(long.locator("rect")).toHaveCSS("stroke", "rgb(255, 0, 0)")
    expect((await long.textContent())?.replace(/\s/g, "")).toBe(
      "Amuchlongershippingdestinationlabel",
    )
    await expect(svg.locator(".edgeLabel text")).toHaveText(["Yes", "No"])
    const edges = svg.locator(".flowchart-link")
    await expect(edges).toHaveCount(3)
    for (const [index, color] of ["rgb(119, 34, 153)", stroke, stroke].entries()) {
      const edge = edges.nth(index)
      await expect(edge.locator("path:not(.marker)")).toHaveCSS("stroke", color)
      await expect(edge.locator("path.marker")).toHaveCSS("fill", color)
    }
  }
})
