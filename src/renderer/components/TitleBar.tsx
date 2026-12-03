import { useEffect, useRef, useState } from 'react'
import { formatKeys, isMac, MENUS, type Command } from '../commands'
import { APP_ICON_SVG } from '../icons'
import { useApp } from '../stores/app'

/**
 * Barra de título própria: menus à esquerda, ícone + nome centralizados.
 * Os botões da janela (Windows/Linux) são os nativos sobrepostos à direita.
 */
export function TitleBar(): JSX.Element {
  const [open, setOpen] = useState<number | null>(null)
  const [hi, setHi] = useState(-1)
  const bar = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open === null) return
    const close = (e: MouseEvent): void => {
      if (!bar.current?.contains(e.target as Node)) setOpen(null)
    }
    const key = (e: KeyboardEvent): void => {
      const items = MENUS[open].items
      const step = (d: number): void => {
        let i = hi
        do i = (i + d + items.length) % items.length
        while (items[i] === 'sep')
        setHi(i)
      }
      if (e.key === 'Escape') setOpen(null)
      else if (e.key === 'ArrowDown') step(1)
      else if (e.key === 'ArrowUp') step(-1)
      else if (e.key === 'ArrowRight') { setOpen((open + 1) % MENUS.length); setHi(-1) }
      else if (e.key === 'ArrowLeft') { setOpen((open - 1 + MENUS.length) % MENUS.length); setHi(-1) }
      else if (e.key === 'Enter' && hi >= 0 && items[hi] !== 'sep') run(items[hi] as Command)
      else return
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener('mousedown', close)
    window.addEventListener('keydown', key, true)
    return () => {
      window.removeEventListener('mousedown', close)
      window.removeEventListener('keydown', key, true)
    }
  }, [open, hi]) // eslint-disable-line react-hooks/exhaustive-deps

  const run = (cmd: Command): void => {
    if (cmd.enabled && !cmd.enabled()) return
    setOpen(null)
    // deixa o menu fechar antes (ex.: confirm() ou foco em campos)
    setTimeout(cmd.run, 0)
  }

  return (
    <header className={'titlebar' + (isMac() ? ' mac' : '')} ref={bar}>
      <nav className="menubar" role="menubar">
        {MENUS.map((m, i) => (
          <div key={m.label} className="menu-root">
            <button
              role="menuitem"
              aria-haspopup="true"
              aria-expanded={open === i}
              className={'menu-label' + (open === i ? ' open' : '')}
              onMouseDown={(e) => {
                e.preventDefault()
                setOpen(open === i ? null : i)
                setHi(-1)
              }}
              onMouseEnter={() => open !== null && open !== i && (setOpen(i), setHi(-1))}
            >
              {m.label}
            </button>
            {open === i && (
              <div className="menu-pop" role="menu">
                {m.items.map((it, j) =>
                  it === 'sep' ? (
                    <div key={j} className="menu-sep" role="separator" />
                  ) : (
                    <div
                      key={it.id + j}
                      role="menuitem"
                      aria-disabled={it.enabled ? !it.enabled() : false}
                      className={'menu-item' + (hi === j ? ' hi' : '') + (it.enabled && !it.enabled() ? ' disabled' : '')}
                      onMouseEnter={() => setHi(j)}
                      onMouseUp={() => run(it)}
                    >
                      <span>{it.label}</span>
                      {it.keys && <span className="menu-keys">{formatKeys(it.keys)}</span>}
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        ))}
      </nav>
      <div className="app-title" aria-label="Rekest">
        <span className="app-icon" dangerouslySetInnerHTML={{ __html: APP_ICON_SVG }} />
        <span>Rekest</span>
      </div>
    </header>
  )
}

const ICON = {
  client: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 8h13M13 4l4 4-4 4" />
      <path d="M20 16H7M11 12l-4 4 4 4" />
    </svg>
  ),
  proxy: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  ),
  settings: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </svg>
  )
}

/** Barra vertical de navegação entre as áreas do app. */
export function ActivityBar(): JSX.Element {
  const { view, setView, proxy, update, settingsOpen, openSettings } = useApp()
  const item = (id: 'client' | 'proxy' | 'settings', title: string, badge?: boolean): JSX.Element => (
    <button
      className={'activity' + ((id === 'settings' ? settingsOpen : view === id && !settingsOpen) ? ' active' : '')}
      title={title}
      aria-label={title}
      onClick={() => (id === 'settings' ? openSettings() : setView(id))}
    >
      {ICON[id]}
      {badge && <span className="activity-dot" />}
    </button>
  )
  return (
    <nav className="activitybar">
      {item('client', 'Cliente de API (Ctrl+1)')}
      {item('proxy', 'Proxy & Mock (Ctrl+2)', proxy.running)}
      <span className="spacer" />
      {item('settings', 'Configurações (Ctrl+,)', update.state === 'available' || update.state === 'downloaded')}
    </nav>
  )
}
