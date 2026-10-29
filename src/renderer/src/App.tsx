import { useState } from 'react'
import { addDays, dayKey, weekStart } from '../../core/dates'
import { newTask, weekStats } from '../../core/tasks'
import { AlertBanner } from './components/AlertBanner'
import { Board } from './components/Board'
import { GoalsBar } from './components/GoalsBar'
import { QuickAdd } from './components/QuickAdd'
import { StatsBar } from './components/StatsBar'
import { TodayView } from './components/TodayView'
import { ViewSwitch, type View } from './components/ViewSwitch'
import { useAlerts } from './state/useAlerts'
import { useAppData } from './state/useAppData'

function App() {
  const { data, update, loaded, now } = useAppData()
  const [offset, setOffset] = useState(0)
  const [view, setView] = useState<View>('week')
  const { summary } = useAlerts(data.tasks, now, data.settings)

  if (!loaded) return null

  const today = dayKey(now)
  const start = addDays(weekStart(now), offset * 7)
  const goals = data.goals.filter((g) => g.weekStart === start)

  return (
    <main className="app">
      <header className="topbar">
        <h1>Plano Semanal</h1>
        <ViewSwitch view={view} onChange={setView} />
        {view === 'week' && (
          <div className="week-nav">
            <button className="nav-btn" aria-label="Semana anterior" onClick={() => setOffset(offset - 1)}>
              ‹
            </button>
            <button className="nav-btn" onClick={() => setOffset(0)}>
              Esta semana
            </button>
            <button className="nav-btn" aria-label="Próxima semana" onClick={() => setOffset(offset + 1)}>
              ›
            </button>
          </div>
        )}
        <button
          className="nav-btn"
          aria-pressed={data.settings.sound}
          aria-label={data.settings.sound ? 'Silenciar avisos sonoros' : 'Ativar avisos sonoros'}
          onClick={() => update((d) => ({ ...d, settings: { ...d.settings, sound: !d.settings.sound } }))}
        >
          {data.settings.sound ? '🔔' : '🔕'}
        </button>
        <QuickAdd
          day={today}
          onAdd={(title, day) => update((d) => ({ ...d, tasks: [...d.tasks, newTask(title, day)] }))}
        />
      </header>

      <AlertBanner summary={summary} />

      <GoalsBar
        goals={goals}
        tasks={data.tasks}
        onAdd={(title, target) =>
          update((d) => ({
            ...d,
            goals: [...d.goals, { id: crypto.randomUUID(), title, target, weekStart: start }]
          }))
        }
        onRemove={(id) =>
          update((d) => ({
            ...d,
            goals: d.goals.filter((g) => g.id !== id),
            tasks: d.tasks.map((t) => (t.goalId === id ? { ...t, goalId: undefined } : t))
          }))
        }
      />

      <StatsBar stats={weekStats(data.tasks, start, now)} />

      {view === 'week' ? (
        <Board data={data} now={now} weekStartKey={start} goals={goals} onChange={update} />
      ) : (
        <TodayView data={data} now={now} goals={data.goals.filter((g) => g.weekStart === weekStart(now))} onChange={update} />
      )}
    </main>
  )
}

export default App
