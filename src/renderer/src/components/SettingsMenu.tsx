import { useEffect, useState } from 'react'
import type { Settings } from '../../../core/types'
import { Icon } from './Icon'

interface Props {
  settings: Settings
  onChange: (next: Settings) => void
}

const ROWS: Array<{ key: keyof Settings; label: string }> = [
  { key: 'reducedEffects', label: 'Efeitos reduzidos' },
  { key: 'sound', label: 'Som dos avisos' },
  { key: 'launchAtLogin', label: 'Iniciar com o Windows' }
]

export function SettingsMenu({ settings, onChange }: Props) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const toggle = (key: keyof Settings): void => {
    const value = !settings[key]
    if (key === 'launchAtLogin') void Promise.resolve(window.api.setLaunchAtLogin(value)).catch(() => {})
    onChange({ ...settings, [key]: value })
  }

  return (
    <div className="settings">
      <button
        className="icon-action"
        aria-label="Configurações"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Icon name="sliders" />
      </button>
      {open && (
        <div className="settings-panel">
          {ROWS.map(({ key, label }) => (
            <button
              key={key}
              role="switch"
              aria-checked={settings[key]}
              aria-label={label}
              className="switch-row"
              onClick={() => toggle(key)}
            >
              <span>{label}</span>
              <i className="switch-track" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
