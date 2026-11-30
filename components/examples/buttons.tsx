import {
  ChevronRightIcon,
  PlayIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
} from "lucide-react"

import { CopyButton } from "@/components/kit/copy-button"
import { LinkButton } from "@/components/kit/link-button"
import { Button } from "@/components/ui/button"
import { ButtonGroup } from "@/components/ui/button-group"
import { Spinner } from "@/components/ui/spinner"

export function ButtonsExample() {
  return (
    <div className="grid gap-4">
      {/* Variants: one default per view, for its main action. */}
      <div className="flex flex-wrap items-center gap-2">
        <Button>
          <PlusIcon data-icon="inline-start" aria-hidden />
          Enrol node
        </Button>
        <Button variant="outline">
          <RefreshCwIcon data-icon="inline-start" aria-hidden />
          Refresh
        </Button>
        {/* Ghost: icon buttons in rows and toolbars. */}
        <Button variant="ghost" size="icon" aria-label="Delete pool">
          <Trash2Icon aria-hidden />
        </Button>
        {/* Destructive: only the confirm button of a ConfirmDialog (and
            destructive menu items). No secondary variant. */}
        <Button variant="destructive">Delete pool</Button>
      </div>
      {/* Sizes: h-8 default, h-7 sm in rows and toolbars, h-6 xs in dense spots. */}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline">Default</Button>
        <Button variant="outline" size="sm">
          Small
        </Button>
        <Button variant="outline" size="xs">
          Extra small
        </Button>
        <Button variant="outline" size="icon" aria-label="Probe now">
          <PlayIcon aria-hidden />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label="Refresh">
          <RefreshCwIcon aria-hidden />
        </Button>
      </div>
      {/* States and companions. */}
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled>
          <Spinner data-icon="inline-start" />
          Saving…
        </Button>
        <ButtonGroup>
          <Button variant="outline">Drain</Button>
          <Button variant="outline">Resume</Button>
          <Button variant="outline">Restart</Button>
        </ButtonGroup>
        <LinkButton href="/demo/nodes">
          All nodes
          <ChevronRightIcon data-icon="inline-end" aria-hidden />
        </LinkButton>
        <span className="inline-flex items-center gap-1 font-mono text-xs">
          10.20.4.17
          <CopyButton value="10.20.4.17" label="address" size="icon-xs" />
        </span>
      </div>
    </div>
  )
}
