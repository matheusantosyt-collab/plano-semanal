interface Props {
  summary: { overdue: number; today: number; text: string }
}

export function AlertBanner({ summary }: Props) {
  if (!summary.text) return null
  return (
    <div className={`alert-banner${summary.overdue > 0 ? ' alert-banner--overdue' : ''}`} role="alert">
      {summary.text}
    </div>
  )
}
