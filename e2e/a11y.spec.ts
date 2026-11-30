import AxeBuilder from "@axe-core/playwright"
import { expect, test } from "@playwright/test"

/**
 * Every docs route and every demo route (tests/showcase-coverage.test.ts
 * fails when a page exists that isn't listed here). Dynamic segments use a
 * real node; the 404 page is checked too.
 */
const DOCS = [
  "/",
  "/start",
  "/foundations/color",
  "/foundations/typography",
  "/foundations/layout",
  "/foundations/motion",
  "/foundations/icons",
  "/components/buttons",
  "/components/badges",
  "/components/inputs",
  "/components/selects",
  "/components/navigation",
  "/components/overlays",
  "/components/feedback",
  "/components/data-display",
  "/components/lists",
  "/components/tables",
  "/components/charts",
  "/patterns/list-page",
  "/patterns/detail-page",
  "/patterns/create-edit",
  "/patterns/settings",
  "/patterns/dashboard",
  "/patterns/states",
  "/patterns/data",
  "/patterns/scale",
  "/patterns/copy",
  "/patterns/access",
  "/layouts",
]

const DEMO = [
  "/demo",
  "/demo/nodes",
  "/demo/nodes?state=down",
  "/demo/nodes/new",
  "/demo/nodes/ams-edge-02",
  "/demo/nodes/ams-edge-02/edit",
  "/demo/nodes/does-not-exist",
  "/demo/jobs",
  "/demo/settings",
]

for (const path of [...DOCS, ...DEMO]) {
  for (const theme of ["light", "dark"] as const) {
    test(`${path} (${theme}): no page errors, no CSP violations, no serious axe violations`, async ({
      page,
    }) => {
      // The page-in fade would be caught half way and read as low contrast.
      // The theme follows the system until a reader picks one.
      await page.emulateMedia({ reducedMotion: "reduce", colorScheme: theme })
      // `npm run serve` is a production build with the nonce CSP (lib/csp.ts):
      // any inline script or style without the nonce shows up here.
      const blocked: string[] = []
      // An uncaught error, or one React reports (a hydration mismatch is
      // minified error #418 in production), fails the route too.
      const errors: string[] = []
      page.on("console", (message) => {
        if (/Content Security Policy/.test(message.text()))
          blocked.push(message.text())
        else if (
          message.type() === "error" &&
          /Minified React error|Hydration|hydrat/i.test(message.text())
        )
          errors.push(message.text())
      })
      page.on("pageerror", (error) => errors.push(error.message))
      await page.goto(path)
      await page.waitForLoadState("networkidle")
      expect(blocked, blocked.join("\n")).toEqual([])
      expect(errors, errors.join("\n")).toEqual([])
      // The examples' source too: a closed <details> is skipped by axe.
      await page
        .locator("details:not([open])")
        .evaluateAll((all) =>
          all.forEach((el) => ((el as HTMLDetailsElement).open = true))
        )
      const results = await new AxeBuilder({ page }).analyze()
      const serious = results.violations.filter((v) =>
        ["serious", "critical"].includes(v.impact ?? "")
      )
      expect(serious, JSON.stringify(serious, null, 2)).toEqual([])
    })
  }
}

test("a #hash link keeps the top bar on screen", async ({ page }) => {
  await page.goto("/patterns/list-page#bulk")
  const bar = page.locator("header").first()
  await expect(bar).toBeInViewport()
  const box = await bar.boundingBox()
  expect(box?.y).toBe(0)
})
