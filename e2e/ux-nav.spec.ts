import { expect, test, type Page } from "@playwright/test"

/**
 * Getting around: the trail keeps filters, Back
 * focuses the row opened, ⌘K finds entities and docs sections, `/` opens
 * the palette where there is no list search, and the icon rail keeps the
 * badge as a dot with a labelled tooltip.
 */
const mod = process.platform === "darwin" ? "Meta" : "Control"

/** ⌘K, retried until the page has hydrated and the palette is open. */
async function openPalette(page: Page) {
  await expect(async () => {
    if (!(await page.getByRole("dialog").isVisible()))
      await page.keyboard.press(`${mod}+k`)
    await expect(page.locator("[cmdk-input]")).toBeFocused({ timeout: 1000 })
  }).toPass()
}

test.describe("desktop", () => {
  test.skip(({ isMobile }) => isMobile, "keyboard and rail")

  test("Back to Nodes keeps chip, search, region and sort, and focuses the row", async ({
    page,
  }) => {
    await page.goto("/demo/nodes")
    await page.getByRole("button", { name: /^degraded/ }).click()
    // The region options are enabled from the current facets: wait for the
    // filtered answer, then for it to replace the loading UI (which plays at
    // least 500ms), before choosing one.
    const filtered = page.waitForResponse(
      (r) => r.url().includes("/nodes?") && r.url().includes("q=e")
    )
    await page.locator("#nodes-q").fill("e")
    await expect(page).toHaveURL(/q=e/)
    await filtered
    await expect(page.locator("[aria-busy=true]")).toHaveCount(0)
    await page.getByRole("combobox", { name: "Region" }).click()
    await page.locator("[role=option]:not([data-disabled])").first().click()
    await page.keyboard.press("Escape")
    await expect(page).toHaveURL(/region=/)
    const sorted = page.waitForResponse(
      (r) => r.url().includes("/nodes?") && r.url().includes("sort=-load")
    )
    await page.getByRole("button", { name: "Load", exact: true }).click()
    await expect(page).toHaveURL(/sort=-load/)
    await sorted
    // The sorted rows replace the previous ones once the loading UI has played.
    await expect(page.locator("[aria-busy=true]")).toHaveCount(0)
    await expect(page.locator("a[data-row-link]").first()).not.toHaveAttribute(
      "href",
      "/demo/nodes/ams-edge-01"
    )
    const listUrl = page.url()

    const row = page.locator("a[data-row-link]").first()
    const href = await row.getAttribute("href")
    await row.focus()
    await page.keyboard.press("Enter")
    await expect(page).toHaveURL(new RegExp(`${href}$`))
    const back = page
      .locator("#main")
      .getByRole("link", { name: "Back to Nodes" })
    await back.focus()
    await page.keyboard.press("Enter")
    await expect(page).toHaveURL(listUrl)
    await expect
      .poll(() =>
        page.evaluate(() => {
          const a = document.activeElement
          return a?.hasAttribute("data-row-link")
            ? a.getAttribute("href")
            : null
        })
      )
      .toBe(href)
  })

  test("⌘K finds a node by name and by pattern", async ({ page }) => {
    await page.goto("/demo/jobs")
    await openPalette(page)
    await page.keyboard.type("fra-edge-07")
    await expect(
      page.getByRole("option", { name: /^fra-edge-07/ })
    ).toBeVisible()
    await page.keyboard.press("Enter")
    await expect(page).toHaveURL(/\/demo\/nodes\/fra-edge-07$/)

    await openPalette(page)
    await page.keyboard.type("ams-*")
    await expect(
      page.getByRole("option", { name: /^ams-edge-01/ })
    ).toBeVisible()
    await page
      .getByRole("option", { name: /Search nodes for “ams-\*”/ })
      .click()
    await expect(page).toHaveURL(/\/demo\/nodes\?q=ams-\*/)
  })

  test("`/` opens the palette where there is no list search", async ({
    page,
  }) => {
    await page.goto("/demo/settings")
    await page.locator("#main h1").click()
    await expect(async () => {
      await page.keyboard.press("/")
      await expect(page.getByRole("dialog")).toBeVisible({ timeout: 1000 })
    }).toPass()
  })

  test("docs ⌘K finds kit names and sections, not demo commands", async ({
    page,
  }) => {
    await page.goto("/patterns/list-page")
    await openPalette(page)
    await expect(
      page.getByRole("option", { name: "Enrol a node" })
    ).toHaveCount(0)
    await page.keyboard.type("ListTable")
    await expect(
      page.getByRole("option", { name: "ListTable and Pager" })
    ).toBeVisible()
    await page.locator("[cmdk-input]").fill("usePoll")
    await expect(
      page.getByRole("option", { name: "usePoll and useLive" })
    ).toBeVisible()
  })

  test("the icon rail shows the badge as a dot, the count in the tooltip", async ({
    page,
  }) => {
    await page.goto("/demo")
    await expect(async () => {
      await page.keyboard.press(`${mod}+b`)
      await expect(page.locator("[data-slot=sidebar-menu-dot]")).toBeVisible({
        timeout: 1000,
      })
    }).toPass()
    await page.locator("a[href='/demo/nodes']").first().hover()
    await expect(page.getByText(/^Nodes · \d+ need attention$/)).toBeVisible()
  })
})
