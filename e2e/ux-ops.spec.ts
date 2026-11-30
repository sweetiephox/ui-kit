import { expect, test } from "@playwright/test"

// Operations UX: the probe strip by keyboard, a
// refresh that never lands and prefetch on intent. Prefetching
// runs only in a production build, which is what `npm run e2e` serves.

test("the probe strip is one Tab stop; arrows move and the readout follows", async ({
  page,
}) => {
  await page.goto("/demo/nodes/lon-edge-02")
  const group = page.getByRole("radiogroup", {
    name: "Handshake latency per probe",
  })
  const radios = group.getByRole("radio")
  await expect(radios.last()).toBeChecked()
  await radios.last().focus()
  await page.keyboard.press("ArrowLeft")
  await expect(radios.nth((await radios.count()) - 2)).toBeChecked()
  const name = await radios
    .nth((await radios.count()) - 2)
    .getAttribute("aria-label")
  // The readout under the strip shows the selected bar's label.
  await expect(
    group.locator("xpath=..").locator("span.truncate:visible")
  ).toHaveText(name ?? "")
  // Failed probes (no latency) are visible bars, not 0px.
  const failed = group.getByRole("radio", { name: /failed/ }).first()
  const height = await failed.evaluate(
    (input) => input.nextElementSibling?.getBoundingClientRect().height ?? 0
  )
  expect(height).toBeGreaterThan(40)
})

test("a refresh that never lands says so instead of 'updated 0s ago'", async ({
  page,
}) => {
  await page.clock.install()
  await page.goto("/demo")
  await expect(page.getByText(/updated \d+s ago/)).toBeVisible()
  // From now on the server never answers a refresh.
  await page.route("**/*", (route) =>
    route.request().headers()["rsc"] ? undefined : route.continue()
  )
  await page.clock.runFor(5_000)
  await page.getByRole("button", { name: "Refresh now" }).click()
  await page.clock.runFor(2_000)
  await expect(page.getByText(/updated [5-9]s ago/)).toBeVisible()
  await page.clock.runFor(20_000)
  await expect(page.getByText(/update failed · \d+s old/)).toBeVisible()
})

test("the overview's refresh doesn't re-prefetch every row it links to", async ({
  page,
}) => {
  await page.clock.install()
  await page.goto("/demo")
  await expect(page.getByText(/updated \d+s ago/)).toBeVisible()
  const prefetched: string[] = []
  page.on("request", (request) => {
    if (request.headers()["next-router-prefetch"])
      prefetched.push(new URL(request.url()).pathname)
  })
  await page.clock.runFor(31_000) // one 30 s refresh
  await page.waitForTimeout(1_500)
  expect(prefetched.filter((path) => /^\/demo\/nodes\/./.test(path))).toEqual(
    []
  )
  // Intent still prefetches: hover one attention row.
  await page.locator("[data-row-link][href^='/demo/nodes/']").first().hover()
  await expect
    .poll(() => prefetched.some((p) => /^\/demo\/nodes\/./.test(p)))
    .toBe(true)
})
