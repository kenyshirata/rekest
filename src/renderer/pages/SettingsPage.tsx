import { useEffect, useRef, useState } from 'react'
import type { GitStatus, ReleaseNote } from '@shared/types'
import { THEMES, type Theme } from '../themes'
import { APP_ICONS } from '../icons'
import { Markdown } from '../components/Markdown'
import changelogMd from '../../../CHANGELOG.md?raw'
import { useApp } from '../stores/app'
import { api } from '../api'

export function SettingsPage(): JSX.Element {
  const { settings, updateSettings, chooseWorkspace, notify, history, settingsSection } = useApp()
  const scroller = useRef<HTMLDivElement>(null)

  // abre direto numa seção quando vem de um menu (ex.: Ajuda › Verificar atualizações)
  useEffect(() => {
    if (!settingsSection) return
    requestAnimationFrame(() => document.getElementById('set-' + settingsSection)?.scrollIntoView())
    useApp.setState({ settingsSection: null })
  }, [settingsSection])
  const [git, setGit] = useState<GitStatus | null>(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const refresh = (): void => {
    if (settings.workspace) void api.gitStatus().then(setGit)
  }
  useEffect(refresh, [settings.workspace]) // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (label: string, fn: () => Promise<string>): Promise<void> => {
    setBusy(true)
    try {
      await fn()
      notify(label)
    } catch (e) {
      notify((e as Error).message.replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), true)
    } finally {
      setBusy(false)
      refresh()
    }
  }

  return (
    <div className="settings-layout">
      <nav className="settings-nav">
        {SECTIONS.map(([id, label]) => (
          <button key={id} className="nav-item" onClick={() => document.getElementById('set-' + id)?.scrollIntoView({ behavior: 'smooth' })}>
            {label}
          </button>
        ))}
      </nav>
    <div className="settings" ref={scroller}>
      <h2>Configurações</h2>

      <section id="set-workspace">
        <h3>Workspace</h3>
        <p className="muted">Coleções, ambientes e regras ficam como arquivos de texto nesta pasta (<code>collections/</code>, <code>environments/</code>, <code>rules/</code>).</p>
        <div className="row">
          <code className="block grow">{settings.workspace ?? '(nenhum)'}</code>
          <button onClick={chooseWorkspace}>Trocar pasta…</button>
        </div>
      </section>

      <AppearanceSection />

      <UpdatesSection />

      <section id="set-history">
        <h3>Histórico</h3>
        <label className="radio">
          <input
            type="checkbox"
            checked={settings.persistHistory}
            onChange={async (e) => {
              await updateSettings({ persistHistory: e.target.checked })
              if (e.target.checked) await api.saveHistory(history)
            }}
          />
          Salvar histórico no workspace (history.json, ignorado pelo Git)
        </label>
      </section>

      <section id="set-git">
        <h3>Git</h3>
        {!settings.workspace && <p className="muted">Abra um workspace primeiro.</p>}
        {git && !git.isRepo && (
          <div className="row">
            <span className="muted grow">O workspace não é um repositório Git.</span>
            <button disabled={busy} onClick={() => run('Repositório criado', api.gitInit)}>git init</button>
          </div>
        )}
        {git?.isRepo && (
          <div className="stack">
            <div className="muted">Branch: <b>{git.branch || '—'}</b> · {git.changes.length} alteração(ões)</div>
            {git.changes.length > 0 && <pre className="code small">{git.changes.join('\n')}</pre>}
            <div className="row">
              <input className="grow" placeholder="Mensagem do commit" value={msg} onChange={(e) => setMsg(e.target.value)} />
              <button
                className="primary"
                disabled={busy || !msg.trim() || git.changes.length === 0}
                onClick={() => run('Commit criado', async () => { const o = await api.gitCommit(msg); setMsg(''); return o })}
              >
                Commit
              </button>
              <button disabled={busy} onClick={() => run('Push concluído', api.gitPush)}>Push</button>
            </div>
            {git.error && <span className="warn">{git.error}</span>}
          </div>
        )}
      </section>
    </div>
    </div>
  )
}

const SECTIONS: [string, string][] = [
  ['workspace', 'Workspace'],
  ['appearance', 'Aparência'],
  ['updates', 'Atualizações'],
  ['history', 'Histórico'],
  ['git', 'Git']
]

function ThemePreview({ t }: { t: Theme }): JSX.Element {
  const c = t.c
  return (
    <div className="theme-prev" style={{ background: c.bg, borderColor: c.border }}>
      <div className="tp-side" style={{ background: c.bg2, borderColor: c.border }}>
        {[c.get, c.post, c.put, c.del].map((m, i) => (
          <span key={i} style={{ background: m }} />
        ))}
      </div>
      <div className="tp-main">
        <div className="tp-url" style={{ background: c.bg2, borderColor: c.border }}>
          <i style={{ background: c.get }} />
          <b style={{ background: c.accent }} />
        </div>
        <div className="tp-code">
          <span style={{ background: c.key, width: '40%' }} />
          <span style={{ background: c.str, width: '65%' }} />
          <span style={{ background: c.num, width: '30%' }} />
          <span style={{ background: c.muted, width: '50%' }} />
        </div>
      </div>
    </div>
  )
}

