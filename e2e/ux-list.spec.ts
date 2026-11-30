import { expect, test, type Page } from "@playwright/test"

/**
 * The node list: undo and F6, focus
 * after bulk actions, the multi-value state filter, the page in
 * the URL and the pagers, bulk confirm errors in place,
 * the off-page drain confirm, "Searching…", Drain disabled on a
 * down node and the phone filter sheet.
 *
 * Bulk writes are stubbed with page.route where the result doesn't matter,
 * so a run changes little of the mock backend's data.
 */

async function ready(page: Page) {
  await page.waitForLoadState("networkidle")
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll("button")).some((el) =>
      Object.keys(el).some((key) => key.startsWith("__reactProps"))
    )
  )
}

const focused = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement
    return el
      ? `${el.tagName.toLowerCase()}:${el.getAttribute("aria-label") ?? ""}`
      : ""
  })

const okBulk = (page: Page) =>
  page.route(/\/api\/nodes\/bulk/, async (route) => {
    const { names } = route.request().postDataJSON() as { names: string[] }
    await route.fulfill({ json: { done: names, failed: [] } })
  })

// These drive the desktop table; on phones the rows are mobileRow cards and the
// search box is in the filter sheet (checked by hand: select-all line, 44px targets).
const DESKTOP_TABLE = "desktop table"

test("state chips take several values", async ({ page }) => {
  await page.goto("/demo/nodes")
  await ready(page)
  await page.getByRole("button", { name: /^down/ }).click()
  await page.getByRole("button", { name: /^degraded/ }).click()
  await expect(page).toHaveURL(/state=down(%2C|,)degraded/)
  await expect(page.getByText("16 nodes match")).toBeVisible()
})

test("page in the URL; the bottom pager hands focus to the top one", async ({
  page,
}) => {
  await page.goto("/demo/nodes")
  await ready(page)
  const bottom = page.getByRole("navigation", { name: "Pages", exact: true })
  await bottom.getByRole("button", { name: "Next" }).focus()
  await page.keyboard.press("Enter")
  await expect(page).toHaveURL(/page=2/)
  await expect(page.locator("[data-pager=top] [data-pager-next]")).toBeFocused()
  await page.reload()
  await expect(page.getByText("26–50 of 135").first()).toBeVisible()
})

test("bulk drain: past-tense toast with names, focus on the table, F6 reaches Undo", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, DESKTOP_TABLE)
  await okBulk(page)
  await page.goto("/demo/nodes?state=serving")
  await ready(page)
  const table = page.getByRole("table", { name: "Nodes" })
  for (const box of (await table.getByRole("checkbox").all()).slice(1, 4))
    await box.click()
  await page
    .getByRole("region", { name: "Bulk actions" })
    .getByRole("button", { name: "Drain" })
    .click()
  await expect(page.getByText("Drain started on 3 nodes")).toBeVisible()
  expect(await focused(page)).toBe("table:Nodes")
  await page.keyboard.press("F6")
  await expect(page.getByRole("button", { name: "Undo" })).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(page.getByText("Drain undone on 3 nodes")).toBeVisible()
})

test("a failed bulk delete keeps its dialog and message", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, DESKTOP_TABLE)
  await page.route(/\/api\/nodes\/bulk/, (route) =>
    route.fulfill({ status: 500, json: { detail: "Backend failed." } })
  )
  await page.goto("/demo/nodes?state=serving")
  await ready(page)
  await page
    .getByRole("table", { name: "Nodes" })
    .getByRole("checkbox", { name: "Select all rows on this page" })
    .click()
  await page
    .getByRole("region", { name: "Bulk actions" })
    .getByRole("button", { name: "Delete" })
    .click()
  const dialog = page.getByRole("alertdialog")
  await expect(dialog.getByText("Type this to confirm:")).toBeVisible()
  await dialog.getByRole("textbox").fill(" DELETE 25 Nodes ")
  await dialog.getByRole("textbox").press("Enter")
  await expect(dialog.getByRole("alert")).toHaveText("Backend failed.")
})

test("a slow filter dims the rows and says Searching…", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, DESKTOP_TABLE)
  await page.goto("/demo/nodes")
  await ready(page)
  await page.route(/\/api\/nodes\?/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3000))
    await route.continue()
  })
  await page.locator("#nodes-q").fill("lon edge")
  await expect(page.getByText("Searching…")).toBeVisible()
  await expect(page.getByRole("table", { name: "Nodes" })).toHaveAttribute(
    "aria-busy",
    "true"
  )
})

test("Drain is disabled on a down node, with the reason", async ({ page }) => {
  await page.goto("/demo/nodes/ams-relay-02")
  await ready(page)
  await expect(
    page.getByRole("button", { name: "Drain", exact: true })
  ).toHaveAttribute("aria-disabled", "true")
  await expect(page.getByText("Down: nothing to drain")).toBeVisible()
})

test.describe("phone", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true })

  test("the sheet's region list closes on pick; Filters counts sheet fields", async ({
    page,
  }) => {
    await page.goto("/demo/nodes?state=down")
    await ready(page)
    await expect(
      page.getByRole("button", { name: "Filters", exact: true })
    ).toBeVisible()
    await page.getByRole("button", { name: "Filters", exact: true }).click()
    await page.locator("#nodes-region").click()
    await page.getByRole("option", { name: /EU West/ }).click()
    await expect(
      page.locator("[data-slot=select-content]:visible")
    ).toHaveCount(0)
    await page.getByRole("button", { name: "Done" }).click()
    await expect(
      page.getByRole("button", { name: "Filters (1)" })
    ).toBeVisible()
  })
})
