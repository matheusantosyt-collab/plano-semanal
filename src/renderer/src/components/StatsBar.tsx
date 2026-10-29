interface Props {
  stats: { done: number; overdue: number; pending: number }
}

export function StatsBar({ stats }: Props) {
  return (
    <p className="stats">
      <span>
        Feito esta semana: <b>{stats.done}</b>
      </span>
      <span className={stats.overdue > 0 ? 'stats-late' : undefined}>
        Atrasadas: <b>{stats.overdue}</b>
      </span>
      <span>
        Pendentes: <b>{stats.pending}</b>
      </span>
    </p>
  )
}
