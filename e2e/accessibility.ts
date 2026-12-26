import { expect, type Page } from "@playwright/test"
import axe from "axe-core"

export async function checkAccessibility(page: Page, selector: string) {
  await page.evaluate(axe.source)
  const violations = await page.evaluate(async (scope) => {
    const browserAxe = (window as unknown as { axe: typeof axe }).axe
    const result = await browserAxe.run(scope, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] },
    })
    return result.violations.map(({ id, nodes }) => ({
      id,
      targets: nodes.map(({ target }) => target),
    }))
  }, selector)
  expect(violations).toEqual([])
}
