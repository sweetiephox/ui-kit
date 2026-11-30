"use client"

import { useState } from "react"

import { MultiSelect } from "@/components/kit/multi-select"

export function MultiSelectExample() {
  const [regions, setRegions] = useState<string[]>([])
  return (
    <div className="grid gap-1">
      <span id="region-label" className="text-xs text-muted-foreground">
        Region
      </span>
      <MultiSelect
        labelledBy="region-label"
        multiple
        noun="regions"
        value={regions}
        onChange={setRegions}
        options={[
          { value: "eu-west", label: "eu-west", count: 18 },
          { value: "eu-north", label: "eu-north", count: 6 },
          { value: "us-east", label: "us-east", count: 11 },
          // A facet with no rows is shown, but can't be picked.
          { value: "ap-south", label: "ap-south", count: 0 },
        ]}
      />
    </div>
  )
}
