import { ListIcon, MapPinIcon, ServerIcon } from "lucide-react"

import { EntityChip, defineEntities } from "@/components/kit/entity-chip"

// Once per panel, e.g. lib/entities.ts: the kinds, their icons and URLs.
const entities = defineEntities({
  node: {
    icon: ServerIcon,
    href: (p: { name: string }) => `/demo/nodes/${encodeURIComponent(p.name)}`,
    mono: true,
  },
  region: {
    icon: MapPinIcon,
    href: (p: { id: string }) =>
      `/demo/nodes?region=${encodeURIComponent(p.id)}`,
  },
})
const Chip = entities.Chip

export function EntityChipExample() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Chip to={{ kind: "node", name: "ams-edge-01" }}>ams-edge-01</Chip>
      <Chip to={{ kind: "region", id: "eu-west" }} trailing="2 sites">
        EU West
      </Chip>
      <Chip to={{ kind: "node", name: "ams-relay-01" }} muted>
        ams-relay-01
      </Chip>
      {/* A section rather than an entity: any icon and href. */}
      <EntityChip icon={ListIcon} href="/demo/jobs">
        Job history
      </EntityChip>
    </div>
  )
}
