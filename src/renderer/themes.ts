/** Temas do app: cada um define as variáveis CSS usadas por styles.css. */
export interface Theme {
  id: string
  name: string
  dark: boolean
  c: {
    bg: string
    bg2: string
    bg3: string
    border: string
    text: string
    muted: string
    hover: string
    accent: string
    accentText: string
    ok: string
    warn: string
    danger: string
    // realce de sintaxe
    key: string
    str: string
    num: string
    bool: string
    tag: string
    // métodos HTTP
    get: string
    post: string
    put: string
    patch: string
    del: string
    head: string
    options: string
  }
}

export const THEMES: Theme[] = [
  {
    id: 'dark',
    name: 'Escuro',
    dark: true,
    c: {
      bg: '#1e1f22', bg2: '#26282c', bg3: '#2f3237', border: '#3a3d42', text: '#e4e6ea', muted: '#8b9098', hover: '#31343a',
      accent: '#4f8cff', accentText: '#ffffff', ok: '#3fb950', warn: '#d29922', danger: '#e5534b',
      key: '#79b8ff', str: '#9ecb7a', num: '#e5a95a', bool: '#c792ea', tag: '#f07178',
      get: '#6bdd9a', post: '#ffe47e', put: '#74aef6', patch: '#c0a8e1', del: '#f79a8e', head: '#6bdd9a', options: '#f15eb0'
    }
  },
  {
    id: 'light',
    name: 'Claro',
    dark: false,
    c: {
      bg: '#ffffff', bg2: '#f4f5f7', bg3: '#e9ebef', border: '#d5d8de', text: '#1f2328', muted: '#6a7078', hover: '#eceef2',
      accent: '#2563eb', accentText: '#ffffff', ok: '#1a7f37', warn: '#9a6700', danger: '#cf222e',
      key: '#0550ae', str: '#0a6b2d', num: '#953800', bool: '#8250df', tag: '#cf222e',
      get: '#0f8a4a', post: '#a66a00', put: '#1d5fd1', patch: '#7a4fc4', del: '#c93a2b', head: '#0f8a4a', options: '#c4287f'
    }
  },
  {
    id: 'midnight',
    name: 'Meia-noite',
    dark: true,
    c: {
      bg: '#0d1117', bg2: '#151b23', bg3: '#1f2630', border: '#2b3440', text: '#e6edf3', muted: '#8b96a3', hover: '#1b222c',
      accent: '#2f81f7', accentText: '#ffffff', ok: '#3fb950', warn: '#d29922', danger: '#f85149',
      key: '#79c0ff', str: '#a5d6ff', num: '#ffa657', bool: '#d2a8ff', tag: '#7ee787',
      get: '#56d364', post: '#e3b341', put: '#58a6ff', patch: '#bc8cff', del: '#ff7b72', head: '#56d364', options: '#f778ba'
    }
  },
  {
    id: 'dracula',
    name: 'Dracula',
    dark: true,
    c: {
      bg: '#282a36', bg2: '#21222c', bg3: '#343746', border: '#44475a', text: '#f8f8f2', muted: '#9ea8c7', hover: '#383a4a',
      accent: '#bd93f9', accentText: '#21222c', ok: '#50fa7b', warn: '#f1fa8c', danger: '#ff5555',
      key: '#8be9fd', str: '#f1fa8c', num: '#bd93f9', bool: '#ff79c6', tag: '#ff79c6',
      get: '#50fa7b', post: '#f1fa8c', put: '#8be9fd', patch: '#bd93f9', del: '#ff5555', head: '#50fa7b', options: '#ff79c6'
    }
  },
  {
    id: 'nord',
    name: 'Nord',
    dark: true,
    c: {
      bg: '#2e3440', bg2: '#292e39', bg3: '#3b4252', border: '#434c5e', text: '#eceff4', muted: '#9aa5b8', hover: '#3b4252',
      accent: '#88c0d0', accentText: '#2e3440', ok: '#a3be8c', warn: '#ebcb8b', danger: '#bf616a',
      key: '#81a1c1', str: '#a3be8c', num: '#b48ead', bool: '#81a1c1', tag: '#88c0d0',
      get: '#a3be8c', post: '#ebcb8b', put: '#81a1c1', patch: '#b48ead', del: '#bf616a', head: '#8fbcbb', options: '#d08770'
    }
  },
  {
    id: 'monokai',
    name: 'Monokai',
    dark: true,
    c: {
      bg: '#272822', bg2: '#1f201b', bg3: '#3e3d32', border: '#49483e', text: '#f8f8f2', muted: '#a59f85', hover: '#3a3b33',
      accent: '#a6e22e', accentText: '#272822', ok: '#a6e22e', warn: '#e6db74', danger: '#f92672',
      key: '#66d9ef', str: '#e6db74', num: '#ae81ff', bool: '#ae81ff', tag: '#f92672',
      get: '#a6e22e', post: '#e6db74', put: '#66d9ef', patch: '#ae81ff', del: '#f92672', head: '#a6e22e', options: '#fd971f'
    }
  },
  {
    id: 'solarized-light',
    name: 'Solarized claro',
    dark: false,
    c: {
      bg: '#fdf6e3', bg2: '#eee8d5', bg3: '#e4dcc4', border: '#d6cdb2', text: '#073642', muted: '#657b83', hover: '#ebe3cc',
      accent: '#268bd2', accentText: '#fdf6e3', ok: '#859900', warn: '#b58900', danger: '#dc322f',
      key: '#268bd2', str: '#2aa198', num: '#d33682', bool: '#6c71c4', tag: '#cb4b16',
      get: '#859900', post: '#b58900', put: '#268bd2', patch: '#6c71c4', del: '#dc322f', head: '#2aa198', options: '#d33682'
    }
  },
  {
    id: 'contrast',
    name: 'Alto contraste',
    dark: true,
    c: {
      bg: '#000000', bg2: '#0a0a0a', bg3: '#1c1c1c', border: '#8a8a8a', text: '#ffffff', muted: '#d0d0d0', hover: '#262626',
      accent: '#ffd600', accentText: '#000000', ok: '#4dff88', warn: '#ffd600', danger: '#ff6b6b',
      key: '#7fd4ff', str: '#9dff9d', num: '#ffc46b', bool: '#ff9dff', tag: '#ff8f8f',
      get: '#4dff88', post: '#ffd600', put: '#7fd4ff', patch: '#d7a8ff', del: '#ff6b6b', head: '#4dff88', options: '#ff8fd0'
    }
  }
]

