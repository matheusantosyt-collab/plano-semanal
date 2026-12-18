import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useState } from 'react'
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { TriageDialog } from './TriageDialog'
import { InboxView } from './InboxView'
import { ReviewDialog } from './ReviewDialog'
import { QuickAdd } from './QuickAdd'
import { emptyData, type AppData, type Task } from '../../../core/types'

const now = new Date(2026, 11, 17, 10) // Thursday
const task = (over: Partial<Task>): Task => ({
  id: 't', title: 'x', day: '2026-12-17', due: '2026-12-17T23:59:59', steps: [], state: 'pending', ...over
})

function useHarness(initial: AppData) {
  const [data, setData] = useState(initial)
  return { data, onChange: (fn: (d: AppData) => AppData) => setData(fn) }
}

describe('TriageDialog', () => {
  function Harness({ initial }: { initial: AppData }) {
    const { data, onChange } = useHarness(initial)
    return (
      <>
        <TriageDialog tasks={data.tasks} now={now} onChange={onChange} onRemoved={() => {}} onClose={() => {}} />
        <output data-testid="state">{JSON.stringify(data)}</output>
      </>
    )
  }
  const state = (): AppData => JSON.parse(screen.getByTestId('state').textContent!)
  const late = (id: string, title: string): Task => task({ id, title, due: '2026-12-15T23:59:59' })

  it('each overdue task can go to tomorrow, one day, or be discarded', async () => {
    render(<Harness initial={{ ...emptyData, tasks: [late('a', 'Relatório'), late('b', 'Violão'), late('c', 'Velho')] }} />)
    const row = (title: string) => within(screen.getByText(title).closest('li')!)
    await userEvent.click(row('Relatório').getByRole('button', { name: 'Amanhã' }))
    await userEvent.click(row('Violão').getByRole('button', { name: 'Um dia' }))
    await userEvent.click(row('Velho').getByRole('button', { name: 'Descartar' }))
    const s = state()
    expect(s.tasks).toEqual([expect.objectContaining({ id: 'a', day: '2026-12-18', due: '2026-12-18T23:59:59' })])
    expect(s.inbox.map((i) => i.title)).toEqual(['Violão'])
    expect(screen.getByText('Tudo organizado. Nenhuma tarefa atrasada.')).toBeInTheDocument()
  })
})

describe('InboxView', () => {
  function Harness({ initial }: { initial: AppData }) {
    const { data, onChange } = useHarness(initial)
    return (
      <>
        <InboxView inbox={data.inbox} now={now} onChange={onChange} />
        <output data-testid="tasks">{data.tasks.map((t) => `${t.title}@${t.day}`).join('|')}</output>
      </>
    )
  }
  it('notes an idea and schedules it later', async () => {
    render(<Harness initial={emptyData} />)
    await userEvent.type(screen.getByLabelText('Anotar algo para um dia'), 'Aprender violão{Enter}')
    expect(screen.getByText('Aprender violão')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Agendar Aprender violão'), { target: { value: '2026-12-20' } })
    expect(screen.queryByText('Aprender violão')).not.toBeInTheDocument()
    expect(screen.getByTestId('tasks').textContent).toBe('Aprender violão@2026-12-20')
  })
})

describe('ReviewDialog', () => {
  it('on Sunday evening, carries the pending tasks to Monday and marks the week seen', async () => {
    const sunday = new Date(2026, 11, 20, 19)
    function Harness() {
      const { data, onChange } = useHarness({
        ...emptyData,
        tasks: [
          task({ id: 'a', title: 'Feito', day: '2026-12-15', state: 'done', doneAt: new Date(2026, 11, 15, 9).toISOString() }),
          task({ id: 'b', title: 'Pendente', day: '2026-12-20', due: '2026-12-20T23:59:59' })
        ]
      })
      return (
        <>
          <ReviewDialog data={data} week="2026-12-14" now={sunday} onChange={onChange} onClose={() => {}} />
          <output data-testid="state">{JSON.stringify(data)}</output>
        </>
      )
    }
    render(<Harness />)
    expect(screen.getByRole('dialog', { name: /Resumo da semana 14\/12 a 20\/12/ })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Levar 1 pendência para segunda' }))
    const s: AppData = JSON.parse(screen.getByTestId('state').textContent!)
    expect(s.tasks.find((t) => t.id === 'b')!.day).toBe('2026-12-21')
    expect(s.reviewedWeek).toBe('2026-12-14')
  })
})

describe('QuickAdd reads dates in the text', () => {
  it('shows what it understood and adds with that day and hour', async () => {
    const onAdd = vi.fn()
    render(<QuickAdd day="2026-12-17" now={now} onAdd={onAdd} />)
    await userEvent.type(screen.getByLabelText('Nova tarefa'), 'Dentista amanhã 14h')
    expect(screen.getByText('18/12 · 14:00')).toBeInTheDocument()
    await userEvent.keyboard('{Enter}')
    expect(onAdd).toHaveBeenCalledWith('Dentista', '2026-12-18', '14:00')
  })
  it('a repeating text makes a routine', async () => {
    const onAddRoutine = vi.fn()
    render(<QuickAdd day="2026-12-17" now={now} onAdd={vi.fn()} onAddRoutine={onAddRoutine} />)
    await userEvent.type(screen.getByLabelText('Nova tarefa'), 'Academia toda seg e qua 7h')
    expect(screen.getByText('repete seg e qua · 07:00')).toBeInTheDocument()
    await userEvent.keyboard('{Enter}')
    expect(onAddRoutine).toHaveBeenCalledWith('Academia', [0, 2], '07:00')
  })
})

describe('App startup and shortcuts', () => {
  beforeEach(() => {
    ;(window as unknown as { api: unknown }).api = {
      load: vi.fn().mockResolvedValue({
        ...emptyData,
        tasks: [{ ...task({ id: 'o', title: 'Atrasada' }), day: '2020-01-01', due: '2020-01-01T23:59:59' }],
        reviewedWeek: '2999-01-01',
        settings: { ...emptyData.settings, reducedEffects: true }
      }),
      save: vi.fn().mockResolvedValue(undefined),
      notify: vi.fn().mockResolvedValue(undefined),
      setLaunchAtLogin: vi.fn().mockResolvedValue(undefined),
      dataDir: vi.fn().mockResolvedValue('M:\\Dados')
    }
  })

  it('opens the overdue window at startup, and F1 shows the shortcuts', async () => {
    render(<App />)
    await waitFor(() => expect(screen.getByRole('dialog', { name: 'Tarefas atrasadas' })).toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: 'Decidir depois' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'F1' })
    expect(screen.getByRole('dialog', { name: 'Atalhos de teclado' })).toBeInTheDocument()
  })

  it('shows who made it at the bottom', async () => {
    render(<App />)
    await waitFor(() => expect(screen.getByRole('contentinfo')).toHaveTextContent('Desenvolvido por Matheus'))
  })

  it('Ctrl+5 opens "Um dia" and Ctrl+6 the history', async () => {
    render(<App />)
    await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument())
    fireEvent.keyDown(window, { key: 'Escape' })
    fireEvent.keyDown(window, { key: '5', ctrlKey: true })
    expect(screen.getByRole('heading', { name: 'Um dia' })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: '6', ctrlKey: true })
    expect(screen.getByRole('heading', { name: 'Histórico' })).toBeInTheDocument()
  })
})
