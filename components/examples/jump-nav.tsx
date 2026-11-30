import { JumpNav } from "@/components/kit/jump-nav"

export function JumpNavExample() {
  return (
    <JumpNav
      label="On this page"
      items={[
        { id: "general", title: "General" },
        { id: "limits", title: "Limits" },
        { id: "notifications", title: "Notifications" },
      ]}
    />
  )
}
