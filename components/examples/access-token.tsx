"use client"

import { useState } from "react"
import { RotateCwIcon } from "lucide-react"

import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { SecretField } from "@/components/kit/secret-field"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

function fakeToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(24))
  return (
    "eb_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")
  )
}

export function AccessTokenExample() {
  const [token, setToken] = useState(
    "eb_3f9a1c0e77b24d5a9e61c0ffee42d00dbad1dea5c0de"
  )
  const [confirming, setConfirming] = useState(false)

  return (
    <Card className="max-w-xl">
      <CardHeader>
        <CardTitle>Access token</CardTitle>
        <CardDescription>
          For scripts calling this panel’s API. Send it as{" "}
          <code className="font-mono text-xs whitespace-nowrap">
            Authorization: Bearer …
          </code>
        </CardDescription>
        <CardAction>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setConfirming(true)}
          >
            <RotateCwIcon data-icon="inline-start" aria-hidden />
            Regenerate
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <SecretField id="token" value={token} label="access token" />
      </CardContent>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Regenerate the access token?"
        description="The current token stops working at once. Every script using it fails until you update it."
        action="Regenerate token"
        onConfirm={() => setToken(fakeToken())}
      />
    </Card>
  )
}
