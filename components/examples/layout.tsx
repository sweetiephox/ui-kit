import { CardGrid, MainAside } from "@/components/kit/layout"

const box = "surface p-4 text-sm text-muted-foreground"

export function MainAsideExample() {
  return (
    <MainAside
      label="Summary"
      width="sm"
      aside={<div className={box}>Aside: sticky from lg</div>}
    >
      <div className={`${box} h-48`}>Main column</div>
    </MainAside>
  )
}

export function CardGridExample() {
  return (
    <CardGrid min="16rem">
      {["Requests", "Errors", "Latency", "Queue"].map((name) => (
        <div key={name} className={box}>
          {name}
        </div>
      ))}
    </CardGrid>
  )
}
