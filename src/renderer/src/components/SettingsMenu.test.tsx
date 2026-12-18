import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SettingsMenu } from './SettingsMenu'
import type { Settings } from '../../../core/types'

const settings: Settings = { launchAtLogin: true, sound: true, reducedEffects: false, startHidden: true }
let setLaunchAtLogin: ReturnType<typeof vi.fn>

beforeEach(() => {
  setLaunchAtLogin = vi.fn().mockResolvedValue(undefined)
  ;(window as unknown as { api: unknown }).api = { setLaunchAtLogin }
})

describe('SettingsMenu', () => {
  it('is closed until the button is pressed, then shows the three switches', async () => {
    render(<SettingsMenu settings={settings} onChange={() => {}} />)
    expect(screen.queryByRole('switch', { name: 'Efeitos reduzidos' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Configurações' }))
    expect(screen.getByRole('switch', { name: 'Efeitos reduzidos' })).not.toBeChecked()
    expect(screen.getByRole('switch', { name: 'Som dos avisos' })).toBeChecked()
    expect(screen.getByRole('switch', { name: 'Iniciar com o Windows' })).toBeChecked()
  })

  it('toggling reduced effects reports the new settings', async () => {
    const onChange = vi.fn()
    render(<SettingsMenu settings={settings} onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: 'Configurações' }))
    await userEvent.click(screen.getByRole('switch', { name: 'Efeitos reduzidos' }))
    expect(onChange).toHaveBeenCalledWith({ ...settings, reducedEffects: true })
  })

  it('toggling launch at login also tells the main process', async () => {
    const onChange = vi.fn()
    render(<SettingsMenu settings={settings} onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: 'Configurações' }))
    await userEvent.click(screen.getByRole('switch', { name: 'Iniciar com o Windows' }))
    expect(setLaunchAtLogin).toHaveBeenCalledWith(false, true)
    expect(onChange).toHaveBeenCalledWith({ ...settings, launchAtLogin: false })
  })

  it('closes with Escape', async () => {
    render(<SettingsMenu settings={settings} onChange={() => {}} />)
    await userEvent.click(screen.getByRole('button', { name: 'Configurações' }))
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('switch', { name: 'Som dos avisos' })).not.toBeInTheDocument()
  })
})
