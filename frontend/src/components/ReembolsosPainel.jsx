import { useState } from 'react'
import { supabase } from '../lib/supabase'

const fmtBRL = (v) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v || 0))

const fmtData = (iso) =>
  iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR') : '—'

const FORMA_LABEL = {
  dinheiro_proprio: 'Dinheiro próprio',
  cartao_pessoal: 'Cartão pessoal',
}

// Painel de reembolsos por sócio
// Props: socios[], saidasPessoais[] (tipo=saida, forma pessoal, pago_por !=null), onChange()
export default function ReembolsosPainel({ socios, saidasPessoais, onChange }) {
  const [expandidos, setExpandidos] = useState({})
  const [loading, setLoading] = useState(false)

  // Agrupa saídas por sócio
  const porSocio = {}
  for (const s of saidasPessoais) {
    if (!s.pago_por) continue
    ;(porSocio[s.pago_por] ??= []).push(s)
  }

  function toggleExpandido(id) {
    setExpandidos((e) => ({ ...e, [id]: !e[id] }))
  }

  async function marcarTodasComoReembolsadas(socioId) {
    if (!confirm('Marcar todas as pendências deste sócio como reembolsadas?')) return
    setLoading(true)
    const hoje = new Date().toISOString().slice(0, 10)
    const { error } = await supabase
      .from('movimentacoes')
      .update({ reembolsado: true, data_reembolso: hoje })
      .eq('pago_por', socioId)
      .eq('reembolsado', false)
      .eq('tipo', 'saida')
    setLoading(false)
    if (error) {
      alert(`Falha: ${error.message}`)
      return
    }
    onChange?.()
  }

  async function toggleItem(item) {
    setLoading(true)
    const hoje = new Date().toISOString().slice(0, 10)
    const payload = item.reembolsado
      ? { reembolsado: false, data_reembolso: null }
      : { reembolsado: true, data_reembolso: hoje }
    const { error } = await supabase.from('movimentacoes').update(payload).eq('id', item.id)
    setLoading(false)
    if (error) {
      alert(`Falha: ${error.message}`)
      return
    }
    onChange?.()
  }

  if (socios.length === 0) {
    return (
      <div className="card p-8 text-center text-sm text-gray">
        Nenhum sócio cadastrado. Adicione na tabela <code>socios</code> do Supabase.
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {socios.map((socio) => {
        const itens = porSocio[socio.id] ?? []
        const pendentes = itens.filter((i) => !i.reembolsado)
        const totalPendente = pendentes.reduce((sum, i) => sum + Number(i.valor || 0), 0)
        const temPendencia = pendentes.length > 0
        const aberto = expandidos[socio.id]

        return (
          <div
            key={socio.id}
            className={[
              'card p-4 flex flex-col gap-3',
              temPendencia ? 'border-yellow/40' : 'opacity-70',
            ].join(' ')}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-display font-bold text-[15px]">{socio.nome}</div>
                <div className="label-uppercase mt-1">
                  {temPendencia ? `${pendentes.length} pendência(s)` : 'Sem pendências'}
                </div>
              </div>
              <div className="text-right">
                <div
                  className={[
                    'font-display font-bold text-lg',
                    temPendencia ? 'text-yellow' : 'text-gray',
                  ].join(' ')}
                >
                  {fmtBRL(totalPendente)}
                </div>
              </div>
            </div>

            {temPendencia && (
              <>
                <button
                  onClick={() => marcarTodasComoReembolsadas(socio.id)}
                  disabled={loading}
                  className="btn-primary w-full text-[12px] py-2"
                >
                  Marcar tudo reembolsado
                </button>

                <button
                  onClick={() => toggleExpandido(socio.id)}
                  className="text-[11px] text-gray hover:text-white transition-colors"
                >
                  {aberto ? '− Ocultar' : `+ Ver ${pendentes.length} item(ns)`}
                </button>

                {aberto && (
                  <ul className="space-y-1.5 border-t border-border pt-3">
                    {itens.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-start justify-between gap-2 text-[12px]"
                      >
                        <div className="min-w-0 flex-1">
                          <div
                            className={[
                              'truncate',
                              item.reembolsado ? 'text-gray line-through' : 'text-white',
                            ].join(' ')}
                          >
                            {item.descricao}
                          </div>
                          <div className="text-[10px] text-gray">
                            {fmtData(item.data)} · {FORMA_LABEL[item.forma_pagamento] ?? ''}
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <span
                            className={
                              item.reembolsado ? 'text-gray line-through' : 'text-yellow'
                            }
                          >
                            {fmtBRL(item.valor)}
                          </span>
                          <button
                            onClick={() => toggleItem(item)}
                            disabled={loading}
                            className="text-[10px] text-gray hover:text-white"
                          >
                            {item.reembolsado ? 'Desfazer' : 'Marcar pago'}
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        )
      })}
    </div>
  )
}
