import { JumpNav } from "@/components/kit/jump-nav"

// Each id is a real section on the page, unique across it.
const SECTIONS = [
  {
    id: "jump-example-general",
    title: "General",
    text: "Name, owner and region.",
  },
  {
    id: "jump-example-limits",
    title: "Limits",
    text: "Sessions per node and bandwidth caps.",
  },
  {
    id: "jump-example-notifications",
    title: "Notifications",
    text: "Who hears about an outage.",
  },
]

export function JumpNavExample() {
  return (
    <div className="grid gap-4">
      <JumpNav label="Example sections" items={SECTIONS} />
      <div className="grid gap-3">
        {SECTIONS.map((section) => (
          <section
            key={section.id}
            id={section.id}
            aria-labelledby={`${section.id}-title`}
            className="grid scroll-mt-6 gap-0.5"
          >
            <h3 id={`${section.id}-title`} className="text-sm font-medium">
              {section.title}
            </h3>
            <p className="text-sm text-muted-foreground">{section.text}</p>
          </section>
        ))}
      </div>
    </div>
  )
}
