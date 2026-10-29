import { describe, it, expect } from 'vitest'
import { useState } from 'react'
import { render, screen, within, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Board } from './Board'
import { clampMenuPosition } from './DayMenu'
import { emptyData, type AppData, type Task } from '../../../core/types'

const now = new Date(2026, 9, 28, 10, 0) // Wednesday
const withTask: AppData = {
  ...emptyData,
  tasks: [
    {
      id: 't1',
      title: 'Relatório',
      day: '2026-10-28',
      due: '2026-10-28T23:59:59',
      steps: [],
      state: 'pending'
    } satisfies Task
  ]
}

function Harness({ initial = emptyData }: { initial?: AppData }) {
  const [data, setData] = useState(initial)
  return <Board data={data} now={now} weekStartKey="2026-10-26" onChange={(fn) => setData(fn)} />
}

const rightClick = (dayKey: string, x = 300, y = 200) =>
  fireEvent.contextMenu(screen.getByTestId(`column-${dayKey}`), { clientX: x, clientY: y })

describe('right-click on a day', () => {
  it('opens a small form for that day with the title field focused', () => {
    render(<Harness />)
    rightClick('2026-10-30')
    expect(screen.getByRole('dialog', { name: 'Nova tarefa em Sex 30' })).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Título da tarefa')).toHaveFocus()
  })

  it('Enter adds the task to the clicked day and closes the form', async () => {
    render(<Harness />)
    rightClick('2026-10-30')
    await userEvent.type(screen.getByPlaceholderText('Título da tarefa'), 'Viagem{Enter}')
    expect(within(screen.getByTestId('column-2026-10-30')).getByText('Viagem')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('the optional hour becomes the deadline', async () => {
    render(<Harness />)
    rightClick('2026-10-30')
    fireEvent.change(screen.getByLabelText('Hora do prazo (opcional)'), { target: { value: '09:00' } })
    await userEvent.type(screen.getByPlaceholderText('Título da tarefa'), 'Reunião{Enter}')
    expect(screen.getByText('em 2 dias')).toBeInTheDocument()
    fireEvent.mouseEnter(screen.getByTestId('column-2026-10-30'))
    expect(screen.getByLabelText('Hora do prazo de Reunião')).toHaveValue('09:00')
  })

  it('the Adicionar button works too', async () => {
    render(<Harness />)
    rightClick('2026-10-31')
    await userEvent.type(screen.getByPlaceholderText('Título da tarefa'), 'Almoço')
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(within(screen.getByTestId('column-2026-10-31')).getByText('Almoço')).toBeInTheDocument()
  })

  it('a blank title adds nothing and keeps the form open', async () => {
    render(<Harness />)
    rightClick('2026-10-30')
    await userEvent.type(screen.getByPlaceholderText('Título da tarefa'), '   {Enter}')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.queryByText('em 2 dias')).not.toBeInTheDocument()
  })

  it('Escape closes the form', async () => {
    render(<Harness />)
    rightClick('2026-10-30')
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('clicking elsewhere closes the form', () => {
    render(<Harness />)
    rightClick('2026-10-30')
    fireEvent.mouseDown(document.body)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('right-clicking another day moves the form there, one at a time', () => {
    render(<Harness />)
    rightClick('2026-10-30')
    rightClick('2026-11-01')
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(screen.getByRole('dialog', { name: 'Nova tarefa em Dom 01' })).toBeInTheDocument()
  })

  it('works over a card too', () => {
    render(<Harness initial={withTask} />)
    fireEvent.contextMenu(screen.getByTestId('card-t1'), { clientX: 10, clientY: 10 })
    expect(screen.getByRole('dialog', { name: 'Nova tarefa em Qua 28' })).toBeInTheDocument()
  })

  it('keeps the native menu on text fields so copy and paste still work', () => {
    render(<Harness initial={withTask} />)
    fireEvent.contextMenu(screen.getByPlaceholderText('Novo passo'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('clampMenuPosition', () => {
  it('leaves a menu that fits where it is', () => {
    expect(clampMenuPosition(100, 100, 260, 160, 1400, 800)).toEqual({ left: 100, top: 100 })
  })
  it('pulls a menu back inside the right and bottom edges', () => {
    expect(clampMenuPosition(1350, 780, 260, 160, 1400, 800)).toEqual({ left: 1132, top: 632 })
  })
})
