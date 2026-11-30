import type { ItemsQuery } from "../../../lib/items-api"
import { itemsPage } from "../../../lib/items-stub"

/**
 * A stub backend to develop against before the real one exists:
 *
 *   BACKEND_URL=http://127.0.0.1:3000/mock-backend npm run dev
 *
 * A production build answers 404, so a deployed panel never serves it.
 * Delete this folder once BACKEND_URL points at the real backend.
 */
type Context = { params: Promise<{ path: string[] }> }

export async function GET(request: Request, { params }: Context) {
  if (process.env.NODE_ENV === "production")
    return Response.json({ detail: "Not Found" }, { status: 404 })
  const [resource] = (await params).path
  if (resource === "items") {
    const search = Object.fromEntries(new URL(request.url).searchParams)
    return Response.json(itemsPage(search as ItemsQuery))
  }
  return Response.json({ detail: "Not Found" }, { status: 404 })
}
