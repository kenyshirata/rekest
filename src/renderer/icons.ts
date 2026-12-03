import bolt from '../../resources/icons/bolt.svg?raw'
import braces from '../../resources/icons/braces.svg?raw'
import swap from '../../resources/icons/swap.svg?raw'
import orbit from '../../resources/icons/orbit.svg?raw'
import terminal from '../../resources/icons/terminal.svg?raw'
import monogram from '../../resources/icons/monogram.svg?raw'
import pulse from '../../resources/icons/pulse.svg?raw'

/** Opções de ícone do app. Os SVGs vêm de resources/icons (também usados no build). */
export const APP_ICONS: { id: string; name: string; svg: string }[] = [
  { id: 'bolt', name: 'Raio', svg: bolt },
  { id: 'braces', name: 'Chaves', svg: braces },
  { id: 'swap', name: 'Requisição', svg: swap },
  { id: 'orbit', name: 'Órbita', svg: orbit },
  { id: 'terminal', name: 'Terminal', svg: terminal },
  { id: 'monogram', name: 'Monograma', svg: monogram },
  { id: 'pulse', name: 'Pulso', svg: pulse }
]

export const iconSvg = (id: string): string => (APP_ICONS.find((i) => i.id === id) ?? APP_ICONS[0]).svg

/** Rasteriza o SVG para PNG (data URL), usado como ícone da janela/barra de tarefas. */
export function iconToPng(id: string, size = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = c.height = size
      c.getContext('2d')!.drawImage(img, 0, 0, size, size)
      resolve(c.toDataURL('image/png'))
    }
    img.onerror = reject
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(iconSvg(id))
  })
}
