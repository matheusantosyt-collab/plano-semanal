import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { dayKey } from '../../core/dates'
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
