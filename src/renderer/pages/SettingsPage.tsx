import { useEffect, useState } from 'react'
import type { GitStatus } from '@shared/types'
import { useApp } from '../stores/app'
import { api } from '../api'

export function SettingsPage(): JSX.Element {
  const { settings, setTheme, updateSettings, chooseWorkspace, notify, history } = useApp()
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
    <div className="settings">
      <h2>Configurações</h2>

      <section>
        <h3>Workspace</h3>
        <p className="muted">Coleções, ambientes e regras ficam como arquivos de texto nesta pasta (<code>collections/</code>, <code>environments/</code>, <code>rules/</code>).</p>
        <div className="row">
          <code className="block grow">{settings.workspace ?? '(nenhum)'}</code>
          <button onClick={chooseWorkspace}>Trocar pasta…</button>
        </div>
      </section>

      <section>
        <h3>Aparência</h3>
        <div className="row">
          <button className={settings.theme === 'dark' ? 'primary' : ''} onClick={() => setTheme('dark')}>Escuro</button>
          <button className={settings.theme === 'light' ? 'primary' : ''} onClick={() => setTheme('light')}>Claro</button>
        </div>
      </section>

      <section>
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

      <section>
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
  )
}
