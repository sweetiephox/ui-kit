import { expect, test, type Page } from "@playwright/test"

/**
 * Forms: the leave guard's ways out,
 * leaving mid-save, Back after a save and the in-place Discard,
 * server errors no field shows, settings, the date
 * picker, the enrol checks and select keys.
 *
 * Saves are stubbed with page.route, so the mock backend's data is not
 * changed by a run.
 */

const NODE = "ams-edge-03"
const EDIT = `/demo/nodes/${NODE}/edit`

/** Hydrated: a control's React handlers are attached. */
async function ready(page: Page) {
  await page.waitForLoadState("networkidle")
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll("button")).some((el) =>
      Object.keys(el).some((key) => key.startsWith("__reactProps"))
    )
  )
}

/** Node page → its edit page by the Edit link (as an operator gets there). */
async function openEdit(page: Page) {
  await page.goto(`/demo/nodes/${NODE}`)
  await ready(page)
  await page.getByRole("link", { name: /^Edit/ }).first().click()
  await expect(page).toHaveURL(EDIT)
  await ready(page)
}

/** A change the saved note can't already hold. Returns the typed text. */
async function makeDirty(page: Page) {
  const text = `Changed by the e2e run ${Date.now()}.`
  await page.locator("#node-note").fill(text)
  await expect(page.getByText("1 unsaved change.").first()).toBeVisible()
  return text
}

async function discardAndCheck(page: Page, target: RegExp) {
  const dialog = page.getByRole("alertdialog")
  await expect(dialog).toBeVisible()
  await dialog.getByRole("button", { name: "Discard" }).click()
  await expect(page).toHaveURL(target)
  // Nothing pulls the page anywhere else afterwards.
  await page.waitForTimeout(1200)
  await expect(page).toHaveURL(target)
}

test.describe("leave guard: every way out lands on its target", () => {
  test.skip(({ isMobile }) => isMobile, "the sidebar is a sheet on phones")

  test("sidebar", async ({ page }) => {
    await openEdit(page)
    await makeDirty(page)
    await page.locator("[data-sidebar=menu-button][href='/demo/jobs']").click()
    await discardAndCheck(page, /\/demo\/jobs$/)
  })

  test("⌘K", async ({ page }) => {
    await openEdit(page)
    await makeDirty(page)
    await page.keyboard.press("ControlOrMeta+k")
    const palette = page.getByRole("dialog")
    await palette.getByRole("combobox").fill("Jobs")
    await palette.getByRole("option", { name: /^Jobs/ }).first().click()
    await discardAndCheck(page, /\/demo\/jobs$/)
  })

  test("breadcrumb", async ({ page }) => {
    await openEdit(page)
    await makeDirty(page)
    await page
      .getByRole("navigation", { name: "breadcrumb" })
      .getByRole("link", { name: "Nodes" })
      .click()
    await discardAndCheck(page, /\/demo\/nodes$/)
  })

  test("Back, stay, then the sidebar", async ({ page }) => {
    await openEdit(page)
    await makeDirty(page)
    await page.goBack()
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Cancel" })
      .click()
    await expect(page).toHaveURL(EDIT)
    await page.locator("[data-sidebar=menu-button][href='/demo/jobs']").click()
    await discardAndCheck(page, /\/demo\/jobs$/)
  })

  test("clean, dirty again, then the sidebar", async ({ page }) => {
    await openEdit(page)
    const note = page.locator("#node-note")
    const before = await note.inputValue()
    await makeDirty(page)
    await note.fill(before)
    await note.fill("Edited twice.")
    await page.locator("[data-sidebar=menu-button][href='/demo/jobs']").click()
    await discardAndCheck(page, /\/demo\/jobs$/)
  })
})

