/**
 * " by <name>" after a saved time.
 *
 *   saved <Time iso={set.updated_at} /><OperatorName name={set.updated_by} />
 */
export function OperatorName({ name }: { name: string | null | undefined }) {
  if (!name) return null
  return (
    <>
      {" by "}
      <span>{name}</span>
    </>
  )
}