function AppearanceSection(): JSX.Element {
  const { settings, setTheme, setAppIcon } = useApp()
  return (
    <section id="set-appearance">
      <h3>Aparência</h3>
      <div className="row between">
        <span className="muted">Tema</span>
        <label className="radio">
          <input type="checkbox" checked={settings.theme === 'system'} onChange={(e) => setTheme(e.target.checked ? 'system' : 'dark')} />
          Seguir o sistema (claro/escuro)
        </label>
      </div>
      <div className="theme-grid" role="radiogroup" aria-label="Tema">
        {THEMES.map((t) => {
          const active = settings.theme === t.id
          return (
            <button key={t.id} role="radio" aria-checked={active} className={'theme-card' + (active ? ' active' : '')} onClick={() => setTheme(t.id)}>
              <ThemePreview t={t} />
              <span>{t.name}</span>
            </button>
          )
        })}
      </div>

      <div className="muted top-gap">Ícone do app</div>
      <div className="icon-grid" role="radiogroup" aria-label="Ícone do app">
        {APP_ICONS.map((i) => {
          const active = settings.appIcon === i.id
          return (
            <button key={i.id} role="radio" aria-checked={active} className={'icon-card' + (active ? ' active' : '')} onClick={() => setAppIcon(i.id)} title={i.name}>
              <span className="icon-img" dangerouslySetInnerHTML={{ __html: i.svg }} />
              <span>{i.name}</span>
            </button>
          )
        })}
      </div>
      <small className="muted">
        O ícone escolhido vale para a janela e a barra de tarefas. O ícone do instalador e do atalho é definido no build.
      </small>
    </section>
  )
}

/** Notas do CHANGELOG.md embutido, usadas quando o GitHub não está acessível. */
function bundledNotes(): ReleaseNote[] {
  return changelogMd
    .split(/^## /m)
    .slice(1)
    .map((block) => {
      const [head, ...rest] = block.split(/\r?\n/)
      const m = /\[?([\d.]+[^\]]*)\]?\s*-?\s*(\S*)/.exec(head)
      return { version: m?.[1] ?? head, name: 'v' + (m?.[1] ?? head), date: m?.[2] ?? '', body: rest.join('\n'), url: '' }
    })
}

function UpdatesSection(): JSX.Element {
  const { settings, updateSettings, update, info } = useApp()
  const [notes, setNotes] = useState<ReleaseNote[] | null>(null)
  const [source, setSource] = useState<'github' | 'local'>('github')
  const [open, setOpen] = useState<string | null>(null)

  useEffect(() => {
    api
      .changelog()
      .then((n) => {
        if (!n.length) throw new Error('sem versões')
        setNotes(n)
      })
      .catch(() => {
        setNotes(bundledNotes())
        setSource('local')
      })
  }, [])

  useEffect(() => {
    if (notes && !open) setOpen(notes.find((n) => n.version === info?.version)?.version ?? notes[0]?.version ?? null)
  }, [notes, info, open])

  const busy = update.state === 'checking' || update.state === 'downloading'
  const statusText: Record<string, string> = {
    idle: 'Nenhuma verificação ainda.',
    checking: 'Verificando…',
    available: `Versão ${update.version} disponível.`,
    'not-available': 'Você está na versão mais recente.',
    downloading: `Baixando ${update.version ?? ''}… ${update.percent ?? 0}%`,
    downloaded: `Versão ${update.version} baixada. Reinicie para instalar.`,
    error: `Erro: ${update.error}`,
    unsupported: update.error ?? 'Indisponível nesta execução.'
  }

  return (
    <section id="set-updates">
      <h3>Atualizações</h3>
      <div className="row between">
        <div>
          <div>
            Versão instalada: <b>{info?.version ?? '—'}</b>
          </div>
          <div className={'small ' + (update.state === 'error' ? 'warn' : 'muted')}>
            {statusText[update.state]}
            {update.checkedAt && update.state === 'not-available' && ` Última verificação: ${new Date(update.checkedAt).toLocaleString()}.`}
          </div>
          {update.state === 'downloading' && (
            <div className="progress">
              <span style={{ width: `${update.percent ?? 0}%` }} />
            </div>
          )}
        </div>
        <div className="row">
          {update.state === 'available' && !settings.autoUpdate && (
            <button className="primary" onClick={() => api.downloadUpdate()}>Baixar</button>
          )}
          {update.state === 'downloaded' && (
            <button className="primary" onClick={() => api.installUpdate()}>Reiniciar e instalar</button>
          )}
          <button disabled={busy || update.state === 'unsupported'} onClick={() => api.checkUpdate()}>
            Verificar atualizações
          </button>
        </div>
      </div>
      <label className="radio top-gap">
        <input type="checkbox" checked={settings.autoUpdate} onChange={(e) => updateSettings({ autoUpdate: e.target.checked })} />
        Atualizar automaticamente (baixa em segundo plano e instala ao fechar o app)
      </label>

      <div className="row between top-gap">
        <span className="muted">Novidades {source === 'local' && '(cópia local; GitHub indisponível)'}</span>
        <button className="link" onClick={() => api.openLink('releases')}>Ver todas no GitHub</button>
      </div>
      <div className="changelog">
        {!notes && <div className="muted small">Carregando…</div>}
        {notes?.map((n) => (
          <div key={n.version} className="release">
            <button className="release-head" aria-expanded={open === n.version} onClick={() => setOpen(open === n.version ? null : n.version)}>
              <span className="caret">{open === n.version ? '▾' : '▸'}</span>
              <b>{n.name}</b>
              {n.version === info?.version && <span className="badge">atual</span>}
              <span className="spacer" />
              <span className="muted small">{n.date ? n.date.slice(0, 10) : ''}</span>
            </button>
            {open === n.version && <Markdown text={n.body || '_Sem notas._'} />}
          </div>
        ))}
      </div>
    </section>
  )
}
