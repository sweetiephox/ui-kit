import { Disclosure } from "@/components/kit/disclosure"

export function DisclosureExample() {
  return (
    <Disclosure summary="15 healthy checks" meta="last run 10:20">
      <ul className="grid gap-1 px-3 py-2 text-sm text-muted-foreground">
        <li>dns-resolves</li>
        <li>tls-valid</li>
        <li>disk-free</li>
      </ul>
    </Disclosure>
  )
}
