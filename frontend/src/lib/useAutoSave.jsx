import { useEffect, useRef, useState } from 'react'

// Hook genérico de auto-save com debounce.
// Uso:
//   const { status } = useAutoSave(value, saveFn, { debounce: 800, enabled: true })
// saveFn recebe o valor atual e deve retornar Promise<void>.
// status: 'idle' | 'saving' | 'saved' | 'error'
export default function useAutoSave(value, saveFn, { debounce = 800, enabled = true, deps = [] } = {}) {
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState(null)
  const timerRef = useRef(null)
  const savedSnapshotRef = useRef(value)
  const firstRunRef = useRef(true)

  useEffect(() => {
    if (!enabled) return
    // Primeira renderização: só capturamos o snapshot, não salvamos
    if (firstRunRef.current) {
      firstRunRef.current = false
      savedSnapshotRef.current = value
      return
    }
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(async () => {
      try {
        setStatus('saving')
        setError(null)
        await saveFn(value)
        savedSnapshotRef.current = value
        setStatus('saved')
        // fade após 2s para 'idle' (para o badge sumir)
        setTimeout(() => setStatus((s) => (s === 'saved' ? 'idle' : s)), 2000)
      } catch (err) {
        console.error('useAutoSave error:', err)
        setError(err?.message ?? String(err))
        setStatus('error')
      }
    }, debounce)
    return () => timerRef.current && clearTimeout(timerRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, enabled, ...deps])

  return { status, error }
}

// Badge visual compacto para exibir o status do auto-save
export function AutoSaveBadge({ status, className = '' }) {
  if (status === 'idle') return null
  const label =
    status === 'saving' ? 'Salvando…' : status === 'saved' ? 'Salvo' : 'Erro ao salvar'
  const color =
    status === 'saving'
      ? 'text-gray'
      : status === 'saved'
      ? 'text-green animate-pulse'
      : 'text-red'
  return <span className={`text-[11px] ${color} ${className}`}>{label}</span>
}
