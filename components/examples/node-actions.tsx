"use client"

import { useId, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { PauseIcon, PencilIcon, PlayIcon, Trash2Icon } from "lucide-react"

import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { LinkButton } from "@/components/kit/link-button"
import { RowMenu } from "@/components/kit/row-menu"
import { toastUndo } from "@/components/kit/undo-toast"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"
import { useCommands } from "@/hooks/use-commands"
import { describeError } from "@/lib/api"
import { demoApi } from "@/lib/demo-api"
import type { NodeState } from "@/lib/demo-data"

/** Fired after a write from outside the list (an Undo on another page):
 *  the node list reloads. */
export const NODES_CHANGED = "demo:nodes-changed"
export const nodesChanged = () => window.dispatchEvent(new Event(NODES_CHANGED))

/** Drain or Resume, whichever applies to the node's state. */
export const resumes = (state: NodeState) =>
  state === "draining" || state === "maintenance"

/** Why Drain can't apply ("Down: nothing to drain"), or null when it can. */
export function drainBlocked(state: NodeState): string | null {
  if (state === "down") return "Down: nothing to drain"
  if (state === "provisioning") return "Still provisioning: nothing to drain"
  return null
}

/**
 * A detail page's actions: the client leaf of a server page. One primary
 * (Drain or Resume, whichever applies), Edit as a link, and the destructive
 * one in the ⋯ menu behind a type-to-confirm. The same verbs are page
 * commands in ⌘K.
 *
 * - Every write ends with an Undo toast that runs the inverse call (drain →
 *   resume, delete → restore), and the page reloads after it. Resume puts
 *   the node back as it was before its drain, and refuses once it is no
 *   longer draining (resumed or deleted by someone else meanwhile).
 * - The action is guarded inside (a ⌘K command can't send it twice), and the
 *   button is `aria-disabled` while it runs, so it keeps focus.
 * - Drain on a node with nothing to drain is disabled with the reason beside it.
 */
export function NodeActions({
  name,
  state,
}: {
  name: string
  state: NodeState
}) {
  const router = useRouter()
  const reasonId = useId()
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  const [deleting, setDeleting] = useState(false)
  const resume = resumes(state)
  const blocked = resume ? null : drainBlocked(state)

  async function act() {
    if (running.current || blocked) return
    running.current = true
    setBusy(true)
    try {
      if (resume) {
        await demoApi.resume(name)
        toast.add({ title: "Node resumed", description: name, type: "success" })
      } else {
        await demoApi.drain(name)
        toastUndo({
          title: "Drain started",
          description: name,
          type: "success",
          onUndo: async () => {
            await demoApi.resume(name)
            toast.add({
              title: "Drain undone",
              // Back as it was before the drain: a degraded node stays degraded.
              description: `${name} takes sessions again.`,
              type: "success",
            })
            nodesChanged()
            router.refresh()
          },
        })
      }
      router.refresh()
    } catch (error) {
      toast.add({
        title: resume ? "Couldn’t resume" : "Couldn’t drain",
        description: describeError(error),
        type: "error",
      })
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  const edit = `/demo/nodes/${encodeURIComponent(name)}/edit`
  useCommands([
    {
      id: "node:edit",
      label: `Edit ${name}`,
      group: "This node",
      icon: <PencilIcon aria-hidden />,
      href: edit,
    },
    ...(blocked
      ? []
      : [
          {
            id: "node:drain",
            label: resume ? `Resume ${name}` : `Drain ${name}`,
            group: "This node",
            icon: resume ? <PlayIcon aria-hidden /> : <PauseIcon aria-hidden />,
            run: act,
          },
        ]),
  ])

  return (
    <>
      {blocked ? (
        <span
          id={reasonId}
          className="self-center text-xs text-muted-foreground"
        >
          {blocked}
        </span>
      ) : null}
      <LinkButton href={edit} size="default">
        <PencilIcon data-icon="inline-start" aria-hidden />
        Edit
      </LinkButton>
      <Button
        onClick={act}
        // aria-disabled, not disabled: the button keeps focus while it runs
        // and when it turns into Resume.
        aria-disabled={busy || !!blocked || undefined}
        aria-busy={busy || undefined}
        aria-describedby={blocked ? reasonId : undefined}
      >
        {busy ? (
          <Spinner data-icon="inline-start" />
        ) : resume ? (
          <PlayIcon data-icon="inline-start" aria-hidden />
        ) : (
          <PauseIcon data-icon="inline-start" aria-hidden />
        )}
        {resume ? "Resume" : "Drain"}
      </Button>
      <RowMenu
        label={`More actions for ${name}`}
        size="icon"
        variant="outline"
        items={[
          {
            label: "Delete node",
            icon: Trash2Icon,
            destructive: "dialog",
            onSelect: () => setDeleting(true),
          },
        ]}
      />
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={`Delete ${name}?`}
        description="Its probes and history are deleted and its address is freed. A node that still holds sessions is refused: drain it first."
        action="Delete node"
        typeToConfirm={name}
        onConfirm={async () => {
          // Throws on a 409: ConfirmDialog shows the server's words and stays open.
          await demoApi.remove(name)
          toastUndo({
            title: "Node deleted",
            description: name,
            type: "success",
            onUndo: async () => {
              await demoApi.restore(name)
              toast.add({
                title: "Node restored",
                description: name,
                type: "success",
              })
              nodesChanged()
            },
          })
          router.push("/demo/nodes")
        }}
      />
    </>
  )
}
