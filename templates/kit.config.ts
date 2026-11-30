import { PanelsTopLeftIcon } from "lucide-react"

import type { KitConfig } from "@/lib/kit-config"

export type { KitConfig } from "@/lib/kit-config"

/**
 * Who this panel is (field docs: lib/kit-config.ts). Written by the kit's
 * bin/new-panel; edit it here, never the kit's components.
 */
export const kitConfig: KitConfig = {
  productName: "<name>",
  description: "<name>: admin panel.",
  icon: PanelsTopLeftIcon, // pick the panel's own mark
  numbers: { locale: "en-US", groupSeparator: null },
  operatorHeader: "X-mTLS-Username",
}
