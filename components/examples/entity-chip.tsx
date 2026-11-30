import { FolderIcon, ListIcon, UserIcon } from "lucide-react"

import { EntityChip, defineEntities } from "@/components/kit/entity-chip"

// Once per panel, e.g. lib/entities.ts: the kinds, their icons and URLs.
const entities = defineEntities({
  project: {
    icon: FolderIcon,
    href: (p: { slug: string }) => `/projects/${p.slug}`,
    mono: true,
  },
  user: { icon: UserIcon, href: (p: { id: number }) => `/users/${p.id}` },
})
const Chip = entities.Chip

export function EntityChipExample() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Chip to={{ kind: "project", slug: "billing-api" }}>billing-api</Chip>
      <Chip to={{ kind: "user", id: 42 }} trailing="admin">
        Dana Novak
      </Chip>
      <Chip to={{ kind: "project", slug: "old-site" }} muted>
        old-site
      </Chip>
      {/* A section rather than an entity: any icon and href. */}
      <EntityChip icon={ListIcon} href="/jobs?state=failed">
        Failed jobs
      </EntityChip>
    </div>
  )
}
