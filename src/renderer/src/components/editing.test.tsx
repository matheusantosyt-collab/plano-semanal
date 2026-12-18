import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useState } from 'react'
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { Board } from './Board'
import { dayKey } from '../../../core/dates'
import { newTask } from '../../../core/tasks'
import { emptyData, type AppData, type Task } from '../../../core/types'

const now = new Date(2026, 9, 28, 10, 0)
const task = (over: Partial<Task> = {}): Task => ({
  id: 't1',
  title: 'Relatório',
  day: '2026-10-28',
  due: '2026-10-28T23:59:59',
  steps: [{ id: 'a', text: 'Coletar', done: false }],
  state: 'pending',
  ...over
})

function Harness({ initial }: { initial: AppData }) {
  const [data, setData] = useState(initial)
  return <Board data={data} now={now} weekStartKey="2026-10-26" onChange={(fn) => setData(fn)} />
}
const board = (tasks: Task[]) => render(<Harness initial={{ ...emptyData, tasks }} />)

describe('editing a card', () => {
  it('the pencil renames the task; Enter saves', async () => {
    board([task()])
    await userEvent.click(screen.getByRole('button', { name: 'Renomear Relatório' }))
    const field = screen.getByLabelText('Nome de Relatório')
    await userEvent.clear(field)
    await userEvent.type(field, 'Relatório final{Enter}')
    expect(screen.getByRole('heading', { name: 'Relatório final' })).toBeInTheDocument()
  })

  it('double-clicking the title edits it; Esc keeps the old name', async () => {
    board([task()])
    await userEvent.dblClick(screen.getByRole('heading', { name: 'Relatório' }))
    await userEvent.type(screen.getByLabelText('Nome de Relatório'), ' xyz{Escape}')
    expect(screen.getByRole('heading', { name: 'Relatório' })).toBeInTheDocument()
  })

  it('a blank name is not saved', async () => {
    board([task()])
    await userEvent.click(screen.getByRole('button', { name: 'Renomear Relatório' }))
    await userEvent.clear(screen.getByLabelText('Nome de Relatório'))
    await userEvent.keyboard('{Enter}')
    expect(screen.getByRole('heading', { name: 'Relatório' })).toBeInTheDocument()
  })

  it('a card being edited cannot be dragged', async () => {
    board([task()])
    await userEvent.click(screen.getByRole('button', { name: 'Renomear Relatório' }))
    expect(screen.getByTestId('card-t1')).toHaveAttribute('draggable', 'false')
  })

  it('a step can be edited and keeps its check', async () => {
    board([task({ steps: [{ id: 'a', text: 'Coletar', done: true }] })])
    await userEvent.click(screen.getByRole('button', { name: 'Editar passo Coletar' }))
    const field = screen.getByLabelText('Texto do passo Coletar')
    await userEvent.clear(field)
    await userEvent.type(field, 'Coletar dados{Enter}')
    expect(screen.getByRole('checkbox', { name: 'Coletar dados' })).toBeChecked()
  })

  it('a step can be removed', async () => {
    board([task()])
    await userEvent.click(screen.getByRole('button', { name: 'Remover passo Coletar' }))
    expect(screen.queryByRole('checkbox', { name: 'Coletar' })).not.toBeInTheDocument()
  })
})

describe('undo a removal (App)', () => {
  beforeEach(() => {
    ;(window as unknown as { api: unknown }).api = {
      load: vi.fn().mockResolvedValue({
        ...emptyData,
        tasks: [newTask('Primeira', dayKey(new Date())), newTask('Teste', dayKey(new Date()))],
        settings: { ...emptyData.settings, reducedEffects: true }
      }),
      save: vi.fn().mockResolvedValue(undefined),
      notify: vi.fn().mockResolvedValue(undefined),
      setLaunchAtLogin: vi.fn().mockResolvedValue(undefined)
    }
  })
  const open = async () => {
    render(<App />)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Remover Teste' })).toBeInTheDocument())
  }

  it('Desfazer brings the task back', async () => {
    await open()
    await userEvent.click(screen.getByRole('button', { name: 'Remover Teste' }))
    expect(screen.queryByRole('heading', { name: 'Teste' })).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Tarefa removida: Teste')
    await userEvent.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(screen.getByRole('heading', { name: 'Teste' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Desfazer' })).not.toBeInTheDocument()
  })

  it('Ctrl+Z outside a text field also undoes', async () => {
    await open()
    await userEvent.click(screen.getByRole('button', { name: 'Remover Teste' }))
    fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true })
    expect(screen.getByRole('heading', { name: 'Teste' })).toBeInTheDocument()
  })

  it('the offer goes away after a few seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      await open()
      fireEvent.click(screen.getByRole('button', { name: 'Remover Teste' }))
      expect(screen.getByRole('button', { name: 'Desfazer' })).toBeInTheDocument()
      act(() => vi.advanceTimersByTime(6500))
      expect(screen.queryByRole('button', { name: 'Desfazer' })).not.toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })
})
