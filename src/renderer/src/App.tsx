import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { addMonths, monthGrid, monthTitle } from '../../core/calendarViews'
import { addDays, dayKey, diffDays, weekStart, weekStartOfKey } from '../../core/dates'
import { compareEvents, eventsInRange } from '../../core/ics'
import { overdueTasks, reviewDue } from '../../core/review'
import { generateRoutineTasks, newRoutine } from '../../core/routines'
import { newTask, restoreTask, weekStats } from '../../core/tasks'
import type { Task } from '../../core/types'
import { CalendarSettings } from './components/CalendarSettings'
import { Celebration } from './effects/Celebration'
import { HeaderScene } from './effects/HeaderScene'
import { LiquidBackground } from './effects/LiquidBackground'
import { AgendaView } from './components/AgendaView'
import { AlertBanner } from './components/AlertBanner'
import { Board } from './components/Board'
import { GoalsBar } from './components/GoalsBar'
import { HistoryView } from './components/HistoryView'
import { InboxView } from './components/InboxView'
import { MonthView } from './components/MonthView'
import { Icon } from './components/Icon'
import { QuickAdd } from './components/QuickAdd'
import { ReviewDialog } from './components/ReviewDialog'
import { SettingsMenu } from './components/SettingsMenu'
import { ShortcutsDialog } from './components/ShortcutsDialog'
import { StatsBar } from './components/StatsBar'
import { TodayView } from './components/TodayView'
import { TriageDialog } from './components/TriageDialog'
import { UndoToast } from './components/UndoToast'
import { ViewSwitch, type View } from './components/ViewSwitch'
import { setEffectsPaused } from './effects/webgl'
import { useAlerts } from './state/useAlerts'
import { useAppData } from './state/useAppData'
import { useCalendar } from './state/useCalendar'
import { useShortcuts } from './state/useShortcuts'
import { runningInBrowser } from './webApi'

/** First day the current view shows (calendar events are read for that range). */
function viewRangeFrom(view: View, today: string, weekFrom: string, monthKey: string): string {
  if (view === 'today' || view === 'agenda') return today
  if (view === 'month') return monthGrid(monthKey)[0][0]
  return weekFrom
}

function viewRangeTo(view: View, today: string, weekFrom: string, monthKey: string, agendaLength: number): string {
  if (view === 'today') return today
  if (view === 'agenda') return addDays(today, agendaLength - 1)
  if (view === 'month') {
    const grid = monthGrid(monthKey)
    return grid[grid.length - 1][6]
  }
  return addDays(weekFrom, 6)
}

