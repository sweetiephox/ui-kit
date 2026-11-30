"use client"

import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"

/**
 * Toasts confirm a mutation or report its failure. The title repeats the
 * action’s verb; an error carries the server’s message as the description.
 */
export function ToastsExample() {
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="outline"
        onClick={() => toast.add({ title: "Settings saved", type: "success" })}
      >
        Success
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          toast.add({
            title: "Couldn’t drain ams-edge-04",
            description: "ams-edge-04 is already draining.",
            type: "error",
          })
        }
      >
        Error
      </Button>
      <Button
        variant="outline"
        onClick={() => {
          const id = toast.add({
            title: "Refreshing pool…",
            type: "loading",
            timeout: 0,
          })
          setTimeout(
            () =>
              toast.update(id, {
                title: "Pool refreshed",
                description: "184 proxies serving",
                type: "success",
                timeout: 4000,
              }),
            1500
          )
        }}
      >
        Loading → success
      </Button>
    </div>
  )
}
