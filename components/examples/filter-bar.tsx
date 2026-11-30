"use client"

import { useState } from "react"

import {
  FilterBar,
  FilterField,
  FilterToggle,
} from "@/components/kit/filter-bar"
import { FilterChips, type Chip } from "@/components/kit/filter-chips"
import { MultiSelect } from "@/components/kit/multi-select"
import { SearchInput } from "@/components/kit/search-input"

const STATES = [
  { value: "all", label: "All", count: 42 },
  { value: "failed", label: "Failed", count: 3, tone: "danger" },
  { value: "running", label: "Running", count: 5, tone: "info" },
  { value: "done", label: "Done", count: 34, tone: "ok" },
] satisfies Chip<string>[]

export function FilterBarExample() {
  const [state, setState] = useState("all")
  const [name, setName] = useState("")
  const [owners, setOwners] = useState<string[]>([])
  const [errors, setErrors] = useState(false)
  const active =
    (state !== "all" ? 1 : 0) +
    (name ? 1 : 0) +
    (owners.length ? 1 : 0) +
    (errors ? 1 : 0)
  return (
    <FilterBar
      active={active}
      onClear={() => {
        setState("all")
        setName("")
        setOwners([])
        setErrors(false)
      }}
      primary={
        <FilterChips
          label="State"
          value={state}
          onChange={setState}
          chips={STATES}
        />
      }
    >
      <FilterField id="name" label="Name">
        <SearchInput
          id="name"
          value={name}
          onChange={setName}
          placeholder="Name or glob"
        />
      </FilterField>
      <FilterField id="owner" label="Owner">
        <MultiSelect
          id="owner"
          labelledBy="owner-label"
          multiple
          noun="owners"
          value={owners}
          onChange={setOwners}
          options={[
            { value: "billing", label: "billing", count: 12 },
            { value: "platform", label: "platform", count: 30 },
            { value: "data", label: "data", count: 0 },
          ]}
        />
      </FilterField>
      <FilterToggle label="Errors" checked={errors} onCheckedChange={setErrors}>
        Has errors
      </FilterToggle>
    </FilterBar>
  )
}
