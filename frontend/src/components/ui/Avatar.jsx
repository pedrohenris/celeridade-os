// Avatar.jsx — foto de perfil (avatar_url) com fallback de iniciais coloridas.
// Cor determinística por pessoa (mesmo id = mesma cor sempre, em qualquer lugar do app).

import { useState } from 'react'

const PALETA = ['#2222FF', '#7C3CFF', '#14B8A6', '#DB2777', '#E67700', '#0EA5E9', '#19C37D', '#8B5CF6']

function hashId(id) {
  const s = String(id ?? '')
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return h
}

export function corDePessoa(id) {
  return PALETA[hashId(id) % PALETA.length]
}

export function iniciais(nome) {
  const partes = (nome ?? '').trim().split(/\s+/).filter(Boolean)
  if (partes.length === 0) return '?'
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase()
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase()
}

const TAMANHOS = {
  xs: { box: 18, font: 8, ring: 1.5 },
  sm: { box: 24, font: 9.5, ring: 2 },
  md: { box: 32, font: 12, ring: 2 },
  lg: { box: 40, font: 14, ring: 2.5 },
}

// Props: { id, nome, src, size='sm', ring=false, title, className, style }
export default function Avatar({ id, nome, src, size = 'sm', ring = false, title, className = '', style }) {
  const [erro, setErro] = useState(false)
  const t = TAMANHOS[size] ?? TAMANHOS.sm
  const cor = corDePessoa(id ?? nome)
  const mostrarFoto = src && !erro

  return (
    <div
      title={title ?? nome ?? ''}
      className={`shrink-0 rounded-full flex items-center justify-center font-bold text-white select-none overflow-hidden ${className}`}
      style={{
        width: t.box, height: t.box, fontSize: t.font,
        background: mostrarFoto ? '#E8E9F2' : cor,
        boxShadow: ring ? `0 0 0 ${t.ring}px var(--avatar-ring, #fff)` : 'none',
        ...style,
      }}
    >
      {mostrarFoto ? (
        <img
          src={src}
          alt={nome ?? ''}
          className="w-full h-full object-cover"
          onError={() => setErro(true)}
        />
      ) : (
        iniciais(nome)
      )}
    </div>
  )
}

// AvatarStack — empilha até `max` avatares sobrepostos com anel branco; mostra "+N" se sobrar.
// Props: { pessoas: [{id, nome, avatar_url}], size='sm', max=4, className }
export function AvatarStack({ pessoas = [], size = 'sm', max = 4, className = '' }) {
  const lista = (pessoas ?? []).filter(Boolean)
  if (lista.length === 0) return null
  const visiveis = lista.slice(0, max)
  const resto = lista.length - visiveis.length
  const t = TAMANHOS[size] ?? TAMANHOS.sm
  const overlap = Math.round(t.box * 0.38)

  return (
    <div className={`flex items-center shrink-0 ${className}`} style={{ '--avatar-ring': '#fff' }}>
      {visiveis.map((p, i) => (
        <div key={p.id ?? i} className="shrink-0" style={{ marginLeft: i === 0 ? 0 : -overlap, zIndex: visiveis.length - i }}>
          <Avatar id={p.id} nome={p.nome} src={p.avatar_url} size={size} ring />
        </div>
      ))}
      {resto > 0 && (
        <div
          className="shrink-0 rounded-full flex items-center justify-center font-bold text-gray bg-surface-2 select-none"
          style={{ width: t.box, height: t.box, fontSize: t.font - 1, marginLeft: -overlap, boxShadow: `0 0 0 ${t.ring}px #fff`, zIndex: 0 }}
        >
          +{resto}
        </div>
      )}
    </div>
  )
}
