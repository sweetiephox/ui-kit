import { PanelsTopLeftIcon } from "lucide-react"

import type { KitConfig } from "@/lib/kit-config"

export type { KitConfig } from "@/lib/kit-config"

/**
 * Who this project is (shape and field docs: lib/kit-config.ts). The kit's
 * components read it; edit it here, never the components.
 */
export const kitConfig: KitConfig = {
  productName: "ui-kit",
  description:
    "The approved theme, layouts and components for internal admin panels.",
  icon: PanelsTopLeftIcon,
  numbers: { locale: "en-US", groupSeparator: null },
  operatorHeader: "X-mTLS-Username",
}
