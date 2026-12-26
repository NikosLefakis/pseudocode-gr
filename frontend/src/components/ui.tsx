import type { ButtonHTMLAttributes, ReactNode } from 'react'

export const isMac = /Mac|iPhone|iPad/.test(navigator.platform)
export const MOD = isMac ? '⌘' : 'Ctrl '

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement>

export const PANEL_BUTTON = 'min-h-[40px] rounded-[5px] border border-mute px-4 font-semibold enabled:hover:bg-hover disabled:opacity-50'

/** Κουμπί με περίγραμμα, για ενέργειες μέσα στα πάνελ. */
export const PanelButton = ({ className = '', ...props }: ButtonProps) => (
  <button type="button" {...props} className={`${PANEL_BUTTON} ${className}`} />
)

export const IconButton = ({ label, children, className = '', ...props }: ButtonProps & { label: string }) => (
  <button type="button" aria-label={label} title={label} {...props}
    className={`icon-button flex h-8 w-8 shrink-0 items-center justify-center rounded text-mute hover:bg-hover ${className}`}>
    {children}
  </button>
)

export const PaneTitle = ({ children }: { children: ReactNode }) => (
  <h2 className="px-4 pb-2 text-[15px] font-bold">{children}</h2>
)
