/**
 * SidebarFacetas.jsx
 * Sidebar lateral direita da Memória — mostra pessoas, setores e tags
 * como facetas clicáveis para filtrar a timeline.
 */

import { useMemo } from 'react'

function Faceta({ titulo, emoji, items, valorAtivo, onClick }) {
  if (!items.length) return null
  return (
    <div className="card p-3">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-gray mb-2 flex items-center gap-1.5">
        <span>{emoji}</span> {titulo}
      </div>
      <div className="space-y-1">
        {items.map(item => (
          <button
            key={item.id ?? item.value}
            onClick={() => onClick?.(valorAtivo === (item.id ?? item.value) ? null : (item.id ?? item.value))}
            className={[
              'w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-left transition-colors',
              valorAtivo === (item.id ?? item.value)
                ? 'bg-blue text-white'
                : 'hover:bg-surface-2 text-[#11121A]',
            ].join(' ')}
          >
            <span className="text-[12px] truncate">{item.label}</span>
            <span className={[
              'text-[10px] font-semibold px-1.5 py-0.5 rounded-full',
              valorAtivo === (item.id ?? item.value) ? 'bg-white/25 text-white' : 'bg-surface-2 text-gray',
            ].join(' ')}>{item.count}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export default function SidebarFacetas({
  eventos = [],
  pessoas = [],
  setores = [],
  filtroPessoa,
  filtroSetor,
  filtroTag,
  onFiltroPessoa,
  onFiltroSetor,
  onFiltroTag,
}) {
  // Conta eventos por pessoa
  const itensPessoas = useMemo(() => {
    const map = new Map()
    eventos.forEach(e => {
      if (!e.responsavel_id) return
      map.set(e.responsavel_id, (map.get(e.responsavel_id) ?? 0) + 1)
    })
    return pessoas
      .map(p => ({ id: p.id, label: p.nome, count: map.get(p.id) ?? 0 }))
      .filter(p => p.count > 0)
      .sort((a, b) => b.count - a.count)
  }, [eventos, pessoas])

  const itensSetores = useMemo(() => {
    const map = new Map()
    eventos.forEach(e => {
      if (!e.setor_id) return
      map.set(e.setor_id, (map.get(e.setor_id) ?? 0) + 1)
    })
    return setores
      .map(s => ({ id: s.id, label: s.nome, count: map.get(s.id) ?? 0 }))
      .filter(s => s.count > 0)
      .sort((a, b) => b.count - a.count)
  }, [eventos, setores])

  const itensTags = useMemo(() => {
    const map = new Map()
    eventos.forEach(e => {
      (e.tags ?? []).forEach(t => map.set(t, (map.get(t) ?? 0) + 1))
    })
    return [...map.entries()]
      .map(([tag, count]) => ({ value: tag, label: `#${tag}`, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 12) // top 12
  }, [eventos])

  return (
    <div className="space-y-3">
      <Faceta titulo="Pessoas" emoji="👥" items={itensPessoas} valorAtivo={filtroPessoa} onClick={onFiltroPessoa} />
      <Faceta titulo="Setores" emoji="🏢" items={itensSetores} valorAtivo={filtroSetor} onClick={onFiltroSetor} />
      <Faceta titulo="Tags mais usadas" emoji="🏷" items={itensTags} valorAtivo={filtroTag} onClick={onFiltroTag} />
    </div>
  )
}