function App() {
  const { data, update, loaded, now, saveError } = useAppData()
  const [offset, setOffset] = useState(0)
  const [view, setView] = useState<View>('week')
  const [monthOffset, setMonthOffset] = useState(0)
  const [agendaLength, setAgendaLength] = useState(30)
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

  // One window at a time: the week's summary, the overdue tasks, or the shortcuts list.
  const [dialog, setDialog] = useState<'triage' | 'review' | 'shortcuts' | null>(null)
  const [reviewWeek, setReviewWeek] = useState<string | null>(null)
  const closeDialog = useCallback(() => setDialog(null), [])
  const [dataDir, setDataDir] = useState('')
  const [notice, setNotice] = useState('')

  // At startup (and on a new day): the week's summary first, then the overdue tasks, each once.
  const asked = useRef<string>('')
  const todayKeyNow = dayKey(now)
  useEffect(() => {
    if (!loaded || asked.current === todayKeyNow) return
    asked.current = todayKeyNow
    const week = reviewDue(data, now)
    // Opening a window once the data has loaded is the point of this effect.
    /* eslint-disable react-hooks/set-state-in-effect */
    if (week) {
      setReviewWeek(week)
      setDialog('review')
    } else if (overdueTasks(data.tasks, now).length > 0) setDialog('triage')
    /* eslint-enable react-hooks/set-state-in-effect */
    // Only the day matters here, not every edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, todayKeyNow])

  useEffect(() => {
    if (!loaded) return
    void Promise.resolve(window.api.dataDir?.())
      .then((dir) => setDataDir(dir ?? ''))
      .catch(() => {})
  }, [loaded])

  const historySearch = useRef<() => void>(() => {})
  useShortcuts({
    setView,
    // In the month view the arrows change the month; elsewhere, the week.
    onPrevWeek: () => (view === 'month' ? setMonthOffset((o) => o - 1) : setOffset((o) => o - 1)),
    onNextWeek: () => (view === 'month' ? setMonthOffset((o) => o + 1) : setOffset((o) => o + 1)),
    onThisWeek: () => {
      setOffset(0)
      setMonthOffset(0)
      if (view !== 'month') setView('week')
    },
    onSearch: () => {
      setView('history')
      setTimeout(() => historySearch.current(), 0)
    },
    onTriage: () => setDialog('triage'),
    onHelp: () => setDialog('shortcuts'),
    views: ['week', 'month', 'agenda', 'today', 'inbox', 'history']
  })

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
  const monthKey = addMonths(todayKey, monthOffset)
  // Calendar events are read for the days the current view shows.
  const rangeFrom = viewRangeFrom(view, todayKey, weekFrom, monthKey)
  const rangeTo = viewRangeTo(view, todayKey, weekFrom, monthKey, agendaLength)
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
        <ViewSwitch view={view} onChange={setView} inboxCount={data.inbox.length} />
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
        {view === 'month' && (
          <div className="week-nav">
            <button
              className="nav-btn"
              aria-label="Mês anterior"
              onClick={() => setMonthOffset(monthOffset - 1)}
            >
              <Icon name="chevron-left" />
            </button>
            <button className="nav-btn month-title" onClick={() => setMonthOffset(0)}>
              {monthTitle(monthKey)}
            </button>
            <button
              className="nav-btn"
              aria-label="Próximo mês"
              onClick={() => setMonthOffset(monthOffset + 1)}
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
          routines={data.routines}
          onRemoveRoutine={(id) =>
            // Stopping a routine also takes away its upcoming, unfinished tasks.
            update((d) => ({
              ...d,
              routines: d.routines.filter((r) => r.id !== id),
              tasks: d.tasks.filter((t) => !(t.routineId === id && t.state !== 'done' && t.day >= today))
            }))
          }
          dataDir={dataDir}
          onBackup={() =>
            void Promise.resolve(window.api.exportData(data))
              .then((path) => path && setNotice(`Backup salvo em ${path}`))
              .catch(() => setNotice('Não foi possível salvar o backup.'))
          }
          onRestore={() =>
            void Promise.resolve(window.api.importData())
              .then((restored) => {
                if (!restored) return
                update(() => restored)
                setNotice('Backup restaurado.')
              })
              .catch(() => setNotice('Não foi possível restaurar o backup.'))
          }
          onMoveData={runningInBrowser() ? undefined : () =>
            void Promise.resolve(window.api.moveData(data))
              .then((moved) => {
                if (!moved) return
                update(() => moved.data)
                setDataDir(moved.dir)
                setNotice(`Seus dados agora ficam em ${moved.dir}`)
              })
              .catch(() => setNotice('Não foi possível usar essa pasta.'))
          }
          onShowReview={() => {
            setReviewWeek(weekStart(now))
            setDialog('review')
          }}
          onShowShortcuts={() => setDialog('shortcuts')}
        />
        <QuickAdd
          day={start === weekStart(now) ? today : start}
          now={now}
          onAdd={(title, day, time) =>
            update((d) => ({ ...d, tasks: [...d.tasks, newTask(title, day, time)] }))
          }
          onAddRoutine={(title, weekdays, time) =>
            update((d) => {
              const made = generateRoutineTasks([newRoutine(title, weekdays, today, time)], today)
              return { ...d, routines: [...d.routines, ...made.routines], tasks: [...d.tasks, ...made.tasks] }
            })
          }
        />
      </header>

      {saveError && (
        <div className="alert-banner alert-banner--overdue" role="alert">
          Não foi possível salvar seus dados. Tentando de novo…
        </div>
      )}
      {notice && (
        <div className="alert-banner alert-banner--reminder" role="status">
          {notice}
          <button className="banner-btn" onClick={() => setNotice('')}>
            Ok
          </button>
        </div>
      )}
      <AlertBanner summary={summary} onOrganize={() => setDialog('triage')} />
      {reminder && (
        <div className="alert-banner alert-banner--reminder" role="status">
          {reminder}
        </div>
      )}

      {(view === 'week' || view === 'today') && (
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

      {(view === 'week' || view === 'today') && <StatsBar stats={weekStats(data.tasks, start, now)} />}

      {view === 'history' ? (
        <HistoryView tasks={data.tasks} now={now} onChange={update} focusSearch={historySearch} />
      ) : view === 'month' ? (
        <MonthView
          data={data}
          now={now}
          monthKey={monthKey}
          events={events}
          onChange={update}
          onOpenWeek={(day) => {
            setOffset(diffDays(weekStart(now), weekStartOfKey(day)) / 7)
            setView('week')
          }}
        />
      ) : view === 'agenda' ? (
        <AgendaView
          tasks={data.tasks}
          now={now}
          days={agendaLength}
          events={events}
          onChange={update}
          onMore={() => setAgendaLength((n) => n + 30)}
        />
      ) : view === 'inbox' ? (
        <InboxView inbox={data.inbox} now={now} onChange={update} />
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
      <footer className="app-footer">Desenvolvido por Matheus</footer>
      {dialog === 'triage' && (
        <TriageDialog
          tasks={data.tasks}
          now={now}
          onChange={update}
          onRemoved={onRemoved}
          onClose={closeDialog}
        />
      )}
      {dialog === 'review' && reviewWeek && (
        <ReviewDialog
          data={data}
          week={reviewWeek}
          now={now}
          onChange={update}
          onClose={() => {
            setDialog(overdueTasks(data.tasks, now).length > 0 && reviewWeek !== weekStart(now) ? 'triage' : null)
          }}
        />
      )}
      {dialog === 'shortcuts' && <ShortcutsDialog onClose={closeDialog} />}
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
