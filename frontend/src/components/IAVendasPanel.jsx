/**
 * IAVendasPanel.jsx — Painel de inteligência de vendas (regras, zero custo).
 * Mostra: próxima melhor ação, badge de risco, resumo do lead e atalho de cadência.
 */
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { proximaAcao, dealEmRisco, resumoLead, URGENCIA_STYLE } from '../lib/salesIntelligence.js'

export default function IAVendasPanel({ lead, deal, followups = [], onIniciarCadencia }) {
  const [ultimaAtividade, setUltimaAtividade] = useState(undefined) // undefined = carregando

  useEffect(() => {
    if (!lead?.id) return
    let cancel = false
    ;(async () => {
      const { data } = await supabase
        .from('lead_atividades')
        .select('created_at')
        .eq('lead_id', lead.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (!cancel) setUltimaAtividade(data?.created_at ?? null)
    })()
    return () => { cancel = true }
  }, [lead?.id])

  if (!lead) return null

  const pendentes = followups.filter(f => f.status !== 'concluido').length
  const acao = proximaAcao(lead, deal, ultimaAtividade, pendentes)
  const risco = dealEmRisco(lead, deal, ultimaAtividade)
  const bullets = resumoLead(lead, deal, { followups, ultimaAtividadeISO: ultimaAtividade })

  const urg = acao ? (URGENCIA_STYLE[acao.urgencia] ?? URGENCIA_STYLE.media) : null

  return (
    <div className="rounded-card border border-blue/25 overflow-hidden mb-4" style={{ background: 'linear-gradient(135deg, #EFF6FF 0%, #F5F3FF 100%)' }}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-blue/15">
        <div className="flex items-center gap-2">
          <span className="text-[15px]">🤖</span>
          <span className="text-[12px] font-bold uppercase tracking-wider text-blue">Inteligência de Vendas</span>
        </div>
        {risco.risco && (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: '#FEF2F2', color: '#FF4D6D', border: '1px solid #FCA5A5' }}>
            ⚠ Em risco
          </span>
        )}
      </div>

      <div className="p-4 space-y-3">
        {/* Próxima ação */}
        {acao && (
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg flex items-center justify-center text-[16px] shrink-0" style={{ background: `${acao.cor}1A` }}>
              🎯
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[13px] font-bold" style={{ color: '#11121A' }}>{acao.acao}</span>
                {urg && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full uppercase tracking-wide" style={{ background: urg.bg, color: urg.color }}>
                    {urg.label}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-gray mt-0.5">{acao.motivo}</p>
            </div>
          </div>
        )}

        {/* Aviso de risco detalhado */}
        {risco.risco && (
          <div className="text-[11px] px-3 py-2 rounded-input" style={{ background: '#FEF2F2', color: '#B91C1C', border: '1px solid #FECACA' }}>
            ⚠ <strong>Deal em risco:</strong> {risco.motivo}
          </div>
        )}

        {/* Resumo em bullets */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {bullets.map((b, i) => (
            <div key={i} className="flex items-start gap-1.5 text-[11px] text-[#334155]">
              <span className="text-blue mt-0.5">•</span>
              <span>{b}</span>
            </div>
          ))}
        </div>

        {/* Atalho de cadência */}
        {onIniciarCadencia && lead.status !== 'fechado' && lead.status !== 'perdido' && (
          <button
            onClick={onIniciarCadencia}
            className="w-full text-[12px] font-semibold py-2 rounded-input border border-blue/40 text-blue hover:bg-blue/10 transition-colors"
          >
            ⚡ Iniciar cadência de follow-up
          </button>
        )}
      </div>
    </div>
  )
}