test.describe("saving an edit", () => {
  test.skip(({ isMobile }) => isMobile, "the sidebar is a sheet on phones")

  test("leaving mid-save asks, and the finished save stays put", async ({
    page,
  }) => {
    await page.route(`**/api/nodes/${NODE}`, async (route) => {
      if (route.request().method() !== "PUT") return route.continue()
      await new Promise((resolve) => setTimeout(resolve, 1500))
      await route.fulfill({ json: {} })
    })
    await openEdit(page)
    await makeDirty(page)
    await page.getByRole("button", { name: "Save node" }).click()
    await page.locator("[data-sidebar=menu-button][href='/demo/jobs']").click()
    const dialog = page.getByRole("alertdialog")
    await expect(dialog).toContainText("The save is still running")
    await dialog.getByRole("button", { name: "Discard" }).click()
    await expect(page).toHaveURL(/\/demo\/jobs$/)
    await page.waitForTimeout(2500)
    await expect(page).toHaveURL(/\/demo\/jobs$/)
  })

  test("one Back after a save leaves the record", async ({ page }) => {
    await page.route(`**/api/nodes/${NODE}`, (route) =>
      route.request().method() === "PUT"
        ? route.fulfill({ json: {} })
        : route.continue()
    )
    await page.goto("/demo/nodes")
    await ready(page)
    await page.goto(`/demo/nodes/${NODE}`)
    await ready(page)
    await page.getByRole("link", { name: /^Edit/ }).first().click()
    await expect(page).toHaveURL(EDIT)
    await ready(page)
    await makeDirty(page)
    await page.keyboard.press("ControlOrMeta+s")
    await expect(page).toHaveURL(new RegExp(`/demo/nodes/${NODE}$`))
    await page.waitForTimeout(500)
    await page.goBack()
    await expect(page).toHaveURL(/\/demo\/nodes$/)
  })

  test("Discard resets in place, Undo puts the edits back", async ({
    page,
  }) => {
    await openEdit(page)
    const note = page.locator("#node-note")
    const before = await note.inputValue()
    const typed = await makeDirty(page)
    await page.getByRole("button", { name: "Discard", exact: true }).click()
    await expect(page).toHaveURL(EDIT)
    await expect(note).toHaveValue(before)
    await expect(page.locator("[data-slot=form-bar-status]")).toBeFocused()
    await page.getByRole("button", { name: "Undo" }).click()
    await expect(note).toHaveValue(typed)
  })

  test("a 422 no field can show is listed in the bar", async ({ page }) => {
    await page.route(`**/api/nodes/${NODE}`, (route) =>
      route.request().method() === "PUT"
        ? route.fulfill({
            status: 422,
            json: {
              detail: [
                { loc: ["body", "tags", 0], msg: "Tags are lowercase." },
                { loc: ["body"], msg: "Edit conflict: someone saved first." },
              ],
            },
          })
        : route.continue()
    )
    await openEdit(page)
    await makeDirty(page)
    await page.getByRole("button", { name: "Save node" }).click()
    await expect(page.locator("#node-tags-hint")).toHaveText(
      "Tags are lowercase."
    )
    await expect(page.locator("#node-tags")).toBeFocused()
    await expect(
      page.locator("[data-slot=form-bar] [role=alert]")
    ).toContainText("Edit conflict: someone saved first.")
  })
})

test.describe("enrol", () => {
  test("the client checks the address and the site's region", async ({
    page,
  }) => {
    await page.goto("/demo/nodes/new")
    await ready(page)
    await page.locator("#node-name").fill("fra-edge-07")
    await expect(page.locator("#node-region")).toContainText("EU Central")
    await page.locator("#node-address").fill("10.20.300.1")
    await page.locator("#node-address").blur()
    await expect(page.locator("#node-address-hint")).toHaveText(
      "Four numbers from 0 to 255, separated by dots."
    )
  })

  test("a letter or ↓ opens a closed select, never changes it unseen", async ({
    page,
  }) => {
    await page.goto("/demo/nodes/new")
    await ready(page)
    const region = page.locator("#node-region")
    await region.focus()
    await page.keyboard.press("e")
    await expect(region).toHaveAttribute("aria-expanded", "true")
    await expect(region).toContainText("Pick a region")
    await page.keyboard.press("Escape")
    await region.focus()
    await page.keyboard.press("ArrowDown")
    await expect(region).toHaveAttribute("aria-expanded", "true")
  })
})

