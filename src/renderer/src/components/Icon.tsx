const PATHS = {
  check: 'M5 12.5l4.5 4.5L19 7.5',
  close: 'M6 6l12 12M18 6L6 18',
  'chevron-left': 'M14.5 6l-6 6 6 6',
  'chevron-right': 'M9.5 6l6 6-6 6',
  sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M13 4.5v5M7 14.5v5',
  calendar:
    'M4.5 6.5A1.5 1.5 0 016 5h12a1.5 1.5 0 011.5 1.5v11A1.5 1.5 0 0118 19H6a1.5 1.5 0 01-1.5-1.5v-11zM4.5 10h15M8.5 3.5v3M15.5 3.5v3',
  play: 'M8.5 5.5v13l10-6.5z',
  pause: 'M9 6v12M15 6v12',
  undo: 'M9 14l-4-4 4-4M5 10h9a5 5 0 010 10h-3',
  plus: 'M12 5v14M5 12h14',
  pencil: 'M5 19h3.5L18.5 9 15 5.5 5 15.5V19zM12.5 8l3.5 3.5'
} as const

export type IconName = keyof typeof PATHS

/** Drawn icons, one consistent 1.75 stroke. Decorative: the parent button carries the label. */
export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
