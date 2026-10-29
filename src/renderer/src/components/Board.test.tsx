import { describe, it, expect } from 'vitest'
import { useState } from 'react'
import { render, screen, within, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { readFileSync } from 'fs'
import { resolve } from 'path'
import { Board } from './Board'
import { StatsBar } from './StatsBar'
import { QuickAdd } from './QuickAdd'
import { emptyData, type AppData, type Task } from '../../../core/types'

const appCss = readFileSync(resolve(process.cwd(), 'src/renderer/src/styles/app.css'), 'utf8')
const now = new Date(2026, 9, 28, 10, 0) // Wednesday
const start = '2026-10-26'
const task = (over: Partial<Task> = {}): Task => ({
  id: 't1',
  title: 'Relatório',
  day: '2026-10-28',
  due: '2026-10-28T23:59:59',
  steps: [],
  state: 'pending',
  ...over
})
const withTasks = (tasks: Task[]): AppData => ({ ...emptyData, tasks })

function Harness({ initial }: { initial: AppData }) {
  const [data, setData] = useState(initial)
  return <Board data={data} now={now} weekStartKey={start} onChange={(fn) => setData(fn)} />
}

describe('Board', () => {
  it('renders seven columns Seg to Dom and marks today', () => {
    render(<Harness initial={withTasks([])} />)
    for (const n of ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']) {
      expect(screen.getByRole('heading', { name: new RegExp(n) })).toBeInTheDocument()
    }
    expect(screen.getByTestId('column-2026-10-28')).toHaveAttribute('data-today', 'true')
    expect(screen.getByTestId('column-2026-10-27')).toHaveAttribute('data-today', 'false')
  })

  it('shows the title and deadline label on a card', () => {
    render(<Harness initial={withTasks([task()])} />)
    const col = within(screen.getByTestId('column-2026-10-28'))
    expect(col.getByText('Relatório')).toBeInTheDocument()
    expect(col.getByText('vence hoje')).toBeInTheDocument()
  })

  it('ticking a step updates the progress bar', async () => {
    const steps = [
      { id: 'a', text: 'Coletar', done: false },
      { id: 'b', text: 'Escrever', done: false }
    ]
    render(<Harness initial={withTasks([task({ steps })])} />)
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0')
    await userEvent.click(screen.getByRole('checkbox', { name: 'Coletar' }))
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50')
  })

  it('adding a step from the card appends it to the checklist', async () => {
    render(<Harness initial={withTasks([task()])} />)
    await userEvent.type(screen.getByPlaceholderText('Novo passo'), 'Revisar{Enter}')
    expect(screen.getByRole('checkbox', { name: 'Revisar' })).toBeInTheDocument()
  })

  it('completing a task moves it to the weekly done strip, and it can be reopened', async () => {
    render(<Harness initial={withTasks([task()])} />)
    await userEvent.click(screen.getByRole('button', { name: 'Concluir Relatório' }))
    expect(within(screen.getByTestId('column-2026-10-28')).queryByText('Relatório')).not.toBeInTheDocument()
    const strip = screen.getByTestId('done-strip')
    expect(within(strip).getByText('Relatório')).toBeInTheDocument()
    await userEvent.click(within(strip).getByRole('button', { name: 'Reabrir Relatório' }))
    expect(within(screen.getByTestId('column-2026-10-28')).getByText('Relatório')).toBeInTheDocument()
  })

  it('the done strip says so when nothing is finished', () => {
    render(<Harness initial={withTasks([task()])} />)
    expect(within(screen.getByTestId('done-strip')).getByText('Nada concluído ainda')).toBeInTheDocument()
  })

  it('the date field on a card moves the task, without dragging', () => {
    render(<Harness initial={withTasks([task()])} />)
    fireEvent.change(screen.getByLabelText('Dia de Relatório'), { target: { value: '2026-10-30' } })
    expect(within(screen.getByTestId('column-2026-10-30')).getByText('Relatório')).toBeInTheDocument()
  })

  it('the time field sets the deadline hour', () => {
    render(<Harness initial={withTasks([task()])} />)
    const field = screen.getByLabelText('Hora do prazo de Relatório')
    fireEvent.change(field, { target: { value: '09:00' } })
    expect(screen.getByText('atrasada')).toBeInTheDocument()
    fireEvent.change(field, { target: { value: '18:00' } })
    expect(screen.getByText('vence hoje')).toBeInTheDocument()
  })

  it('the play button marks a task as in progress and back', async () => {
    render(<Harness initial={withTasks([task()])} />)
    await userEvent.click(screen.getByRole('button', { name: 'Começar Relatório' }))
    expect(screen.getByTestId('card-t1')).toHaveAttribute('data-state', 'doing')
    expect(within(screen.getByTestId('card-t1')).getByText('em andamento')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Pausar Relatório' }))
    expect(screen.getByTestId('card-t1')).toHaveAttribute('data-state', 'pending')
  })


  it('removing a task takes it off the board', async () => {
    render(<Harness initial={withTasks([task()])} />)
    await userEvent.click(screen.getByRole('button', { name: 'Remover Relatório' }))
    expect(screen.queryByTestId('card-t1')).not.toBeInTheDocument()
  })

  it('dropping a card on another column changes its day', () => {
    render(<Harness initial={withTasks([task()])} />)
    const card = screen.getByTestId('card-t1')
    const store: Record<string, string> = {}
    const dataTransfer = {
      setData: (k: string, v: string) => (store[k] = v),
      getData: (k: string) => store[k],
      effectAllowed: 'move'
    }
    fireEvent.dragStart(card, { dataTransfer })
    fireEvent.drop(screen.getByTestId('column-2026-10-30'), { dataTransfer })
    expect(
      within(screen.getByTestId('column-2026-10-30')).getByText('Relatório')
    ).toBeInTheDocument()
  })

  it('dragging an overdue task to a future day gives it a fresh deadline', () => {
    const late = task({ day: '2026-10-28', due: '2026-10-26T23:59:59' })
    render(<Harness initial={withTasks([late])} />)
    expect(screen.getByText('atrasada há 2 dias')).toBeInTheDocument()
    const store: Record<string, string> = {}
    const dataTransfer = {
      setData: (k: string, v: string) => (store[k] = v),
      getData: (k: string) => store[k],
      effectAllowed: 'move'
    }
    fireEvent.dragStart(screen.getByTestId('card-t1'), { dataTransfer })
    fireEvent.drop(screen.getByTestId('column-2026-10-30'), { dataTransfer })
    expect(screen.queryByText(/atrasada/)).not.toBeInTheDocument()
    expect(screen.getByText('em 2 dias')).toBeInTheDocument()
  })

  it('a column with 40 tasks scrolls inside itself', () => {
    const many = Array.from({ length: 40 }, (_, i) => task({ id: `m${i}`, title: `Tarefa ${i}` }))
    render(<Harness initial={withTasks(many)} />)
    const scroller = within(screen.getByTestId('column-2026-10-28')).getByTestId('column-scroll')
    expect(scroller.children).toHaveLength(40)
    expect(appCss).toMatch(/\.column-scroll\s*\{[^}]*overflow-y:\s*auto/)
    expect(appCss).toMatch(/\.board\s*\{[^}]*min-height:\s*0/)
  })

  it('a week that does not contain today has no today marker', () => {
    render(<Board data={withTasks([])} now={now} weekStartKey="2026-11-02" onChange={() => {}} />)
    expect(screen.getByTestId('column-2026-11-03')).toHaveAttribute('data-today', 'false')
  })
})

describe('StatsBar', () => {
  it('shows the three counters', () => {
    render(<StatsBar stats={{ done: 2, overdue: 1, pending: 4 }} />)
    expect(screen.getByText(/Feito esta semana:/)).toHaveTextContent('2')
    expect(screen.getByText(/Atrasadas:/)).toHaveTextContent('1')
    expect(screen.getByText(/Pendentes:/)).toHaveTextContent('4')
  })
})

describe('QuickAdd', () => {
  it('Enter adds a task on the given day and clears the field', async () => {
    const calls: Array<[string, string]> = []
    render(<QuickAdd day="2026-10-28" onAdd={(t, d) => calls.push([t, d])} />)
    const input = screen.getByPlaceholderText(/Nova tarefa/)
    await userEvent.type(input, 'Pagar conta{Enter}')
    expect(calls).toEqual([['Pagar conta', '2026-10-28']])
    expect(input).toHaveValue('')
  })
  it('ignores blank input', async () => {
    const calls: unknown[] = []
    render(<QuickAdd day="2026-10-28" onAdd={() => calls.push(1)} />)
    await userEvent.type(screen.getByPlaceholderText(/Nova tarefa/), '   {Enter}')
    expect(calls).toHaveLength(0)
  })
  it('Ctrl+N focuses the field', () => {
    render(<QuickAdd day="2026-10-28" onAdd={() => {}} />)
    fireEvent.keyDown(window, { key: 'n', ctrlKey: true })
    expect(screen.getByPlaceholderText(/Nova tarefa/)).toHaveFocus()
  })
})

describe('QuickAdd for future days', () => {
  it('adds the task on the chosen day', async () => {
    const calls: unknown[] = []
    render(<QuickAdd day="2026-10-28" onAdd={(t, d, tm) => calls.push([t, d, tm])} />)
    fireEvent.change(screen.getByLabelText('Dia da tarefa'), { target: { value: '2026-11-02' } })
    await userEvent.type(screen.getByPlaceholderText(/Nova tarefa/), 'Viagem{Enter}')
    expect(calls).toEqual([['Viagem', '2026-11-02', undefined]])
  })
  it('passes the optional hour', async () => {
    const calls: unknown[] = []
    render(<QuickAdd day="2026-10-28" onAdd={(t, d, tm) => calls.push([t, d, tm])} />)
    fireEvent.change(screen.getByLabelText('Hora (opcional)'), { target: { value: '09:30' } })
    await userEvent.type(screen.getByPlaceholderText(/Nova tarefa/), 'Reunião{Enter}')
    expect(calls).toEqual([['Reunião', '2026-10-28', '09:30']])
  })
})
