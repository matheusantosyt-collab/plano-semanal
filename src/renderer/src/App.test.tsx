import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { addDays, dayKey, weekStart } from '../../core/dates'
import { newTask } from '../../core/tasks'
import { emptyData, type AppData } from '../../core/types'

const boot = (reducedEffects: boolean): AppData => ({
  ...emptyData,
  tasks: [newTask('Teste', dayKey(new Date()))],
  settings: { ...emptyData.settings, reducedEffects }
})

beforeEach(() => {
  ;(window as unknown as { api: unknown }).api = {
    load: vi.fn(),
    save: vi.fn().mockResolvedValue(undefined),
    notify: vi.fn().mockResolvedValue(undefined),
    setLaunchAtLogin: vi.fn().mockResolvedValue(undefined)
  }
})

const open = async (data: AppData) => {
  ;(window.api.load as ReturnType<typeof vi.fn>).mockResolvedValue(data)
  render(<App />)
  await waitFor(() => expect(screen.getByRole('button', { name: 'Concluir Teste' })).toBeInTheDocument())
}

describe('App visual effects', () => {
  it('completing a task plays the celebration when effects are on', async () => {
    await open(boot(false))
    await userEvent.click(screen.getByRole('button', { name: 'Concluir Teste' }))
    expect(document.querySelector('.celebration')).not.toBeNull()
    expect(document.querySelector('.app--reduced')).toBeNull()
  })

  it('reduced effects: no celebration, and the app is marked reduced', async () => {
    await open(boot(true))
    await userEvent.click(screen.getByRole('button', { name: 'Concluir Teste' }))
    expect(document.querySelector('.celebration')).toBeNull()
    expect(document.querySelector('.app--reduced')).not.toBeNull()
  })
})

describe('App save errors', () => {
  it('tells the user when saving fails', async () => {
    await open(boot(true))
    ;(window.api.save as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('ENOSPC'))
    await userEvent.click(screen.getByRole('button', { name: 'Concluir Teste' }))
    expect(await screen.findByText(/Não foi possível salvar/, {}, { timeout: 3000 })).toBeInTheDocument()
  })
})

describe('App week browsing', () => {
  it('Today view keeps this week goals after browsing another week', async () => {
    const data = {
      ...boot(true),
      goals: [{ id: 'g', title: 'Treinar', target: 3, weekStart: weekStart(new Date()) }]
    }
    await open(data)
    expect(screen.getByText('Treinar (0/3)')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Próxima semana' }))
    expect(screen.queryByText('Treinar (0/3)')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Hoje' }))
    expect(screen.getByText('Treinar (0/3)')).toBeInTheDocument()
  })

  it('quick add defaults to the first day of the week being browsed', async () => {
    await open(boot(true))
    await userEvent.click(screen.getByRole('button', { name: 'Próxima semana' }))
    expect(screen.getByLabelText('Dia da tarefa')).toHaveValue(addDays(weekStart(new Date()), 7))
  })
})

describe('App calendar', () => {
  const source = { id: 'c', name: 'Trabalho', url: 'https://calendar.example.com/a.ics' }
  const icsToday = () =>
    [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'UID:1',
      'SUMMARY:Feriado',
      `DTSTART;VALUE=DATE:${dayKey(new Date()).replaceAll('-', '')}`,
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n')

  it('shows events from a followed calendar on their day', async () => {
    ;(window.api as unknown as Record<string, unknown>).fetchCalendar = vi
      .fn()
      .mockResolvedValue({ text: icsToday(), fromCache: false })
    await open({ ...boot(true), calendars: [source] })
    expect(await screen.findByText('Feriado')).toBeInTheDocument()
  })

  it('adding a calendar in the dialog saves it with the data', async () => {
    ;(window.api as unknown as Record<string, unknown>).fetchCalendar = vi
      .fn()
      .mockResolvedValue({ text: 'BEGIN:VCALENDAR\r\nEND:VCALENDAR', fromCache: false })
    await open(boot(true))
    await userEvent.click(screen.getByRole('button', { name: 'Calendários' }))
    await userEvent.type(screen.getByLabelText('Nome do calendário'), 'Trabalho')
    await userEvent.type(screen.getByLabelText('Endereço iCal (.ics)'), 'https://calendar.example.com/a.ics')
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar calendário' }))
    expect(screen.getByText('Trabalho')).toBeInTheDocument()
    await waitFor(
      () => {
        const calls = (window.api.save as ReturnType<typeof vi.fn>).mock.calls
        expect(calls.at(-1)?.[0].calendars).toEqual([
          expect.objectContaining({ name: 'Trabalho', url: 'https://calendar.example.com/a.ics' })
        ])
      },
      { timeout: 3000 }
    )
  })
})
