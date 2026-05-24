// ─── Sistema de Toast minimalista (sem lib externa) ──────
// Substitui todos os alert() do codebase.
//
// Uso:
//   import { toast } from '../lib/toast'
//   toast.success('Salvo com sucesso!')
//   toast.error('Falha ao salvar')
//   toast.info('Processando…')

const TOAST_DURATION = 4000
const MAX_TOASTS = 5

let container = null

function getContainer() {
  if (container && document.body.contains(container)) return container
  container = document.createElement('div')
  container.id = 'toast-container'
  Object.assign(container.style, {
    position: 'fixed',
    bottom: '24px',
    right: '24px',
    zIndex: '9999',
    display: 'flex',
    flexDirection: 'column-reverse',
    gap: '8px',
    pointerEvents: 'none',
    maxWidth: '380px',
    width: '100%',
  })
  document.body.appendChild(container)
  return container
}

const STYLES = {
  success: { bg: '#ECFDF5', border: '#A7F3D0', color: '#065F46', icon: '✓' },
  error:   { bg: '#FEF2F2', border: '#FECACA', color: '#991B1B', icon: '✕' },
  info:    { bg: '#EFF6FF', border: '#BFDBFE', color: '#1E40AF', icon: 'ℹ' },
  warn:    { bg: '#FFFBEB', border: '#FDE68A', color: '#92400E', icon: '⚠' },
}

function show(type, message, duration = TOAST_DURATION) {
  const c = getContainer()
  const s = STYLES[type] || STYLES.info

  // Limitar toasts
  while (c.children.length >= MAX_TOASTS) {
    c.removeChild(c.lastChild)
  }

  const el = document.createElement('div')
  el.setAttribute('role', 'alert')
  Object.assign(el.style, {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '12px 16px',
    borderRadius: '10px',
    border: `1px solid ${s.border}`,
    background: s.bg,
    color: s.color,
    fontSize: '13px',
    fontWeight: '500',
    fontFamily: 'Inter, system-ui, sans-serif',
    lineHeight: '1.4',
    boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
    pointerEvents: 'auto',
    cursor: 'pointer',
    opacity: '0',
    transform: 'translateX(20px)',
    transition: 'opacity 0.25s ease, transform 0.25s ease',
  })

  el.innerHTML = `<span style="font-size:16px;flex-shrink:0">${s.icon}</span><span style="flex:1">${escapeHtml(message)}</span>`
  el.onclick = () => dismiss(el)

  c.prepend(el)

  // Animate in
  requestAnimationFrame(() => {
    el.style.opacity = '1'
    el.style.transform = 'translateX(0)'
  })

  // Auto dismiss
  const timer = setTimeout(() => dismiss(el), duration)
  el._timer = timer
}

function dismiss(el) {
  if (!el.parentNode) return
  clearTimeout(el._timer)
  el.style.opacity = '0'
  el.style.transform = 'translateX(20px)'
  setTimeout(() => el.parentNode?.removeChild(el), 250)
}

function escapeHtml(text) {
  const div = document.createElement('div')
  div.textContent = text
  return div.innerHTML
}

export const toast = {
  success: (msg, duration) => show('success', msg, duration),
  error:   (msg, duration) => show('error', msg, duration),
  info:    (msg, duration) => show('info', msg, duration),
  warn:    (msg, duration) => show('warn', msg, duration),
}
