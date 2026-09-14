/**
 * WaIcons.jsx — ícones SVG (line, currentColor) usados nas telas de WhatsApp.
 * Substituem os emojis para um visual consistente com o resto do Celeridade.
 */
import { useEffect, useState } from 'react'
import { assinarWaMedia } from '../../lib/whatsapp'

// O bucket whatsapp-midia é privado: a URL guardada no banco não abre sozinha,
// precisa ser reassinada na hora de exibir. Prévia local (blob:) passa direto.
function useUrlAssinada(url) {
  const [pronta, setPronta] = useState(null)
  useEffect(() => {
    let vivo = true
    if (!url) { setPronta(null); return }
    if (url.startsWith('blob:')) { setPronta(url); return }
    setPronta(null)
    assinarWaMedia(url).then((u) => { if (vivo) setPronta(u) })
    return () => { vivo = false }
  }, [url])
  return pronta
}

const base = (w = 16, h = 16) => ({
  width: w, height: h, viewBox: '0 0 24 24', fill: 'none',
  stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round',
})

// Logo oficial do WhatsApp (glifo preenchido — usa currentColor)
export function IcWhatsApp({ width = 16, height = 16, className }) {
  return (
    <svg width={width} height={height} viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
      <path d="M12 0C5.373 0 0 5.373 0 12c0 2.123.549 4.118 1.51 5.853L.057 23.37a.75.75 0 00.927.928l5.517-1.454A11.95 11.95 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.75a9.727 9.727 0 01-4.963-1.362l-.353-.21-3.676.968.984-3.595-.23-.37A9.72 9.72 0 012.25 12C2.25 6.614 6.614 2.25 12 2.25S21.75 6.614 21.75 12 17.386 21.75 12 21.75z"/>
    </svg>
  )
}

export function IcChat({ width = 16, height = 16, className }) {
  return (
    <svg {...base(width, height)} className={className}>
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
    </svg>
  )
}

export function IcInbox({ width = 16, height = 16, className }) {
  return (
    <svg {...base(width, height)} className={className}>
      <path d="M22 12h-6l-2 3h-4l-2-3H2" />
      <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
    </svg>
  )
}

export function IcGear({ width = 16, height = 16, className }) {
  return (
    <svg {...base(width, height)} className={className}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  )
}

export function IcPhone({ width = 16, height = 16, className }) {
  return (
    <svg {...base(width, height)} className={className}>
      <rect x="5" y="2" width="14" height="20" rx="2" />
      <line x1="12" y1="18" x2="12" y2="18" />
    </svg>
  )
}

export function IcClock({ width = 12, height = 12, className }) {
  return (
    <svg {...base(width, height)} className={className}>
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 15 14" />
    </svg>
  )
}

export function IcDoc({ width = 12, height = 12, className }) {
  return (
    <svg {...base(width, height)} className={className}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
    </svg>
  )
}
export function IcImage({ width = 12, height = 12, className }) {
  return (
    <svg {...base(width, height)} className={className}>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" />
    </svg>
  )
}
export function IcMic({ width = 12, height = 12, className }) {
  return (
    <svg {...base(width, height)} className={className}>
      <rect x="9" y="2" width="6" height="11" rx="3" />
      <path d="M5 10v1a7 7 0 0 0 14 0v-1" /><line x1="12" y1="19" x2="12" y2="22" />
    </svg>
  )
}
export function IcVideo({ width = 12, height = 12, className }) {
  return (
    <svg {...base(width, height)} className={className}>
      <polygon points="23 7 16 12 23 17 23 7" />
      <rect x="1" y="5" width="15" height="14" rx="2" />
    </svg>
  )
}

// Renderiza markdown do WhatsApp: *negrito* e _itálico_ (não cruza quebra de linha)
export function WaText({ text }) {
  if (!text) return null
  const parts = []
  const regex = /(\*[^*\n]+\*|_[^_\n]+_)/g
  let last = 0, m, key = 0
  while ((m = regex.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index))
    const tok = m[0]
    if (tok[0] === '*') parts.push(<strong key={key++}>{tok.slice(1, -1)}</strong>)
    else parts.push(<em key={key++}>{tok.slice(1, -1)}</em>)
    last = m.index + tok.length
  }
  if (last < text.length) parts.push(text.slice(last))
  return <>{parts}</>
}

