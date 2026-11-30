import "server-only"

import { cache } from "react"

import { ApiError } from "@/lib/api"
import { createDemoApi } from "@/lib/demo-api"
import { backend } from "@/lib/server-api"

/** The demo's API for Server Components: the same surface, over `backend`. */
export const serverDemoApi = createDemoApi(backend)

/**
 * One node per request (metadata and the page share it), or null on a 404,
 * which the page turns into its not-found.tsx.
 */
export const getNode = cache(async (name: string) => {
  try {
    return await serverDemoApi.node(name)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
})
