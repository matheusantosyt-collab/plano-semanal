const SPARKS = 16

interface Props {
  /** Increment to play the burst; 0 means nothing has happened yet. */
  trigger: number
}

export function Celebration({ trigger }: Props) {
  if (trigger === 0) return null
  return (
    // `key` restarts the CSS animation on every new trigger.
    <div key={trigger} className="celebration" aria-hidden="true">
      {Array.from({ length: SPARKS }, (_, i) => (
        <i key={i} className="spark" style={{ ['--i' as string]: i }} />
      ))}
    </div>
  )
}
