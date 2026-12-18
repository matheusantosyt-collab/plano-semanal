import { useEffect, useState } from 'react'
import { weekdaysLabel } from '../../../core/routines'
import type { Routine, Settings } from '../../../core/types'
import { Icon } from './Icon'
import { runningInBrowser } from '../webApi'

interface Props {
  settings: Settings
  onChange: (next: Settings) => void
  routines?: Routine[]
  onRemoveRoutine?: (id: string) => void
  /** Folder where the data file is. */
  dataDir?: string
  onBackup?: () => void
  onRestore?: () => void
  onMoveData?: () => void
  onShowReview?: () => void
  onShowShortcuts?: () => void
}

type Key = keyof Settings

const ROWS: Array<{ key: Key; label: string }> = [
  { key: 'reducedEffects', label: 'Efeitos reduzidos' },
  { key: 'sound', label: 'Som dos avisos' },
  { key: 'launchAtLogin', label: 'Iniciar com o Windows' },
  { key: 'startHidden', label: 'Ao iniciar com o Windows, ficar só na bandeja' }
]
// In the browser there is no Windows start-up to control.
const DESKTOP_ONLY: Key[] = ['launchAtLogin', 'startHidden']

export function SettingsMenu({
  settings,
  onChange,
  routines = [],
  onRemoveRoutine,
  dataDir,
  onBackup,
  onRestore,
  onMoveData,
  onShowReview,
  onShowShortcuts
}: Props) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const toggle = (key: Key): void => {
    const next = { ...settings, [key]: !settings[key] }
    if (key === 'launchAtLogin' || key === 'startHidden') {
      void Promise.resolve(window.api.setLaunchAtLogin(next.launchAtLogin, next.startHidden)).catch(() => {})
    }
    onChange(next)
  }
  const run = (fn?: () => void) => () => {
    setOpen(false)
    fn?.()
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
          {ROWS.map(({ key, label }) =>
            (key === 'startHidden' && !settings.launchAtLogin) || (runningInBrowser() && DESKTOP_ONLY.includes(key)) ? null : (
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
            )
          )}

          {routines.length > 0 && (
            <section className="settings-section" aria-label="Rotinas">
              <b>Rotinas</b>
              <ul className="routine-list">
                {routines.map((r) => (
                  <li key={r.id}>
                    <span>
                      {r.title}
                      <small>
                        {weekdaysLabel(r.weekdays)}
                        {r.time ? ` · ${r.time}` : ''}
                      </small>
                    </span>
                    <button
                      className="icon-btn"
                      aria-label={`Parar rotina ${r.title}`}
                      onClick={() => onRemoveRoutine?.(r.id)}
                    >
                      <Icon name="close" size={13} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {onBackup && (
            <section className="settings-section" aria-label="Seus dados">
              <b>Seus dados</b>
              {dataDir && (
                <small className="settings-path" title={dataDir}>
                  {dataDir}
                </small>
              )}
              <div className="settings-actions">
                <button className="chip-btn" onClick={run(onBackup)}>
                  Fazer backup
                </button>
                <button className="chip-btn" onClick={run(onRestore)}>
                  Restaurar backup
                </button>
                {onMoveData && (
                  <button className="chip-btn" onClick={run(onMoveData)}>
                    Mudar pasta
                  </button>
                )}
              </div>
            </section>
          )}

          {(onShowReview || onShowShortcuts) && (
            <div className="settings-actions settings-section">
              {onShowReview && (
                <button className="chip-btn" onClick={run(onShowReview)}>
                  Resumo da semana
                </button>
              )}
              {onShowShortcuts && (
                <button className="chip-btn" onClick={run(onShowShortcuts)}>
                  Atalhos (F1)
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
