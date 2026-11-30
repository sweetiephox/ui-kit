import { expect, test } from "@playwright/test"

/**
 * Optical centring in table rows (kit 3.0.5, DESIGN.md §10): letters and
 * inline boxes sit on the visible row's centre (the 43px above the rule).
 * Measured in the browser, since only a real layout has font metrics.
 */
test("row text and boxes sit on the row's centre", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "the desktop table")
  await page.goto("/demo/nodes")
  const table = page.getByRole("table", { name: "Nodes" })
  await expect(table.locator("tbody tr").first()).toBeVisible()
  const offsets = await table.evaluate((t: HTMLTableElement) => {
    const ctx = document.createElement("canvas").getContext("2d")!
    const row = t.tBodies[0].rows[0]
    const r = row.getBoundingClientRect()
    const mid = r.top + (r.height - 1) / 2
    const text: number[] = []
    const boxes: number[] = []
    for (const cell of Array.from(row.cells)) {
      const walk = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT)
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const el = n.parentElement!
        if (!n.textContent?.trim() || el.closest(".sr-only,[aria-hidden=true]"))
          continue
        if (el.closest(".inline-flex")) continue
        const cs = getComputedStyle(el)
        ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
        const m = ctx.measureText("x")
        const range = document.createRange()
        range.selectNodeContents(n)
        const rect = range.getClientRects()[0]
        const content = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent
        const baseline =
          rect.top + (rect.height - content) / 2 + m.fontBoundingBoxAscent
        text.push(baseline - m.actualBoundingBoxAscent / 2 - mid)
      }
      for (const box of Array.from(
        cell.querySelectorAll<HTMLElement>(
          "[data-slot=badge],[data-slot=tag],[data-slot=row-menu],[role=checkbox]"
        )
      )) {
        const b = box.getBoundingClientRect()
        boxes.push((b.top + b.bottom) / 2 - mid)
      }
    }
    return { text, boxes, height: r.height }
  })
  expect(offsets.height).toBe(44)
  expect(offsets.text.length).toBeGreaterThan(2)
  // Letters: within a pixel (the font-box centring left them ~2px low).
  for (const off of offsets.text) expect(Math.abs(off)).toBeLessThanOrEqual(1)
  for (const off of offsets.boxes)
    expect(Math.abs(off)).toBeLessThanOrEqual(0.5)
})
