import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { addDays, dayKey, weekStart } from '../../core/dates'
import { compareEvents, eventsInRange } from '../../core/ics'
import { newTask, restoreTask, weekStats } from '../../core/tasks'
import type { Task } from '../../core/types'
import { CalendarSettings } from './components/CalendarSettings'
import { Celebration } from './effects/Celebration'
import { HeaderScene } from './effects/HeaderScene'
import { LiquidBackground } from './effects/LiquidBackground'
import { AlertBanner } from './components/AlertBanner'
import { Board } from './components/Board'
import { GoalsBar } from './components/GoalsBar'
import { HistoryView } from './components/HistoryView'
import { Icon } from './components/Icon'
import { QuickAdd } from './components/QuickAdd'
import { SettingsMenu } from './components/SettingsMenu'
import { StatsBar } from './components/StatsBar'
import { TodayView } from './components/TodayView'
import { UndoToast } from './components/UndoToast'
import { ViewSwitch, type View } from './components/ViewSwitch'
import { setEffectsPaused } from './effects/webgl'
import { useAlerts } from './state/useAlerts'
import { useAppData } from './state/useAppData'
import { useCalendar } from './state/useCalendar'

function App() {
  const { data, update, loaded, now, saveError } = useAppData()
  const [offset, setOffset] = useState(0)
  const [view, setView] = useState<View>('week')
  const { summary, reminder } = useAlerts(data.tasks, now, data.settings)

  // The last removed task, kept for a few seconds so it can be put back.
  const [removed, setRemoved] = useState<{ task: Task; index: number } | null>(null)
  const onRemoved = useCallback((task: Task, index: number) => setRemoved({ task, index }), [])
  const dismissUndo = useCallback(() => setRemoved(null), [])
  const undoRemove = useCallback(() => {
    if (!removed) return
    update((d) => ({ ...d, tasks: restoreTask(d.tasks, removed.task, removed.index) }))
    setRemoved(null)
  }, [removed, update])
  const reduced = data.settings.reducedEffects
  const calendar = useCalendar(data.calendars)

  // Heavy effects stop drawing while the window is hidden in the tray.
  useEffect(() => window.api.onWindowVisibility?.((visible) => setEffectsPaused(!visible)), [])

  // A finished task (or a goal it completes) plays the celebration.
  const doneCount = data.tasks.filter((t) => t.state === 'done').length
  const lastDone = useRef<number | null>(null)
  const [burst, setBurst] = useState(0)
  useEffect(() => {
    if (!loaded) return
    if (lastDone.current !== null && doneCount > lastDone.current) setBurst((n) => n + 1)
    lastDone.current = doneCount
  }, [doneCount, loaded])

  const todayKey = dayKey(now)
  const weekFrom = addDays(weekStart(now), (view === 'today' ? 0 : offset) * 7)
  const rangeFrom = view === 'today' ? todayKey : weekFrom
  const rangeTo = view === 'today' ? todayKey : addDays(weekFrom, 6)
  const events = useMemo(
    () =>
      Object.values(calendar.texts)
        .flatMap((text) => eventsInRange(text, rangeFrom, rangeTo))
        .sort(compareEvents),
    [calendar.texts, rangeFrom, rangeTo]
  )

  if (!loaded) return null

  const today = dayKey(now)
  // Today always means this week, even if another week was being browsed.
  const start = addDays(weekStart(now), (view === 'today' ? 0 : offset) * 7)
  const goals = data.goals.filter((g) => g.weekStart === start)

  return (
    <main className={`app${reduced ? ' app--reduced' : ''}`}>
      <LiquidBackground enabled={!reduced} />
      {!reduced && <Celebration trigger={burst} />}
      <header className="topbar">
        <HeaderScene enabled={!reduced} />
        <h1>Plano Semanal</h1>
        <ViewSwitch view={view} onChange={setView} />
        {view === 'week' && (
          <div className="week-nav">
            <button
              className="nav-btn"
              aria-label="Semana anterior"
              onClick={() => setOffset(offset - 1)}
            >
              <Icon name="chevron-left" />
            </button>
            <button className="nav-btn" onClick={() => setOffset(0)}>
              Esta semana
            </button>
            <button
              className="nav-btn"
              aria-label="Próxima semana"
              onClick={() => setOffset(offset + 1)}
            >
              <Icon name="chevron-right" />
            </button>
          </div>
        )}
        <CalendarSettings
          sources={data.calendars}
          status={calendar.status}
          errors={calendar.errors}
          onAdd={(name, url) =>
            update((d) => ({
              ...d,
              calendars: [...d.calendars, { id: crypto.randomUUID(), name, url }]
            }))
          }
          onRemove={(id) =>
            update((d) => ({ ...d, calendars: d.calendars.filter((c) => c.id !== id) }))
          }
          onRefresh={calendar.refresh}
        />
        <SettingsMenu
          settings={data.settings}
          onChange={(settings) => update((d) => ({ ...d, settings }))}
        />
        <QuickAdd
          day={start === weekStart(now) ? today : start}
          onAdd={(title, day, time) =>
            update((d) => ({ ...d, tasks: [...d.tasks, newTask(title, day, time)] }))
          }
        />
      </header>

      {saveError && (
        <div className="alert-banner alert-banner--overdue" role="alert">
          Não foi possível salvar seus dados. Tentando de novo…
        </div>
      )}
      <AlertBanner summary={summary} />
      {reminder && (
        <div className="alert-banner alert-banner--reminder" role="status">
          {reminder}
        </div>
      )}

      {view !== 'history' && (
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
      )}

      {view !== 'history' && <StatsBar stats={weekStats(data.tasks, start, now)} />}

      {view === 'history' ? (
        <HistoryView tasks={data.tasks} now={now} onChange={update} />
      ) : view === 'week' ? (
        <Board
          data={data}
          now={now}
          weekStartKey={start}
          goals={goals}
          events={events}
          onChange={update}
          onRemoved={onRemoved}
        />
      ) : (
        <TodayView
          data={data}
          now={now}
          goals={goals}
          events={events}
          onChange={update}
          onRemoved={onRemoved}
        />
      )}
      {removed && (
        <UndoToast
          key={removed.task.id}
          title={removed.task.title}
          onUndo={undoRemove}
          onDismiss={dismissUndo}
        />
      )}
    </main>
  )
}

export default App
