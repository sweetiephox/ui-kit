"use client"

import { useState } from "react"

import { SearchSelect } from "@/components/kit/search-select"

// More than 15 options: a search, never a long plain list.
const OWNERS = Array.from({ length: 24 }, (_, i) => ({
  value: `team-${i + 1}`,
  label: `Team ${i + 1}`,
  detail: `${(i * 7) % 13} projects`,
}))

export function SearchSelectExample() {
  const [owner, setOwner] = useState("team-3")
  return (
    <div className="grid max-w-xs gap-2">
      <span id="owner-select-label" className="text-sm font-medium">
        Owner
      </span>
      <SearchSelect
        id="owner-select"
        labelledBy="owner-select-label"
        options={OWNERS}
        value={owner}
        onChange={setOwner}
        placeholder="Pick an owner"
        noun="owners"
      />
    </div>
  )
}
