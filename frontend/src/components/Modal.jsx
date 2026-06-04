import { useEffect, useRef } from 'react'

// Modal genérico com overlay backdrop-blur
export default function Modal({ open, onClose, title, children, footer, size = 'md' }) {
  // Previne fechar ao arrastar texto de dentro para fora (drag-outside bug)
  const mouseDownOnBackdrop = useRef(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const maxW = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-lg', xl: 'max-w-2xl' }[size]

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm overflow-y-auto"
      onMouseDown={(e) => { mouseDownOnBackdrop.current = e.target === e.currentTarget }}
      onClick={(e) => { if (e.target === e.currentTarget && mouseDownOnBackdrop.current) onClose?.(); mouseDownOnBackdrop.current = false }}
    >
      <div
        className={`card w-full ${maxW} p-4 sm:p-6 my-4 sm:my-0 max-h-[92vh] overflow-y-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5 gap-3">
          <h3 className="font-display font-bold text-lg" style={{ color: '#11121A' }}>{title}</h3>
          <button
            onClick={onClose}
            aria-label="Fechar"
            style={{
              minWidth: 44, minHeight: 44, borderRadius: 8,
              border: '1px solid #E8E9F2', background: 'transparent',
              cursor: 'pointer', color: '#94A3B8',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 20, lineHeight: 1, flexShrink: 0, transition: 'all 0.12s',
            }}
            onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#FEF2F2'; e.currentTarget.style.color = '#FF4D6D'; e.currentTarget.style.borderColor = '#FCA5A5' }}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = '#94A3B8'; e.currentTarget.style.borderColor = '#E8E9F2' }}
          >
            ×
          </button>
        </div>
        <div>{children}</div>
        {footer && <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">{footer}</div>}
      </div>
    </div>
  )
}
