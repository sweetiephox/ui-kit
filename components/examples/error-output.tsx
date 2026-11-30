import { ErrorBlock } from "@/components/kit/states"

const TRACE = `wg-quick: interface wg0: RTNETLINK answers: Address already in use
Call log:
  - applying /etc/wireguard/wg0.conf on bom-edge-03 (10.21.118.13)
  File "/opt/agent/apply.py", line 88, in bring_up
    run(["wg-quick", "up", iface], check=True)
  File "/usr/lib/python3.12/subprocess.py", line 571, in run
    raise CalledProcessError(retcode, process.args)`

export function ErrorOutputExample() {
  return <ErrorBlock label="traceback">{TRACE}</ErrorBlock>
}
