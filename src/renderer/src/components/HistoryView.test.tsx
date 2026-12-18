import { describe, it, expect } from 'vitest'
import { useState } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HistoryView } from './HistoryView'
import { emptyData, type AppData, type Task } from '../../../core/types'

const now = new Date(2026, 11, 17, 10)
const at = (d: number, h: number): string => new Date(2026, 11, d, h).toISOString()
const done = (id: string, title: string, doneAt: string, due: string): Task => ({
  id, title, day: due.slice(0, 10), due, steps: [], state: 'done', doneAt
})
const tasks: Task[] = [
  done('a', 'Relatório', at(17, 9), '2026-12-17T23:59:59'),
  done('b', 'Ligar pro banco', at(16, 15), '2026-12-16T14:00:00'),
  done('c', 'Academia', at(10, 8), '2026-12-10T23:59:59')
]

function Harness({ initial }: { initial: AppData }): React.JSX.Element {
  const [data, setData] = useState(initial)
  return <HistoryView tasks={data.tasks} now={now} onChange={(fn) => setData(fn)} />
}
const show = (): void => void render(<Harness initial={{ ...emptyData, tasks }} />)

describe('HistoryView', () => {
  it('lists finished tasks by day, with Hoje and Ontem', () => {
    show()
    expect(within(screen.getByRole('region', { name: 'Hoje' })).getByText('Relatório')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Ontem' })).getByText('Ligar pro banco')).toBeInTheDocument()
  })

  it('shows the finish time and whether it was on time', () => {
    show()
    const late = within(screen.getByRole('region', { name: 'Ontem' }))
    expect(late.getByText('15:00')).toBeInTheDocument()
    expect(late.getByText('com atraso')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Hoje' })).getByText('no prazo')).toBeInTheDocument()
  })

  it('totals and on-time share', () => {
    show()
    expect(document.querySelector('.history-stats')?.textContent).toBe('3 concluídas · 67% no prazo')
  })

  it('the weekly chart reads as text for screen readers', () => {
    show()
    const chart = screen.getByRole('list', { name: /Concluídas por semana/ })
    expect(within(chart).getByText('Semana de 14/12: 2 concluídas')).toBeInTheDocument()
    expect(within(chart).getByText('Semana de 07/12: 1 concluída')).toBeInTheDocument()
  })

  it('search filters by name, ignoring accents', async () => {
    show()
    await userEvent.type(screen.getByLabelText('Buscar tarefa concluída'), 'relatorio')
    expect(screen.getByText('Relatório')).toBeInTheDocument()
    expect(screen.queryByText('Academia')).not.toBeInTheDocument()
    await userEvent.clear(screen.getByLabelText('Buscar tarefa concluída'))
    await userEvent.type(screen.getByLabelText('Buscar tarefa concluída'), 'xyz')
    expect(screen.getByText('Nenhuma tarefa concluída com esse nome')).toBeInTheDocument()
  })

  it('reopening takes the task out of the history', async () => {
    show()
    await userEvent.click(screen.getByRole('button', { name: 'Reabrir Academia' }))
    expect(screen.queryByText('Academia')).not.toBeInTheDocument()
  })

  it('says so when nothing is finished', () => {
    render(<HistoryView tasks={[]} now={now} onChange={() => {}} />)
    expect(screen.getByText('Nenhuma tarefa concluída ainda')).toBeInTheDocument()
  })
})
