import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { fmtBRL, fmtDataCurta as fmtData } from '../lib/formatters'
import { toast } from '../lib/toast'
import { hojeISO } from '../lib/datas'

const FORMA_LABEL = {
  dinheiro_proprio: 'Dinheiro próprio',
  cartao_pessoal: 'Cartão pessoal',
}

// Painel de reembolsos por sócio — com trilha de auditoria automática
// Props: socios[], saidasPessoais[] (tipo=saida, forma pessoal, pago_por !=null), onChange()
export default function ReembolsosPainel({ socios, saidasPessoais, onChange }) {
  const { user } = useAuth()
  const [expandidos, setExpandidos] = useState({})
  const [loading, setLoading] = useState(false)
  const [historico, setHistorico] = useState([])
  const [histAberto, setHistAberto] = useState(false)

  // Agrupa saídas por sócio
  const porSocio = {}
  for (const s of saidasPessoais) {
    if (!s.pago_por) continue
    ;(porSocio[s.pago_por] ??= []).push(s)
  }

  // Carrega histórico de pagamentos
  useEffect(() => { carregarHistorico() }, [])
  async function carregarHistorico() {
    const { data } = await supabase
      .from('reembolso_pagamentos')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20)
    setHistorico(data ?? [])
  }

  function toggleExpandido(id) {
    setExpandidos((e) => ({ ...e, [id]: !e[id] }))
  }

  async function marcarTodasComoReembolsadas(socio) {
    const itens = (porSocio[socio.id] ?? []).filter(i => !i.reembolsado)
    if (itens.length === 0) return
    const total = itens.reduce((s, i) => s + Number(i.valor || 0), 0)
    if (!confirm(`Confirmar pagamento de ${fmtBRL(total)} para ${socio.nome}?\n${itens.length} pendência(s) serão quitadas e registradas no histórico.`)) return

    setLoading(true)
    const hoje = hojeISO()

    // 1. Marca as movimentações como reembolsadas
    const { error } = await supabase
      .from('movimentacoes')
      .update({ reembolsado: true, data_reembolso: hoje })
      .eq('pago_por', socio.id)
      .eq('reembolsado', false)
      .eq('tipo', 'saida')

    if (error) { setLoading(false); toast.error(`Falha: ${error.message}`); return }

    // 2. Registra o pagamento na trilha de auditoria (automação)
    await supabase.from('reembolso_pagamentos').insert({
      socio_id: socio.id,
      socio_nome: socio.nome,
      valor_total: total,
      qtd_itens: itens.length,
      data_pagamento: hoje,
      pago_por: user?.id ?? null,
    })

    setLoading(false)
    toast.success(`${fmtBRL(total)} reembolsado a ${socio.nome} e registrado no histórico.`)
    carregarHistorico()
    onChange?.()
  }

  async function toggleItem(item) {
    setLoading(true)
    const hoje = hojeISO()
    const payload = item.reembolsado
      ? { reembolsado: false, data_reembolso: null }
      : { reembolsado: true, data_reembolso: hoje }
    const { error } = await supabase.from('movimentacoes').update(payload).eq('id', item.id)
    setLoading(false)
    if (error) { toast.error(`Falha: ${error.message}`); return }
    onChange?.()
  }

  if (socios.length === 0) {
    return (
      <div className="card p-8 text-center text-sm text-gray">
        Nenhum reembolso no momento. Saídas pagas com <strong>dinheiro</strong> ou <strong>cartão próprio</strong> por um sócio ou colaborador aparecem aqui para você quitar.
      </div>
    )
  }

  return (
    <div className="space-y-5">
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
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-display font-bold text-[15px]">{socio.nome}</div>
                  <div className="label-uppercase mt-1">
                    {temPendencia ? `${pendentes.length} pendência(s)` : 'Sem pendências'}
                  </div>
                </div>
                <div className="text-right">
                  <div className={['font-display font-bold text-lg', temPendencia ? 'text-yellow' : 'text-gray'].join(' ')}>
                    {fmtBRL(totalPendente)}
                  </div>
                </div>
              </div>

              {temPendencia && (
                <>
                  <button
                    onClick={() => marcarTodasComoReembolsadas(socio)}
                    disabled={loading}
                    className="btn-primary w-full text-[12px] py-2"
                  >
                    💸 Pagar e registrar {fmtBRL(totalPendente)}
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
                        <li key={item.id} className="flex items-start justify-between gap-2 text-[12px]">
                          <div className="min-w-0 flex-1">
                            <div className={['truncate', item.reembolsado ? 'text-gray line-through' : 'text-white'].join(' ')}>
                              {item.descricao}
                            </div>
                            <div className="text-[10px] text-gray">
                              {fmtData(item.data)} · {FORMA_LABEL[item.forma_pagamento] ?? ''}
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            <span className={item.reembolsado ? 'text-gray line-through' : 'text-yellow'}>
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

      {/* Histórico de reembolsos pagos (trilha de auditoria) */}
      {historico.length > 0 && (
        <div className="card p-4">
          <button
            onClick={() => setHistAberto(v => !v)}
            className="flex items-center justify-between w-full"
          >
            <span className="label-uppercase">🧾 Histórico de reembolsos pagos</span>
            <span className="text-[11px] text-gray">{histAberto ? '− ocultar' : `+ ver ${historico.length}`}</span>
          </button>
          {histAberto && (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-[12px]">
                <thead className="text-gray">
                  <tr className="border-b border-border">
                    <th className="text-left py-2 label-uppercase font-normal">Sócio</th>
                    <th className="text-left py-2 label-uppercase font-normal">Data</th>
                    <th className="text-center py-2 label-uppercase font-normal">Itens</th>
                    <th className="text-right py-2 label-uppercase font-normal">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {historico.map(h => (
                    <tr key={h.id} className="border-b border-border/50">
                      <td className="py-2 font-medium text-white">{h.socio_nome ?? '—'}</td>
                      <td className="py-2 text-gray">{fmtData(h.data_pagamento)}</td>
                      <td className="py-2 text-center text-gray">{h.qtd_itens}</td>
                      <td className="py-2 text-right font-semibold text-green">{fmtBRL(h.valor_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
