import type { Metadata } from "next"

import { SettingsScreen } from "@/components/examples/settings-screen"
import { serverDemoApi } from "@/lib/demo-server-api"

export const metadata: Metadata = { title: "Settings" }

export default async function DemoSettingsPage() {
  const settings = await serverDemoApi.settings()
  return <SettingsScreen initial={settings} />
}
