"use client"

import { useState } from "react"
import { SearchIcon } from "lucide-react"

import { Checkbox } from "@/components/ui/checkbox"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"

const REGIONS = [
  { value: "eu-west", label: "EU West" },
  { value: "us-east", label: "US East" },
]

export function FormControlsExample() {
  const [concurrency, setConcurrency] = useState(24)
  return (
    <FieldGroup className="max-w-md">
      <Field>
        <FieldLabel htmlFor="ex-search">Search</FieldLabel>
        <InputGroup>
          <InputGroupAddon>
            <SearchIcon aria-hidden />
          </InputGroupAddon>
          <InputGroupInput
            id="ex-search"
            type="search"
            placeholder="Part of a name"
            autoComplete="off"
          />
        </InputGroup>
      </Field>
      <Field>
        <FieldLabel htmlFor="ex-name">Pool name</FieldLabel>
        <Input
          id="ex-name"
          className="font-mono"
          defaultValue="eu-residential"
          spellCheck={false}
        />
        <FieldDescription>Lowercase, digits and dashes.</FieldDescription>
      </Field>
      <Field>
        {/* A label's click would open the popup: name the trigger by id instead. */}
        <FieldLabel id="ex-region-label">Region</FieldLabel>
        <Select items={REGIONS} defaultValue="eu-west">
          <SelectTrigger aria-labelledby="ex-region-label" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {REGIONS.map((region) => (
              <SelectItem key={region.value} value={region.value}>
                {region.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel htmlFor="ex-headers">Extra headers</FieldLabel>
        <Textarea
          id="ex-headers"
          className="font-mono"
          rows={3}
          defaultValue={'{\n  "Accept-Language": "en-GB"\n}'}
          spellCheck={false}
        />
      </Field>
      <Field>
        <div className="flex items-baseline justify-between">
          <FieldLabel id="ex-concurrency">Concurrency</FieldLabel>
          <span className="text-sm text-muted-foreground tabular-nums">
            {concurrency} / 64
          </span>
        </div>
        <Slider
          value={[concurrency]}
          onValueChange={(value) =>
            setConcurrency(Array.isArray(value) ? value[0] : value)
          }
          max={64}
          step={1}
          aria-labelledby="ex-concurrency"
        />
      </Field>
      <Field orientation="horizontal">
        <Switch id="ex-enabled" defaultChecked />
        <FieldLabel htmlFor="ex-enabled">Run on schedule</FieldLabel>
      </Field>
      <Field orientation="horizontal">
        <Checkbox id="ex-notify" />
        <FieldLabel htmlFor="ex-notify">Alert on failure</FieldLabel>
      </Field>
    </FieldGroup>
  )
}
