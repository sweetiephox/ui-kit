import type { Metadata } from "next"
import { GlobeIcon, GrapeIcon, PanelsTopLeftIcon } from "lucide-react"

import { Code } from "@/components/docs/code"
import { DOC_ROW, DocPage, DocSection, Rules } from "@/components/docs/doc"
import { cn } from "@/lib/utils"
import { TopologyStar3Icon } from "@/components/icons/topology-star-3-icon"
import { ProductMark } from "@/components/kit/app-shell"
import { num } from "@/lib/format"
import { readIcon, readIconSets } from "@/lib/icon-sets"

export const metadata: Metadata = { title: "Icons" }

const PROJECTS = [
  {
    product: "ui-kit",
    icon: PanelsTopLeftIcon,
    from: "lucide/panels-top-left",
  },
  { product: "Exitnode", icon: GlobeIcon, from: "lucide/globe" },
  { product: "Vintner", icon: GrapeIcon, from: "lucide/grape" },
  {
    product: "edgeboard (demo)",
    icon: TopologyStar3Icon,
    from: "tabler/topology-star-3",
  },
]

const SAMPLES = [
  "topology-star-3",
  "radar",
  "server",
  "database",
  "plug",
  "robot",
]
const SAMPLE_NAME: Record<string, Record<string, string>> = {
  phosphor: {
    radar: "target",
    server: "hard-drives",
    plug: "plug",
    robot: "robot",
    "topology-star-3": "graph",
    database: "database",
  },
}

export default async function IconsPage() {
  const sets = await readIconSets()
  const samples = await Promise.all(
    sets.map(async (set) => ({
      set,
      icons: await Promise.all(
        SAMPLES.map(async (sample) => {
          const name =
            SAMPLE_NAME[set.name.replace("-fill", "")]?.[sample] ?? sample
          try {
            return { name, svg: await readIcon(set.name, name) }
          } catch {
            return null
          }
        })
      ),
    }))
  )

  return (
    <DocPage
      title="Icons"
      lead={
        <p>
          Every project has one icon, its mark at the top of the sidebar. Lucide
          comes first: it is the preset’s icon library and already installed.
          When lucide has nothing that fits, take one from the kit’s extra sets,
          tabler and phosphor, unpacked into{" "}
          <code className="font-mono text-sm">assets/icons</code> in one format.
        </p>
      }
    >
      <DocSection
        id="product-mark"
        title="The product mark"
        description={
          <>
            The icon on an amber tile, then the project’s name on one line.
            Nothing under it: no subtitle, version or environment. The name is
            spelled the way the project spells itself. This is{" "}
            <code>ProductMark</code>, which <code>AppShell</code> renders from
            its <code>product</code> and <code>icon</code> props.
          </>
        }
      >
        <ul className="surface-divided sm:grid-cols-2">
          {PROJECTS.map((project) => (
            <li key={project.product} className="grid gap-1 p-3">
              <div className="rounded-lg bg-sidebar">
                <ProductMark product={project.product} icon={project.icon} />
              </div>
              <code className="px-2 font-mono text-xs text-muted-foreground">
                {project.from}
              </code>
            </li>
          ))}
        </ul>
      </DocSection>

      <DocSection
        id="choosing"
        title="Choosing one"
        description="Pick by what the project is about, not by what it does today: Exitnode (VPN exits) is a globe, Vintner (a vineyard tracker) a bunch of grapes, the edgeboard demo a mesh of nodes. Search lucide first; only when nothing fits, search the extra sets."
      >
        <Code
          lang="bash"
          code={`# 1. lucide: https://lucide.dev/icons, then
import { GlobeIcon } from "lucide-react"

# 2. nothing fits: search the extra sets by name and tag
<path-to-the-kit>/bin/icon search topology
#   tabler/topology-star-3
#   tabler/topology-ring
#   …

# 3. generate a component into the project (components/icons/topology-star-3-icon.tsx)
<path-to-the-kit>/bin/icon add tabler/topology-star-3
import { TopologyStar3Icon } from "@/components/icons/topology-star-3-icon"

<AppShell product="edgeboard" icon={TopologyStar3Icon} … />`}
        />
      </DocSection>

      <DocSection
        id="sets"
        title="The extra sets"
        description={
          <>
            One format for all four:{" "}
            <code>assets/icons/&lt;set&gt;/&lt;name&gt;.svg</code>, one line,{" "}
            <code>currentColor</code>, no size or ids. The stroke sets draw at
            lucide’s weight (2px at 24), so mixed icons look like one family.{" "}
            <code>manifest.json</code> lists every name with tabler’s search
            tags. Licences sit next to them (both MIT).
          </>
        }
      >
        <ul className="surface-divided">
          {samples.map(({ set, icons }) => (
            <li
              key={set.name}
              className={cn(DOC_ROW, "gap-3 sm:items-center")}
            >
              <div className="grid gap-0.5">
                <code className="font-mono text-xs">{set.name}</code>
                <span className="text-xs text-muted-foreground">
                  {num(set.count)} icons · {set.style}
                </span>
              </div>
              <div className="flex flex-wrap gap-3">
                {icons.filter(Boolean).map((icon) => (
                  <span
                    key={icon!.name}
                    title={`${set.name}/${icon!.name}`}
                    role="img"
                    aria-label={`${set.name}/${icon!.name}`}
                    className="flex size-10 items-center justify-center rounded-lg bg-muted/50 [&>svg]:size-5"
                    dangerouslySetInnerHTML={{ __html: icon!.svg }}
                  />
                ))}
              </div>
            </li>
          ))}
        </ul>
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "Every project has an icon, and only one.",
              why: "It is the project’s mark in the sidebar header and in the icon rail. Two panels never share one.",
            },
            {
              rule: "Lucide first; tabler or phosphor only when lucide has nothing that fits.",
              why: "Lucide ships with the preset, so most icons cost nothing. The extra sets cover what it lacks (a mesh topology, a radar dish).",
            },
            {
              rule: "Stroke sets for the mark; filled only when the stroke version doesn’t read at 18px.",
              why: "The tile is small. The stroke sets match lucide’s weight; tabler-filled and phosphor-fill are for marks that need more ink.",
            },
            {
              rule: "Never paste SVG from elsewhere, and no emoji.",
              why: "Anything outside lucide and assets/icons breaks the single style. To add a set, unzip it into a scratch dir and extend bin/normalize-icons.py.",
            },
            {
              rule: "Generated icons are regenerated, not edited.",
              why: "bin/icon add writes components/icons/<name>-icon.tsx from assets/icons. Run it again to update.",
            },
          ]}
        />
      </DocSection>
    </DocPage>
  )
}
