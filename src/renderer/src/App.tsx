import { useState } from 'react'
import { addDays, dayKey, weekStart } from '../../core/dates'
import { newTask, weekStats } from '../../core/tasks'
import { Board } from './components/Board'
import { QuickAdd } from './components/QuickAdd'
import { StatsBar } from './components/StatsBar'
import { useAppData } from './state/useAppData'

function App() {
  const { data, update, loaded, now } = useAppData()
  const [offset, setOffset] = useState(0)

  if (!loaded) return null

  const today = dayKey(now)
  const start = addDays(weekStart(now), offset * 7)

  return (
    <main className="app">
      <header className="topbar">
        <h1>Plano Semanal</h1>
        <div className="week-nav">
          <button className="nav-btn" aria-label="Semana anterior" onClick={() => setOffset(offset - 1)}>
            ‹
          </button>
          <button className="nav-btn" onClick={() => setOffset(0)}>
            Hoje
          </button>
          <button className="nav-btn" aria-label="Próxima semana" onClick={() => setOffset(offset + 1)}>
            ›
          </button>
        </div>
        <QuickAdd
          day={today}
          onAdd={(title, day) => update((d) => ({ ...d, tasks: [...d.tasks, newTask(title, day)] }))}
        />
      </header>
      <StatsBar stats={weekStats(data.tasks, start, now)} />
      <Board data={data} now={now} weekStartKey={start} onChange={update} />
    </main>
  )
}

export default App