// Remove marcadores de markdown para prévias de uma linha
export const stripWa = (t) => (t || '').replace(/[*_~`]/g, '')

// Ícone inline conforme o tipo de mídia (ou null para texto)
export function MediaIcon({ tipo, className = 'inline-block align-text-bottom mr-1' }) {
  if (tipo === 'imagem') return <IcImage className={className} />
  if (tipo === 'audio') return <IcMic className={className} />
  if (tipo === 'video') return <IcVideo className={className} />
  if (tipo === 'documento') return <IcDoc className={className} />
  return null
}

// Placeholders textuais de mídia (não exibir como legenda quando há arquivo)
const MEDIA_PLACEHOLDER = new Set(['[imagem]', '[vídeo]', '[video]', '[áudio]', '[audio]', '[documento]', '[mídia]', '[midia]'])

// Conteúdo de uma mensagem: imagem/vídeo/áudio/PDF inline, ou texto.
export function MsgContent({ m }) {
  const bruta = m.media_url
  const url = useUrlAssinada(bruta)
  const tipo = m.tipo
  const cap = (m.conteudo ?? '').trim()
  const caption = cap && !MEDIA_PLACEHOLDER.has(cap.toLowerCase()) ? m.conteudo : ''

  // Texto puro — ou mídia cujo arquivo não pôde ser baixado (mostra ícone + texto).
  if (!bruta) {
    return <span className="whitespace-pre-wrap break-words"><MediaIcon tipo={tipo} /><WaText text={m.conteudo} /></span>
  }

  // Existe arquivo, mas a assinatura ainda não voltou (ou falhou).
  if (!url) {
    return <span className="whitespace-pre-wrap break-words opacity-60"><MediaIcon tipo={tipo} />{caption || 'mídia'}</span>
  }

  const Legenda = caption
    ? <span className="whitespace-pre-wrap break-words block mt-1"><WaText text={caption} /></span>
    : null

  if (tipo === 'imagem') {
    return (
      <div>
        <a href={url} target="_blank" rel="noopener noreferrer" className="block">
          <img src={url} alt={caption || 'Imagem'} loading="lazy"
            className="rounded-lg max-w-full w-auto max-h-72 object-cover" />
        </a>
        {Legenda}
      </div>
    )
  }
  if (tipo === 'video') {
    return (
      <div>
        <video src={url} controls preload="metadata" className="rounded-lg max-w-full max-h-72" />
        {Legenda}
      </div>
    )
  }
  if (tipo === 'audio') {
    return (
      <div>
        <audio src={url} controls className="max-w-full" style={{ height: 38 }} />
        {Legenda}
      </div>
    )
  }
  // documento (PDF e afins)
  const nome = m.media_filename || 'Documento'
  return (
    <div>
      <a href={url} target="_blank" rel="noopener noreferrer" download={m.media_filename || undefined}
        className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-[#141B2E]/5 hover:bg-[#141B2E]/10 transition-colors min-w-[180px] max-w-[240px]">
        <span className="shrink-0 text-blue"><IcDoc width={22} height={22} /></span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-[12px] font-medium truncate text-current">{nome}</span>
          <span className="block text-[10px] opacity-60">Abrir / baixar</span>
        </span>
      </a>
      {Legenda}
    </div>
  )
}

// Status de entrega (✓ / ✓✓) como SVG
export function IcCheck({ width = 14, height = 12, double = false, className }) {
  return (
    <svg width={width} height={height} viewBox="0 0 24 18" fill="none"
      stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <polyline points={double ? '1 9 6 14 14 4' : '4 9 9 14 19 3'} />
      {double && <polyline points="9 14 17 4" />}
    </svg>
  )
}

// Tick de status de uma mensagem enviada (relógio / ✓ / ✓✓ / azul / erro)
export function WaStatus({ status }) {
  if (status === 'enviando') return <IcClock width={11} height={11} className="inline-block align-middle" />
  if (status === 'erro') return <span className="text-red font-bold">!</span>
  if (status === 'lida') return <span style={{ color: '#34B7F1' }}><IcCheck double width={13} className="inline-block align-middle" /></span>
  if (status === 'entregue') return <IcCheck double width={13} className="inline-block align-middle" />
  if (status === 'enviada') return <IcCheck width={12} className="inline-block align-middle" />
  return null
}
