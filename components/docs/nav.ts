import type { NavGroup } from "@/components/kit/app-shell"

/** The showcase's sidebar; tests/showcase-coverage.test.ts checks every href has a page. */
export const DOCS_NAV: NavGroup[] = [
  {
    label: "Start",
    items: [
      { href: "/", label: "Overview" },
      { href: "/start", label: "New panel checklist" },
    ],
  },
  {
    label: "Foundations",
    items: [
      { href: "/foundations/color", label: "Color" },
      { href: "/foundations/typography", label: "Typography" },
      { href: "/foundations/layout", label: "Layout and shape" },
      { href: "/foundations/motion", label: "Motion" },
      { href: "/foundations/icons", label: "Icons" },
    ],
  },
  {
    label: "Components",
    items: [
      { href: "/components/buttons", label: "Buttons" },
      { href: "/components/badges", label: "Badges" },
      { href: "/components/inputs", label: "Inputs" },
      { href: "/components/selects", label: "Selects and pickers" },
      { href: "/components/navigation", label: "Navigation" },
      { href: "/components/overlays", label: "Overlays" },
      { href: "/components/feedback", label: "Feedback" },
      { href: "/components/data-display", label: "Data display" },
      { href: "/components/lists", label: "Lists" },
      { href: "/components/tables", label: "Tables" },
      { href: "/components/charts", label: "Charts" },
    ],
  },
  {
    label: "Patterns",
    items: [
      { href: "/patterns/list-page", label: "List page" },
      { href: "/patterns/detail-page", label: "Detail page" },
      { href: "/patterns/create-edit", label: "Create and edit" },
      { href: "/patterns/settings", label: "Settings" },
      { href: "/patterns/dashboard", label: "Dashboard" },
      { href: "/patterns/states", label: "States" },
      { href: "/patterns/data", label: "Data and polling" },
      { href: "/patterns/scale", label: "Scale" },
      { href: "/patterns/copy", label: "Copy" },
      { href: "/patterns/access", label: "Access" },
    ],
  },
  {
    label: "Layouts",
    items: [{ href: "/layouts", label: "Screens" }],
  },
]
