interface Props {
  summary: { overdue: number; today: number; text: string }
  /** Opens the overdue tasks window. */
  onOrganize?: () => void
}

export function AlertBanner({ summary, onOrganize }: Props) {
  if (!summary.text) return null
  return (
    <div className={`alert-banner${summary.overdue > 0 ? ' alert-banner--overdue' : ''}`} role="alert">
      {summary.text}
      {summary.overdue > 0 && onOrganize && (
        <button className="banner-btn" onClick={onOrganize}>
          Organizar
        </button>
      )}
    </div>
  )
}
