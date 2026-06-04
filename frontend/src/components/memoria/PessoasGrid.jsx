/**
 * PessoasGrid.jsx
 * Grid de pessoas agrupado por categoria, com filtro de categoria no topo.
 */

import { useMemo, useState } from 'react'
import PessoaCard from './PessoaCard.jsx'
import { CATEGORIAS_PESSOA } from '../../lib/eventoTipos'

export default function PessoasGrid({ pessoas = [], eventos = [], setoresMap, onPessoaClick }) {
  const [filtroCat, setFiltroCat] = useState(null)
  const [busca, setBusca] = useState('')

  // Contagem de eventos por pessoa
  const eventCountByPessoa = useMemo(() => {
    const map = new Map()
    eventos.forEach(e => {
      if (!e.responsavel_id) return
      map.set(e.responsavel_id, (map.get(e.responsavel_id) ?? 0) + 1)
    })
    return map
  }, [eventos])

  // Contagem por categoria
  const countByCategoria = useMemo(() => {
    const map = new Map()
    pessoas.forEach(p => map.set(p.categoria, (map.get(p.categoria) ?? 0) + 1))
    return map
  }, [pessoas])

  // Pessoas filtradas
  const filtradas = useMemo(() => {
    let list = pessoas
    if (filtroCat) list = list.filter(p => p.categoria === filtroCat)
    if (busca.trim()) {
      const q = busca.toLowerCase()
      list = list.filter(p =>
        p.nome?.toLowerCase().includes(q) ||
        p.email?.toLowerCase().includes(q) ||
        p.empresa?.toLowerCase().includes(q) ||
        p.cargo?.toLowerCase().includes(q)
      )
    }
    return list
  }, [pessoas, filtroCat, busca])

  // Agrupar por categoria (quando sem filtro)
  const grupos = useMemo(() => {
    if (filtroCat) return [{ key: filtroCat, items: filtradas }]
    const map = new Map()
    filtradas.forEach(p => {
      const k = p.categoria ?? 'outro'
      if (!map.has(k)) map.set(k, [])
      map.get(k).push(p)
    })
    // ordem das categorias
    const ordem = ['interno', 'cliente', 'lead', 'parceiro', 'mentor', 'fornecedor', 'outro']
    return ordem
      .filter(k => map.has(k))
      .map(key => ({ key, items: map.get(key).sort((a, b) => a.nome.localeCompare(b.nome)) }))
  }, [filtradas, filtroCat])

  return (
    <div className="space-y-4">
      {/* Filtros */}
      <div className="card p-3 space-y-3">
        {/* Busca */}
        <input
          placeholder="Buscar pessoa, empresa, e-mail…"
          className="input w-full text-[13px]"
          value={busca}
          onChange={e => setBusca(e.target.value)}
        />

        {/* Categorias chips */}
        <div className="flex gap-1.5 flex-wrap">
          <button
            onClick={() => setFiltroCat(null)}
            className={[
              'text-[11px] px-3 py-1.5 rounded-full border font-semibold',
              !filtroCat ? 'bg-blue text-surface border-blue' : 'bg-surface-2 text-gray border-border hover:text-white',
            ].join(' ')}
          >Todas ({pessoas.length})</button>
          {Object.entries(CATEGORIAS_PESSOA).map(([key, info]) => {
            const count = countByCategoria.get(key) ?? 0
            if (count === 0 && key === 'outro') return null
            const active = filtroCat === key
            return (
              <button
                key={key}
                onClick={() => setFiltroCat(active ? null : key)}
                disabled={count === 0}
                className={[
                  'text-[11px] px-3 py-1.5 rounded-full border font-semibold transition-all',
                  active ? 'border-transparent' : 'bg-surface-2 text-gray border-border hover:text-white',
                  count === 0 ? 'opacity-40 cursor-not-allowed' : '',
                ].join(' ')}
                style={active ? { background: `${info.cor}15`, color: info.cor, borderColor: `${info.cor}40` } : {}}
              >
                {info.emoji} {info.label} ({count})
              </button>
            )
          })}
        </div>
      </div>

      {/* Grupos */}
      {grupos.length === 0 ? (
        <div className="card p-12 text-center">
          <div className="text-4xl mb-3">👤</div>
          <h3 className="font-display font-bold text-lg text-[#11121A]">Nenhuma pessoa encontrada</h3>
          <p className="text-sm text-gray mt-1">Ajuste os filtros ou cadastre uma nova pessoa.</p>
        </div>
      ) : (
        grupos.map(grupo => {
          const info = CATEGORIAS_PESSOA[grupo.key] ?? CATEGORIAS_PESSOA.outro
          return (
            <div key={grupo.key}>
              {/* Header da categoria */}
              <div className="flex items-center gap-2 mb-3">
                <span className="text-[14px]">{info.emoji}</span>
                <h3 className="font-display font-bold text-[14px]" style={{ color: info.cor }}>{info.label}</h3>
                <span className="text-[11px] text-gray">{info.desc}</span>
                <div className="flex-1 h-px bg-border" />
                <span className="text-[10px] text-gray font-medium">{grupo.items.length}</span>
              </div>

              {/* Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {grupo.items.map(pessoa => (
                  <PessoaCard
                    key={pessoa.id}
                    pessoa={pessoa}
                    eventCount={eventCountByPessoa.get(pessoa.id) ?? 0}
                    setorNome={setoresMap?.get(pessoa.setor_id) ?? null}
                    onClick={onPessoaClick}
                  />
                ))}
              </div>
            </div>
          )
        })
      )}
    </div>
  )
}
