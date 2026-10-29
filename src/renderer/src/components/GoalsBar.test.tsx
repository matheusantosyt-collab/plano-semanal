import { describe, it, expect, vi } from 'vitest'
import { useState } from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GoalsBar } from './GoalsBar'
import { TodayView } from './TodayView'
import { ViewSwitch } from './ViewSwitch'
import { Board } from './Board'
import { emptyData, type AppData, type Goal, type Task } from '../../../core/types'

const now = new Date(2026, 9, 28, 10, 0)
const task = (over: Partial<Task> = {}): Task => ({
  id: 't1',
  title: 'Relatório',
  day: '2026-10-28',
  due: '2026-10-28T23:59:59',
  steps: [],
  state: 'pending',
  ...over
})
const goal = (over: Partial<Goal> = {}): Goal => ({
  id: 'g1',
  title: 'Treinar',
  target: 3,
  weekStart: '2026-10-26',
  ...over
})

describe('GoalsBar', () => {
  it('shows progress as done/target from linked finished tasks', () => {
    const tasks = [task({ id: 'a', goalId: 'g1', state: 'done' }), task({ id: 'b', goalId: 'g1' })]
    render(<GoalsBar goals={[goal()]} tasks={tasks} onAdd={() => {}} onRemove={() => {}} />)
    expect(screen.getByText('Treinar (1/3)')).toBeInTheDocument()
  })

  it('a goal with no tasks shows 0/target', () => {
    render(<GoalsBar goals={[goal()]} tasks={[]} onAdd={() => {}} onRemove={() => {}} />)
    expect(screen.getByText('Treinar (0/3)')).toBeInTheDocument()
  })

  it('adds a goal with title and target', async () => {
    const onAdd = vi.fn()
    render(<GoalsBar goals={[]} tasks={[]} onAdd={onAdd} onRemove={() => {}} />)
    await userEvent.type(screen.getByPlaceholderText('Nova meta'), 'Estudar')
    const target = screen.getByLabelText('Quantidade')
    await userEvent.clear(target)
    await userEvent.type(target, '5')
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar meta' }))
    expect(onAdd).toHaveBeenCalledWith('Estudar', 5)
  })

  it('refuses a sixth goal', async () => {
    const onAdd = vi.fn()
    const five = Array.from({ length: 5 }, (_, i) => goal({ id: `g${i}`, title: `Meta ${i}` }))
    render(<GoalsBar goals={five} tasks={[]} onAdd={onAdd} onRemove={() => {}} />)
    await userEvent.type(screen.getByPlaceholderText('Nova meta'), 'Extra{Enter}')
    expect(onAdd).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Adicionar meta' })).toBeDisabled()
  })

  it('removes a goal', async () => {
    const onRemove = vi.fn()
    render(<GoalsBar goals={[goal()]} tasks={[]} onAdd={() => {}} onRemove={onRemove} />)
    await userEvent.click(screen.getByRole('button', { name: 'Remover meta Treinar' }))
    expect(onRemove).toHaveBeenCalledWith('g1')
  })
})

describe('linking a task to a goal', () => {
  function Harness({ initial }: { initial: AppData }) {
    const [data, setData] = useState(initial)
    return (
      <>
        <Board
          data={data}
          now={now}
          weekStartKey="2026-10-26"
          goals={data.goals}
          onChange={(fn) => setData(fn)}
        />
        <output data-testid="linked">{data.tasks[0].goalId ?? 'none'}</output>
      </>
    )
  }
  it('choosing a goal on the card links the task', async () => {
    render(<Harness initial={{ ...emptyData, tasks: [task()], goals: [goal()] }} />)
    await userEvent.selectOptions(screen.getByLabelText('Meta de Relatório'), 'g1')
    expect(screen.getByTestId('linked')).toHaveTextContent('g1')
  })
})

describe('TodayView', () => {
  const data = (tasks: Task[]): AppData => ({ ...emptyData, tasks })
  it('lists only today tasks with their checklist visible', () => {
    const steps = [{ id: 's', text: 'Coletar dados', done: false }]
    render(
      <TodayView
        data={data([
          task({ steps }),
          task({ id: 't2', title: 'Amanhã', day: '2026-10-29', due: '2026-10-29T23:59:59' })
        ])}
        now={now}
        onChange={() => {}}
      />
    )
    expect(screen.getByText('Relatório')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Coletar dados' })).toBeVisible()
    expect(screen.queryByText('Amanhã')).not.toBeInTheDocument()
  })
  it('says there is nothing for today when empty', () => {
    render(<TodayView data={data([])} now={now} onChange={() => {}} />)
    expect(screen.getByText('Nada para hoje')).toBeInTheDocument()
  })
})

describe('ViewSwitch', () => {
  it('buttons switch the view', async () => {
    const onChange = vi.fn()
    render(<ViewSwitch view="week" onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: 'Hoje' }))
    expect(onChange).toHaveBeenCalledWith('today')
  })
  it('Ctrl+H toggles the view', () => {
    const onChange = vi.fn()
    render(<ViewSwitch view="today" onChange={onChange} />)
    fireEvent.keyDown(window, { key: 'h', ctrlKey: true })
    expect(onChange).toHaveBeenCalledWith('week')
  })
})
