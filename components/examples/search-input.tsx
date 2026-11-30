"use client"

import { useState } from "react"

import { SearchInput } from "@/components/kit/search-input"

export function SearchInputExample() {
  const [query, setQuery] = useState("")
  return (
    <div className="grid gap-2">
      {/* Debounced; `/` focuses it from anywhere, Esc clears. */}
      <SearchInput
        id="search-example"
        value={query}
        onChange={setQuery}
        placeholder="Name or glob"
      />
      <p className="text-xs text-muted-foreground">
        Searching for: {query || "nothing"}
      </p>
    </div>
  )
}