const prefersDark = (): boolean => window.matchMedia('(prefers-color-scheme: dark)').matches

export function resolveTheme(id: string): Theme {
  if (id === 'system') return THEMES.find((t) => t.id === (prefersDark() ? 'dark' : 'light'))!
  return THEMES.find((t) => t.id === id) ?? THEMES[0]
}

/** Aplica o tema às variáveis CSS e devolve as cores para a barra de título nativa. */
export function applyTheme(id: string): Theme {
  const t = resolveTheme(id)
  const s = document.documentElement.style
  const map: Record<string, string> = {
    '--bg': t.c.bg, '--bg2': t.c.bg2, '--bg3': t.c.bg3, '--border': t.c.border, '--text': t.c.text, '--muted': t.c.muted,
    '--hover': t.c.hover, '--accent': t.c.accent, '--accent-text': t.c.accentText, '--ok': t.c.ok, '--warn': t.c.warn,
    '--danger': t.c.danger, '--tk-key': t.c.key, '--tk-str': t.c.str, '--tk-num': t.c.num, '--tk-bool': t.c.bool,
    '--tk-tag': t.c.tag, '--m-get': t.c.get, '--m-post': t.c.post, '--m-put': t.c.put, '--m-patch': t.c.patch,
    '--m-delete': t.c.del, '--m-head': t.c.head, '--m-options': t.c.options
  }
  for (const [k, v] of Object.entries(map)) s.setProperty(k, v)
  document.documentElement.dataset.mode = t.dark ? 'dark' : 'light'
  s.colorScheme = t.dark ? 'dark' : 'light'
  return t
}

/** Reaplica o tema "system" quando o SO troca entre claro/escuro. */
export function watchSystemTheme(getId: () => string, onApply: (t: Theme) => void): void {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (getId() === 'system') onApply(applyTheme('system'))
  })
}
