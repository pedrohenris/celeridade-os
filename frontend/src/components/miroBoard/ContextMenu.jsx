/**
 * ContextMenu.jsx — Menu de contexto do Celeridade Board (botao direito)
 */
import { useEffect, useRef } from 'react'

const SEP = '---'

function menuItems({ hasSelection, multiSelect, hasClipboard, isLocked, isGrouped, hasGroup }) {
  return [
    { key: 'copy',       label: 'Copiar',             shortcut: '⌘C',     icon: '📋', disabled: !hasSelection },
    { key: 'paste',      label: 'Colar',              shortcut: '⌘V',     icon: '📌', disabled: !hasClipboard },
    { key: 'duplicate',  label: 'Duplicar',           shortcut: '⌘D',     icon: '⧉',  disabled: !hasSelection },
    { key: 'delete',     label: 'Excluir',            shortcut: 'Del',    icon: '🗑', disabled: !hasSelection },
    SEP,
    { key: 'front',      label: 'Trazer p/ frente',   shortcut: '⌘]',     icon: '⬆',  disabled: !hasSelection },
    { key: 'forward',    label: 'Avançar camada',     shortcut: '',        icon: '↑',  disabled: !hasSelection },
    { key: 'backward',   label: 'Recuar camada',      shortcut: '',        icon: '↓',  disabled: !hasSelection },
    { key: 'back',       label: 'Enviar p/ trás',     shortcut: '⌘[',     icon: '⬇',  disabled: !hasSelection },
    SEP,
    { key: 'group',      label: 'Agrupar',            shortcut: '⌘G',     icon: '⊞',  disabled: !multiSelect },
    { key: 'ungroup',    label: 'Desagrupar',         shortcut: '⌘⇧G',   icon: '⊟',  disabled: !isGrouped },
    SEP,
    { key: 'lock',       label: isLocked ? 'Desbloquear' : 'Bloquear', shortcut: '', icon: isLocked ? '🔓' : '🔒', disabled: !hasSelection },
    SEP,
    { key: 'alignLeft',    label: 'Alinhar esquerda',   shortcut: '', icon: '⫷',  disabled: !multiSelect, group: 'align' },
    { key: 'alignCenterH', label: 'Centralizar horiz.', shortcut: '', icon: '⫿',  disabled: !multiSelect, group: 'align' },
    { key: 'alignRight',   label: 'Alinhar direita',    shortcut: '', icon: '⫸',  disabled: !multiSelect, group: 'align' },
    { key: 'alignTop',     label: 'Alinhar topo',       shortcut: '', icon: '⤒',  disabled: !multiSelect, group: 'align' },
    { key: 'alignCenterV', label: 'Centralizar vert.',  shortcut: '', icon: '⤓',  disabled: !multiSelect, group: 'align' },
    { key: 'alignBottom',  label: 'Alinhar base',       shortcut: '', icon: '⤓',  disabled: !multiSelect, group: 'align' },
    SEP,
    { key: 'selectAll',  label: 'Selecionar tudo',    shortcut: '⌘A',     icon: '☐',  disabled: false },
  ]
}

export default function ContextMenu({ x, y, onAction, onClose, state }) {
  const ref = useRef(null)

  useEffect(() => {
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) onClose()
    }
    function handleKey(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('mousedown', handleClick)
    window.addEventListener('keydown', handleKey)
    return () => {
      window.removeEventListener('mousedown', handleClick)
      window.removeEventListener('keydown', handleKey)
    }
  }, [onClose])

  const items = menuItems(state)

  // Ajusta posicao para nao sair da tela
  const menuW = 230, menuH = items.length * 30
  const adjX = x + menuW > window.innerWidth ? x - menuW : x
  const adjY = y + menuH > window.innerHeight ? Math.max(8, y - menuH) : y

  return (
    <div
      ref={ref}
      className="fixed z-[9999] bg-white border border-gray-200 rounded-lg shadow-2xl py-1.5 select-none"
      style={{ left: adjX, top: adjY, width: menuW, maxHeight: '80vh', overflowY: 'auto' }}
      onContextMenu={e => e.preventDefault()}
    >
      {items.map((item, i) => {
        if (item === SEP) {
          return <div key={`sep-${i}`} className="border-t border-gray-100 my-1" />
        }
        return (
          <button
            key={item.key}
            disabled={item.disabled}
            onClick={() => { onAction(item.key); onClose() }}
            className={[
              'w-full flex items-center gap-2.5 px-3 py-1.5 text-[12px] text-left transition-colors',
              item.disabled
                ? 'text-gray-300 cursor-not-allowed'
                : 'text-gray-700 hover:bg-blue-50 hover:text-blue-700',
            ].join(' ')}
          >
            <span className="w-4 text-center text-[13px] shrink-0">{item.icon}</span>
            <span className="flex-1 font-medium">{item.label}</span>
            {item.shortcut && (
              <span className="text-[10px] text-gray-400 font-mono ml-auto">{item.shortcut}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
