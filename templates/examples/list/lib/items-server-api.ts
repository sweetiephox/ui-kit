import "server-only"

import { backend } from "@/lib/server-api"

import { createItemsApi } from "./items-api"

/** The example list's API for Server Components: straight to BACKEND_URL. */
export const serverItemsApi = createItemsApi(backend)
