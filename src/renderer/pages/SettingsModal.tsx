import { useEffect, useState } from 'react'
import type { GitStatus, ReleaseNote } from '@shared/types'
import { THEMES, type Theme } from '../themes'
import { Markdown } from '../components/Markdown'
import { Modal } from '../components/common'
import changelogMd from '../../../CHANGELOG.md?raw'
import { useApp } from '../stores/app'
import { api } from '../api'

export type SettingsTab = 'workspace' | 'appearance' | 'updates' | 'history' | 'git'

/** Configurações em modal, com as seções em abas horizontais. */
export function SettingsModal(): JSX.Element | null {
  const { settingsOpen, settingsSection, closeSettings } = useApp()
  if (!settingsOpen) return null
  const tab = (SECTIONS.some(([id]) => id === settingsSection) ? settingsSection : 'workspace') as SettingsTab
  return (
    <Modal title="Configurações" onClose={closeSettings} className="settings-modal">
      <div className="settings-tabs" role="tablist">
        {SECTIONS.map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            className={'subtab' + (tab === id ? ' active' : '')}
            onClick={() => useApp.setState({ settingsSection: id })}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="settings-body" role="tabpanel">
        {tab === 'workspace' && <WorkspaceSection />}
        {tab === 'appearance' && <AppearanceSection />}
        {tab === 'updates' && <UpdatesSection />}
        {tab === 'history' && <HistorySection />}
        {tab === 'git' && <GitSection />}
      </div>
    </Modal>
  )
}

function WorkspaceSection(): JSX.Element {
  const { settings, chooseWorkspace } = useApp()
  return (
    <section>
      <p className="muted">
        Coleções, ambientes e regras ficam como arquivos de texto nesta pasta (<code>collections/</code>, <code>environments/</code>, <code>rules/</code>).
      </p>
      <div className="row">
        <code className="block grow">{settings.workspace ?? '(nenhum)'}</code>
        <button onClick={chooseWorkspace}>Trocar pasta…</button>
      </div>
    </section>
  )
}

function HistorySection(): JSX.Element {
  const { settings, updateSettings, history, clearHistory } = useApp()
  return (
    <section>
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
      <div className="row between top-gap">
        <span className="muted">{history.length} requisição(ões) no histórico</span>
        <button disabled={!history.length} onClick={clearHistory}>Limpar histórico</button>
      </div>
    </section>
  )
}

function GitSection(): JSX.Element {
  const { settings, notify } = useApp()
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
    <section>
      {!settings.workspace && <p className="muted">Abra um workspace primeiro.</p>}
      {!git && settings.workspace && <p className="muted">Verificando…</p>}
      {git && !git.isRepo && (
        <div className="row">
          <span className="muted grow">O workspace não é um repositório Git.</span>
          <button disabled={busy} onClick={() => run('Repositório criado', api.gitInit)}>git init</button>
        </div>
      )}
      {git?.isRepo && (
        <div className="stack">
          <div className="muted">
            Branch: <b>{git.branch || '—'}</b> · {git.changes.length} alteração(ões)
          </div>
          {git.changes.length > 0 && <pre className="code small">{git.changes.join('\n')}</pre>}
          <div className="row">
            <input className="grow" placeholder="Mensagem do commit" value={msg} onChange={(e) => setMsg(e.target.value)} />
            <button
              className="primary"
              disabled={busy || !msg.trim() || git.changes.length === 0}
              onClick={() =>
                run('Commit criado', async () => {
                  const o = await api.gitCommit(msg)
                  setMsg('')
                  return o
                })
              }
            >
              Commit
            </button>
            <button disabled={busy} onClick={() => run('Push concluído', api.gitPush)}>Push</button>
          </div>
          {git.error && <span className="warn">{git.error}</span>}
        </div>
      )}
    </section>
  )
}

const SECTIONS: [SettingsTab, string][] = [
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
  const { settings, setTheme } = useApp()
  return (
    <section>
      <div className="row between">
        <b>Tema</b>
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
    <section>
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
