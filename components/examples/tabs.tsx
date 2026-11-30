"use client"

import { useState } from "react"

import { Segmented } from "@/components/kit/segmented"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export function TabsExample() {
  const [range, setRange] = useState<"24h" | "7d" | "30d">("7d")
  return (
    <div className="grid gap-6">
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="probes">Probes</TabsTrigger>
          <TabsTrigger value="config">Config</TabsTrigger>
        </TabsList>
        <TabsContent
          value="overview"
          className="pt-3 text-sm text-muted-foreground"
        >
          Tabs split one resource into views. They don’t navigate between
          resources.
        </TabsContent>
        <TabsContent
          value="probes"
          className="pt-3 text-sm text-muted-foreground"
        >
          Probes for this node.
        </TabsContent>
        <TabsContent
          value="config"
          className="pt-3 text-sm text-muted-foreground"
        >
          Config for this node.
        </TabsContent>
      </Tabs>
      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          label="Time range"
          value={range}
          onChange={setRange}
          options={[
            { value: "24h", label: "24h" },
            { value: "7d", label: "7 days" },
            { value: "30d", label: "30 days" },
          ]}
        />
        <span className="text-sm text-muted-foreground">
          Showing <span className="font-medium text-foreground">{range}</span>
        </span>
      </div>
    </div>
  )
}