test.describe("settings", () => {
  const stubSave = (page: Page, status = 200, detail?: unknown) =>
    page.route("**/api/settings", (route) =>
      route.request().method() === "PUT"
        ? route.fulfill(
            status === 200 ? { json: {} } : { status, json: { detail } }
          )
        : route.continue()
    )

  test("Enter opens the review; save focuses the status", async ({ page }) => {
    await stubSave(page)
    await page.goto("/demo/settings")
    await ready(page)
    const field = page.locator("#setting-certWarnDays")
    await field.fill("20")
    await field.press("Enter")
    const dialog = page.getByRole("alertdialog")
    await expect(dialog).toContainText("20 days")
    await dialog.getByRole("button", { name: "Save settings" }).click()
    await expect(dialog).toBeHidden()
    await expect(page.locator("[data-slot=form-bar-status]")).toBeFocused()
  })

  test("⌘S opens the review", async ({ page }) => {
    await page.goto("/demo/settings")
    await ready(page)
    await page.locator("#setting-certWarnDays").fill("21")
    await page.keyboard.press("ControlOrMeta+s")
    await expect(page.getByRole("alertdialog")).toBeVisible()
  })

  test("errors keep the range and unit; a row resets to its default", async ({
    page,
  }) => {
    await page.goto("/demo/settings")
    await ready(page)
    const field = page.locator("#setting-certWarnDays")
    await field.fill("90")
    await expect(page.locator("#setting-certWarnDays-note")).toHaveText(
      "Out of range: 1–60 days · default 14"
    )
    await page
      .getByRole("button", { name: "Reset Warn before expiry to 14 days" })
      .click()
    await expect(field).toHaveValue("14")
    await expect(field).toBeFocused()
  })

  test("Discard offers Undo and focuses the status", async ({ page }) => {
    await page.goto("/demo/settings")
    await ready(page)
    const field = page.locator("#setting-certWarnDays")
    const before = await field.inputValue()
    await field.fill("22")
    await page.getByRole("button", { name: "Discard" }).click()
    await expect(field).toHaveValue(before)
    await expect(page.locator("[data-slot=form-bar-status]")).toBeFocused()
    await page.getByRole("button", { name: "Undo" }).click()
    await expect(field).toHaveValue("22")
  })

  test("a 422: rows and the bar, focus on the first invalid row", async ({
    page,
  }) => {
    // A rule only the server knows (the form checks the URL's shape itself).
    await stubSave(page, 422, [
      { loc: ["body", "alertWebhook"], msg: "This host refused a test post." },
      { loc: ["body"], msg: "Edit conflict: reload to see the new values." },
    ])
    await page.goto("/demo/settings")
    await ready(page)
    await page.locator("#setting-alertWebhook").fill("https://hooks.test/a")
    await page.getByRole("button", { name: "Review and save" }).click()
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Save settings" })
      .click()
    await expect(page.locator("#setting-alertWebhook")).toBeFocused()
    await expect(
      page.locator("[data-slot=form-bar] [role=alert]")
    ).toContainText("Edit conflict")
  })

  test("a webhook without https:// or a host is flagged before the review", async ({
    page,
  }) => {
    await page.goto("/demo/settings")
    await ready(page)
    const hook = page.locator("#setting-alertWebhook")
    for (const value of ["https://", "http://hooks.test/a"]) {
      await hook.fill(value)
      await expect(hook).toHaveAttribute("aria-invalid", "true")
    }
    await page.getByRole("button", { name: "Review and save" }).click()
    await expect(page.getByRole("alertdialog")).toHaveCount(0)
    await expect(hook).toBeFocused()
  })

  test("the save bar sits at the bottom, with touch-size buttons", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "phones only")
    await page.goto("/demo/settings")
    await ready(page)
    await page.locator("#setting-certWarnDays").fill("23")
    const bar = page.locator("[data-slot=form-bar]")
    const box = await bar.boundingBox()
    const viewport = page.viewportSize()
    expect(box && viewport && box.y + box.height).toBeGreaterThan(
      (viewport?.height ?? 0) - 2
    )
    const button = bar.getByRole("button", { name: "Review and save" })
    expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(40)
  })
})

test.describe("date picker by keyboard", () => {
  test("opens on the picked day; arrows and Enter pick", async ({ page }) => {
    await page.goto("/components/selects")
    await ready(page)
    const trigger = page.locator("button[aria-labelledby=due-label]")
    await trigger.focus()
    await page.keyboard.press("Enter")
    await expect(page.locator("[data-selected-single=true]")).toBeFocused()
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("Enter")
    await expect(trigger).toHaveText("19 Nov 2026")
  })

  test("a time that doesn't parse says so", async ({ page }) => {
    await page.goto("/components/selects")
    await ready(page)
    const time = page.getByLabel("From (UTC) time, HH:MM")
    await time.fill("25:61")
    await time.blur()
    await expect(time).toHaveValue("25:61")
    await expect(time).toHaveAttribute("aria-invalid", "true")
    await expect(page.getByText(/A time from 00:00 to 23:59/)).toBeVisible()
  })
})
