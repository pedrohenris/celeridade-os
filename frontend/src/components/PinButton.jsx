/**
 * PinButton.jsx — fixa a página atual no Dashboard.
 * Aparece só em rotas fixáveis (ver PAGINAS em lib/pins.js).
 */
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.jsx'
import { salvarFixadas, alternarPin, podeFixar, rotuloDaRota } from '../lib/pins'

export default function PinButton() {
  const { user, profile } = useAuth()
  const { pathname } = useLocation()
  const [fixadas, setFixadas] = useState([])

  // O useAuth já carrega o profile inteiro (select *) — reaproveita em vez de
  // gastar outro round-trip só pra reler paginas_fixadas.
  useEffect(() => {
    setFixadas(Array.isArray(profile?.paginas_fixadas) ? profile.paginas_fixadas : [])
  }, [profile?.paginas_fixadas])

  if (!podeFixar(pathname)) return null

  const fixada = fixadas.some((p) => p.path === pathname)

  async function alternar() {
    const nova = alternarPin(fixadas, pathname, rotuloDaRota(pathname))
    setFixadas(nova)                       // otimista
    await salvarFixadas(user?.id, nova)
    window.dispatchEvent(new CustomEvent('paginas-fixadas-mudou'))
  }

  return (
    <button
      onClick={alternar}
      title={fixada ? 'Desafixar do Dashboard' : 'Fixar no Dashboard'}
      aria-label={fixada ? 'Desafixar do Dashboard' : 'Fixar no Dashboard'}
      aria-pressed={fixada}
      style={{
        width: 38, height: 38, borderRadius: 10, flexShrink: 0, cursor: 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        border: '1px solid #E3E9F3',
        background: fixada ? '#2222FF' : '#F4F6FA',
        color: fixada ? '#fff' : '#44506A',
        backdropFilter: 'blur(20px) saturate(1.8)',
        WebkitBackdropFilter: 'blur(20px) saturate(1.8)',
        transition: 'all .15s',
      }}
    >
      <svg width="16" height="16" viewBox="0 0 24 24"
           fill={fixada ? 'currentColor' : 'none'} stroke="currentColor"
           strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 17v5" />
        <path d="M9 10.76V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v5.76a2 2 0 0 0 .59 1.42l1 1A1 1 0 0 1 16.88 15H7.12a1 1 0 0 1-.71-1.71l1-1A2 2 0 0 0 9 10.76Z" />
      </svg>
    </button>
  )
}
