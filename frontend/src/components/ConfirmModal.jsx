import { useEffect } from 'react'

/**
 * Modal de confirmação — substitui window.confirm() e window.prompt().
 *
 * Props:
 *   open          boolean
 *   onClose       () => void  — chamado ao cancelar (ESC / fundo / Cancelar)
 *   onConfirm     () => void  — chamado ao confirmar
 *   title         string
 *   message       string | ReactNode  — descrição da ação
 *   confirmLabel  string  (default "Confirmar")
 *   cancelLabel   string  (default "Cancelar")
 *   danger        boolean — botão de confirmação vermelho (default false)
 *   loading       boolean — desabilita botões enquanto aguarda
 *
 * Variante com campo de texto:
 *   withInput     boolean — exibe textarea para o usuário digitar contexto extra
 *   inputLabel    string
 *   inputValue    string
 *   onInputChange (val: string) => void
 *   inputPlaceholder string
 */
export default function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title = 'Confirmar ação',
  message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  danger = false,
  loading = false,
  withInput = false,
  inputLabel = '',
  inputValue = '',
  onInputChange,
  inputPlaceholder = '',
}) {
  // Fechar com ESC
  useEffect(() => {
    if (!open) return
    const handler = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        className="card w-full max-w-sm p-6"
        style={{ boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
      >
        {/* Header */}
        <div className="flex items-start justify-between mb-4 gap-3">
          <h3
            id="confirm-title"
            className="font-display font-bold text-base leading-snug"
            style={{ color: '#11121A' }}
          >
            {title}
          </h3>
          <button
            onClick={onClose}
            aria-label="Fechar"
            disabled={loading}
            style={{
              width: 32, height: 32, borderRadius: 6, border: '1px solid #E8E9F2',
              background: 'transparent', cursor: 'pointer', color: '#94A3B8',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexShrink: 0, fontSize: 18, lineHeight: 1,
              transition: 'all 0.12s',
            }}
            onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#F6F7FB'; e.currentTarget.style.color = '#475569' }}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = '#94A3B8' }}
          >
            ×
          </button>
        </div>

        {/* Mensagem */}
        {message && (
          <p className="text-sm mb-4" style={{ color: '#475569', lineHeight: 1.6 }}>
            {message}
          </p>
        )}

        {/* Campo de texto opcional */}
        {withInput && (
          <div className="mb-4">
            {inputLabel && (
              <label className="label-uppercase block mb-2">{inputLabel}</label>
            )}
            <textarea
              className="input resize-none"
              rows={3}
              value={inputValue}
              onChange={(e) => onInputChange?.(e.target.value)}
              placeholder={inputPlaceholder}
              disabled={loading}
            />
          </div>
        )}

        {/* Ações */}
        <div className="flex justify-end gap-2 mt-2">
          <button
            className="btn-secondary"
            onClick={onClose}
            disabled={loading}
          >
            {cancelLabel}
          </button>
          <button
            className="btn-primary"
            onClick={onConfirm}
            disabled={loading}
            style={danger ? { backgroundColor: '#FF4D6D', boxShadow: 'none' } : {}}
            onMouseEnter={e => { if (danger && !loading) e.currentTarget.style.backgroundColor = '#C73254' }}
            onMouseLeave={e => { if (danger) e.currentTarget.style.backgroundColor = '#FF4D6D' }}
          >
            {loading ? 'Aguarde…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
