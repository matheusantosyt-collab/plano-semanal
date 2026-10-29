import { describe, it, expect, vi } from 'vitest'
import { useState } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Board } from './Board'
import { TodayView } from './TodayView'
import { CalendarSettings } from './CalendarSettings'
import { emptyData, type AppData, type CalendarSource } from '../../../core/types'
import type { CalEvent } from '../../../core/ics'

const now = new Date(2026, 9, 28, 10, 0)
const events: CalEvent[] = [
  { id: 'e1', title: 'Dentista', day: '2026-10-28', time: '09:30', allDay: false },
  { id: 'e2', title: 'Feriado', day: '2026-10-28', allDay: true }
]

describe('events on the board', () => {
  function Harness() {
    const [data, setData] = useState<AppData>(emptyData)
    return (
      <Board data={data} now={now} weekStartKey="2026-10-26" events={events} onChange={(fn) => setData(fn)} />
    )
  }

  it('shows each event in its day, with the time when it has one', () => {
    render(<Harness />)
    const col = within(screen.getByTestId('column-2026-10-28'))
    expect(col.getByText('Dentista')).toBeInTheDocument()
    expect(col.getByText('09:30')).toBeInTheDocument()
    expect(col.getByText('Feriado')).toBeInTheDocument()
    expect(within(screen.getByTestId('column-2026-10-29')).queryByText('Dentista')).not.toBeInTheDocument()
  })

  it('events are not draggable and have no complete button', () => {
    render(<Harness />)
    const chips = screen.getAllByTestId('event')
    expect(chips).toHaveLength(2)
    for (const chip of chips) expect(chip).not.toHaveAttribute('draggable', 'true')
    expect(screen.queryByRole('button', { name: /Concluir Dentista/ })).not.toBeInTheDocument()
  })
})

describe('events in the Today view', () => {
  it('lists today events in an agenda block', () => {
    render(<TodayView data={emptyData} now={now} events={events} onChange={() => {}} />)
    const agenda = within(screen.getByRole('region', { name: 'Agenda de hoje' }))
    expect(agenda.getByText('Dentista')).toBeInTheDocument()
    expect(agenda.getByText('Feriado')).toBeInTheDocument()
  })
  it('shows no agenda block when there are no events today', () => {
    render(<TodayView data={emptyData} now={now} events={[]} onChange={() => {}} />)
    expect(screen.queryByRole('region', { name: 'Agenda de hoje' })).not.toBeInTheDocument()
  })
})

describe('CalendarSettings', () => {
  const source: CalendarSource = { id: 'a', name: 'Trabalho', url: 'https://calendar.example.com/a.ics' }
  const setup = (over: Partial<Parameters<typeof CalendarSettings>[0]> = {}) => {
    const props = {
      sources: [] as CalendarSource[],
      status: {},
      errors: {},
      onAdd: vi.fn(),
      onRemove: vi.fn(),
      onRefresh: vi.fn(),
      ...over
    }
    render(<CalendarSettings {...props} />)
    return props
  }
  const open = () => userEvent.click(screen.getByRole('button', { name: 'Calendários' }))

  it('is closed until the button is pressed', async () => {
    setup()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await open()
    expect(screen.getByRole('dialog', { name: 'Calendários' })).toBeInTheDocument()
  })

  it('explains where to find the iCal address', async () => {
    setup()
    await open()
    expect(screen.getByText(/formato iCal/)).toBeInTheDocument()
  })

  it('adds a calendar with a name and an address', async () => {
    const props = setup()
    await open()
    await userEvent.type(screen.getByLabelText('Nome do calendário'), 'Trabalho')
    await userEvent.type(screen.getByLabelText('Endereço iCal (.ics)'), 'webcal://calendar.example.com/a.ics')
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar calendário' }))
    expect(props.onAdd).toHaveBeenCalledWith('Trabalho', 'https://calendar.example.com/a.ics')
  })

  it('a missing name falls back to a generic one', async () => {
    const props = setup()
    await open()
    await userEvent.type(screen.getByLabelText('Endereço iCal (.ics)'), 'https://calendar.example.com/a.ics{Enter}')
    expect(props.onAdd).toHaveBeenCalledWith('Calendário', 'https://calendar.example.com/a.ics')
  })

  it('rejects an invalid address with a clear message and adds nothing', async () => {
    const props = setup()
    await open()
    await userEvent.type(screen.getByLabelText('Endereço iCal (.ics)'), 'http://calendar.example.com/a.ics')
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar calendário' }))
    expect(screen.getByRole('alert')).toHaveTextContent('https://')
    expect(props.onAdd).not.toHaveBeenCalled()
  })

  it('lists calendars with their status', async () => {
    setup({
      sources: [source, { ...source, id: 'b', name: 'Pessoal' }, { ...source, id: 'c', name: 'Velho' }],
      status: { a: 'ok', b: 'cached', c: 'error' },
      errors: { c: 'O servidor respondeu 404' }
    })
    await open()
    expect(screen.getByText('Trabalho')).toBeInTheDocument()
    expect(screen.getByText('Atualizado')).toBeInTheDocument()
    expect(screen.getByText('Sem conexão: usando a última cópia')).toBeInTheDocument()
    expect(screen.getByText(/O servidor respondeu 404/)).toBeInTheDocument()
  })

  it('removes a calendar and refreshes on demand', async () => {
    const props = setup({ sources: [source], status: { a: 'ok' } })
    await open()
    await userEvent.click(screen.getByRole('button', { name: 'Remover calendário Trabalho' }))
    expect(props.onRemove).toHaveBeenCalledWith('a')
    await userEvent.click(screen.getByRole('button', { name: 'Atualizar agora' }))
    expect(props.onRefresh).toHaveBeenCalled()
  })

  it('closes with Escape', async () => {
    setup()
    await open()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
