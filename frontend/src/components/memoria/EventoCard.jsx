/**
 * EventoCard.jsx
 * Card visual de evento na timeline — design hierárquico com ícone colorido,
 * título, descrição, chips de metadado e impacto colorido.
 */

import { tipoConfig, IMPACTOS } from '../../lib/eventoTipos'

const fmtData = (iso) => {
  if (!iso) return '—'
  return new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR', {
    day: '2-digit', month: 'short',
  })
}

const initials = (nome) =>
  (nome ?? '?').split(' ').slice(0, 2).map(p => p[0]).join('').toUpperCase()

const fmtMoney = (v, moeda = 'BRL') => {
  if (v == null) return null
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: moeda }).format(v)
}

export default function EventoCard({ evento, onClick, pessoaNome, setorNome }) {
  const cfg     = tipoConfig(evento.tipo)
  const impacto = IMPACTOS[evento.impacto]

  return (
    <button
      onClick={() => onClick?.(evento)}
      className="w-full text-left group flex gap-3 mb-2"
    >
      {/* Ícone colorido */}
      <div
        className="w-11 h-11 rounded-xl flex items-center justify-center text-xl shrink-0 transition-transform group-hover:scale-105"
        style={{
          background: `${cfg.cor}15`,
          border: `1px solid ${cfg.cor}30`,
        }}
      >
        {cfg.emoji}
      </div>

      {/* Card */}
      <div className="flex-1 card p-3 group-hover:shadow-md transition-shadow">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="min-w-0 flex-1">
            {/* Tipo + impacto inline */}
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span
                className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full"
                style={{ background: `${cfg.cor}15`, color: cfg.cor }}
              >
                {cfg.label}
              </span>
              {impacto && (
                <span
                  className="text-[10px] font-medium px-2 py-0.5 rounded-full"
                  style={{ background: `${impacto.cor}15`, color: impacto.cor }}
                >
                  {impacto.emoji} {impacto.label}
                </span>
              )}
              {evento.valor != null && (
                <span className="text-[11px] font-bold" style={{ color: cfg.cor }}>
                  {fmtMoney(evento.valor, evento.moeda)}
                </span>
              )}
            </div>

            {/* Título */}
            <div className="text-[14px] font-bold text-white leading-snug">
              {evento.titulo}
            </div>

            {/* Descrição / impacto */}
            {(evento.descricao || evento.impacto_descricao) && (
              <div className="text-[12px] text-gray mt-1 line-clamp-2">
                {evento.descricao || evento.impacto_descricao}
              </div>
            )}
          </div>

          {/* Data alinhada à direita */}
          <div className="text-right shrink-0">
            <div className="text-[13px] font-display font-bold text-white">
              {fmtData(evento.event_date)}
            </div>
            {evento.event_date && (
              <div className="text-[10px] text-gray">
                {new Date(`${evento.event_date}T00:00:00`).toLocaleDateString('pt-BR', { weekday: 'short' })}
              </div>
            )}
          </div>
        </div>

        {/* Footer: setor + responsável + cliente + tags */}
        {(setorNome || pessoaNome || evento.cliente || (evento.tags ?? []).length > 0) && (
          <div className="flex items-center gap-2 flex-wrap mt-2 pt-2 border-t border-border">
            {setorNome && (
              <span className="text-[11px] text-gray inline-flex items-center gap-1">
                🏢 {setorNome}
              </span>
            )}
            {evento.cliente && (
              <span className="text-[11px] text-gray inline-flex items-center gap-1">
                🏷 {evento.cliente}
              </span>
            )}
            {pessoaNome && (
              <div className="inline-flex items-center gap-1.5 text-[11px] text-gray">
                <div
                  className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-surface"
                  style={{ background: cfg.cor }}
                >
                  {initials(pessoaNome)}
                </div>
                {pessoaNome}
              </div>
            )}
            {(evento.tags ?? []).map(tag => (
              <span key={tag} className="text-[10px] text-blue-light bg-blue-50 px-1.5 py-0.5 rounded">
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </button>
  )
}
