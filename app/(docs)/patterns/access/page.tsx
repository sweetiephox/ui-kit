import type { Metadata } from "next"

import { Code, Source } from "@/components/docs/code"
import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  Rules,
} from "@/components/docs/doc"
import { OperatorNameExample } from "@/components/examples/operator-name"

export const metadata: Metadata = { title: "Access" }

export default function AccessPage() {
  return (
    <DocPage
      title="Access"
      lead="Panels have no login page. Access is decided before a request reaches the app: an mTLS proxy checks the client certificate, and only then forwards it. The panel never sees a password, a session or a sign-out."
    >
      <DocSection
        id="model"
        title="Who gets in"
        description="The proxy terminates TLS and requires a client certificate issued to the operator. No certificate, no page. The panel’s port is published on 127.0.0.1, so nothing but the proxy can reach it."
      >
        <Code
          lang="bash"
          code={`browser ──mTLS (client certificate)──▶ proxy ──http, 127.0.0.1:<PORT>──▶ panel ──BACKEND_URL──▶ backend
                                        sets X-mTLS-Username: <operator>
                                        drops any copy the client sent`}
        />
      </DocSection>

      <DocSection
        id="identity"
        title="Who is using it"
        description={
          <>
            A panel that needs a name (to show it, or to record who drained a
            node) reads the verified identity from the header named by{" "}
            <code>operatorHeader</code> in <code>kit.config.ts</code> (default{" "}
            <code>X-mTLS-Username</code>, as the open-source mtls gateway sends it). <code>getOperator()</code> reads it
            in a Server Component; that makes the route dynamic. Locally there
            is no proxy and no header, so it returns null.
          </>
        }
      >
        <Source file="kit.config.ts" />
        <Source file="lib/operator.ts" />
      </DocSection>

      <DocSection
        id="showing"
        title="Showing the operator"
        description={
          <>
            <code>OperatorBadge</code> in the sidebar footer (display only:
            there is nothing to sign out of), and <code>OperatorName</code>{" "}
            after a time in history lines (“saved 18 Nov 09:05 by dana.novak”).
            The demo layout passes <code>getOperator()</code> and falls back to
            a stand-in only because the showcase runs without a proxy.
          </>
        }
      >
        <Example file="components/examples/operator-name.tsx">
          <OperatorNameExample />
        </Example>
        <Source file="app/demo/(panel)/layout.tsx" />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "No sign-in page, no session, no sign-out.",
              why: "The proxy already decided. A login form in the panel would be a second, weaker gate.",
            },
            {
              rule: "A backend 401 or 403 is an ordinary error.",
              why: "There is nothing to renew. It means BACKEND_TOKEN is wrong or missing; ErrorState says so in the server’s words.",
            },
            {
              rule: "Trust the header only behind the proxy.",
              why: "It is safe because the panel’s port is on 127.0.0.1 and the proxy replaces any copy the client sent. Never publish the panel’s port to the network.",
            },
            {
              rule: "Secrets stay on the server.",
              why: "BACKEND_TOKEN is added by the /api route and backend(); nothing goes in NEXT_PUBLIC_*.",
            },
          ]}
        />
        <DesignRef section="Access" />
      </DocSection>
    </DocPage>
  )
}
