/**
 * TipoConteudoIcon.jsx — ícones SVG por tipo de conteúdo (substitui a inicial).
 * Uso: <TipoConteudoIcon tipo="reels" size={20} />
 */
const base = (size) => ({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round' })

export default function TipoConteudoIcon({ tipo, size = 20 }) {
  const t = String(tipo ?? '').toLowerCase()
  const p = base(size)

  // Reels / vídeo curto — claquete/filme
  if (t.includes('reels') || t === 'video_curto' || t.includes('corte'))
    return (<svg {...p}><rect x="2" y="3" width="20" height="18" rx="3"/><path d="M2 8h20M8 3l-2 5M14 3l-2 5M20 3l-2 5"/><path d="m11 12 4 2.5-4 2.5z" fill="currentColor" stroke="none"/></svg>)

  // Vídeo / vídeo longo — play
  if (t === 'video' || t === 'video_longo' || t.includes('vídeo') || t.includes('video'))
    return (<svg {...p}><rect x="2" y="4" width="20" height="16" rx="3"/><path d="m10 9 5 3-5 3z" fill="currentColor" stroke="none"/></svg>)

  // Carrossel — pilha de cards
  if (t.includes('carrossel') || t.includes('carousel'))
    return (<svg {...p}><rect x="7" y="4" width="12" height="16" rx="2"/><path d="M4 7v10M2 9v6"/></svg>)

  // Stories — círculo com anel
  if (t.includes('stories') || t.includes('story'))
    return (<svg {...p}><circle cx="12" cy="12" r="9" strokeDasharray="3 2.4"/><circle cx="12" cy="12" r="4"/></svg>)

  // Foto — imagem
  if (t.includes('foto') || t.includes('imagem') || t.includes('image'))
    return (<svg {...p}><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.6"/><path d="m21 15-5-5L5 21"/></svg>)

  // Post — feed
  if (t.includes('post'))
    return (<svg {...p}><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M8 14h8M8 17h5"/></svg>)

  // Artigo / blog — documento
  if (t.includes('artigo') || t.includes('blog'))
    return (<svg {...p}><path d="M5 3h11l3 3v15a0 0 0 0 1 0 0H5z"/><path d="M15 3v4h4M8 12h8M8 16h8M8 8h3"/></svg>)

  // E-mail — envelope
  if (t.includes('email') || t.includes('e-mail') || t.includes('newsletter'))
    return (<svg {...p}><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>)

  // Anúncio — megafone
  if (t.includes('anún') || t.includes('anun') || t.includes('ad') || t.includes('campanha'))
    return (<svg {...p}><path d="M3 11v2a1 1 0 0 0 1 1h2l4 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 8a4 4 0 0 1 0 8"/></svg>)

  // Padrão — estrela/conteúdo
  return (<svg {...p}><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></svg>)
}
