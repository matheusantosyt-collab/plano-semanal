import { describe, it, expect, vi } from 'vitest'
import { useState } from 'react'
import { render, screen, within, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MonthView } from './MonthView'
import { AgendaView } from './AgendaView'
import { emptyData, type AppData, type Task } from '../../../core/types'

const now = new Date(2026, 11, 17, 10)
const task = (id: string, day: string, over: Partial<Task> = {}): Task => ({
  id, title: id, day, due: `${day}T23:59:59`, steps: [], state: 'pending', ...over
})

function Month({ initial, onOpenWeek = vi.fn() }: { initial: AppData; onOpenWeek?: (d: string) => void }) {
  const [data, setData] = useState(initial)
  return (
    <MonthView
      data={data}
      now={now}
      monthKey="2026-12-01"
      events={[{ id: 'e', title: 'Natal', day: '2026-12-25', allDay: true }]}
      onChange={(fn) => setData(fn)}
      onOpenWeek={onOpenWeek}
    />
  )
}

describe('MonthView', () => {
  it('shows the whole month with tasks and events on their days', () => {
    render(<Month initial={{ ...emptyData, tasks: [task('Dentista', '2026-12-18', { due: '2026-12-18T14:00:00' })] }} />)
    expect(screen.getAllByRole('button', { name: /Abrir a semana de/ })).toHaveLength(35)
    const fri = within(screen.getByTestId('month-2026-12-18'))
    expect(fri.getByText('Dentista')).toBeInTheDocument()
    expect(fri.getByText('14:00')).toBeInTheDocument()
    expect(within(screen.getByTestId('month-2026-12-25')).getByText('Natal')).toBeInTheDocument()
  })

  it('more than 3 items collapse into "+N", which opens the week', async () => {
    const onOpenWeek = vi.fn()
    const many = ['a', 'b', 'c', 'd', 'e'].map((id) => task(id, '2026-12-21'))
    render(<Month initial={{ ...emptyData, tasks: many }} onOpenWeek={onOpenWeek} />)
    const cell = within(screen.getByTestId('month-2026-12-21'))
    expect(cell.queryByText('d')).not.toBeInTheDocument()
    await userEvent.click(cell.getByRole('button', { name: '+2 itens' }))
    expect(onOpenWeek).toHaveBeenCalledWith('2026-12-21')
  })

  it('dragging a task to another day moves it', () => {
    render(<Month initial={{ ...emptyData, tasks: [task('Mercado', '2026-12-18')] }} />)
    const store: Record<string, string> = {}
    const dataTransfer = { setData: (k: string, v: string) => (store[k] = v), getData: (k: string) => store[k] }
    fireEvent.dragStart(screen.getByText('Mercado').closest('li')!, { dataTransfer })
    fireEvent.drop(screen.getByTestId('month-2026-12-29'), { dataTransfer })
    expect(within(screen.getByTestId('month-2026-12-29')).getByText('Mercado')).toBeInTheDocument()
  })

  it('the + button opens the small form to add on that day', async () => {
    render(<Month initial={emptyData} />)
    await userEvent.click(screen.getByRole('button', { name: 'Nova tarefa em 22/12' }))
    await userEvent.keyboard('Feira{Enter}')
    expect(within(screen.getByTestId('month-2026-12-22')).getByText('Feira')).toBeInTheDocument()
  })
})

describe('AgendaView', () => {
  function Agenda({ initial }: { initial: Task[] }) {
    const [data, setData] = useState<AppData>({ ...emptyData, tasks: initial })
    return <AgendaView tasks={data.tasks} now={now} days={30} onChange={(fn) => setData(fn)} onMore={() => {}} />
  }

  it('lists the coming days in order, and completing takes the task out', async () => {
    render(
      <Agenda
        initial={[
          task('Prova', '2026-12-28'),
          task('Dentista', '2026-12-18', { due: '2026-12-18T14:00:00' }),
          task('Hoje mesmo', '2026-12-17')
        ]}
      />
    )
    const titles = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(titles).toEqual(['Hoje1', 'Amanhã1', 'Seg, 28 de dez1'])
    expect(within(screen.getByRole('region', { name: 'Amanhã' })).getByText('14:00')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Concluir Prova' }))
    expect(screen.queryByText('Prova')).not.toBeInTheDocument()
  })

  it('says so when nothing is coming', () => {
    render(<Agenda initial={[]} />)
    expect(screen.getByText('Nada marcado para os próximos 30 dias.')).toBeInTheDocument()
  })
})
