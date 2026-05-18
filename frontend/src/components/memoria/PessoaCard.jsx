/**
 * PessoaCard.jsx
 * Card visual de uma pessoa — usado no PessoasGrid.
 */

import { categoriaPessoaConfig } from '../../lib/eventoTipos'

const initials = (nome) =>
  (nome ?? '?').split(' ').slice(0, 2).map(p => p[0]).join('').toUpperCase()

export default function PessoaCard({ pessoa, eventCount = 0, onClick, setorNome }) {
  const cfg = categoriaPessoaConfig(pessoa.categoria)

  return (
    <button
      onClick={() => onClick?.(pessoa)}
      className="card p-3 text-left group hover:shadow-md hover:-translate-y-0.5 transition-all relative overflow-hidden"
    >
      {/* Faixa colorida lateral */}
      <div className="absolute left-0 top-0 bottom-0 w-1" style={{ background: cfg.cor }} />

      <div className="flex items-start gap-3 pl-2">
        {/* Avatar */}
        <div
          className="w-12 h-12 rounded-full flex items-center justify-center text-surface font-bold text-[15px] shrink-0"
          style={{ background: cfg.cor }}
        >
          {initials(pessoa.nome)}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-0.5">
            <span
              className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded"
              style={{ background: `${cfg.cor}15`, color: cfg.cor }}
            >
              {cfg.emoji} {cfg.label}
            </span>
            {pessoa.lead_id && (
              <span className="text-[9px] text-gray bg-surface-2 px-1.5 py-0.5 rounded">↻ CRM</span>
            )}
          </div>
          <div className="text-[13px] font-bold text-white truncate">{pessoa.nome}</div>
          {pessoa.empresa && (
            <div className="text-[11px] text-gray truncate">{pessoa.empresa}</div>
          )}
          {!pessoa.empresa && pessoa.cargo && (
            <div className="text-[11px] text-gray truncate">{pessoa.cargo}</div>
          )}
          {setorNome && (
            <div className="text-[10px] text-gray mt-0.5">🏢 {setorNome}</div>
          )}
        </div>
      </div>

      {/* Stats footer */}
      <div className="flex items-center justify-between mt-3 pt-2 border-t border-border">
        <div className="flex items-center gap-3 text-[10px] text-gray">
          {pessoa.email && <span title={pessoa.email}>📧</span>}
          {pessoa.telefone && <span title={pessoa.telefone}>📱</span>}
        </div>
        <div className="text-[10px] font-semibold" style={{ color: cfg.cor }}>
          {eventCount} {eventCount === 1 ? 'evento' : 'eventos'}
        </div>
      </div>
    </button>
  )
}
