/**
 * OrcamentoView.jsx — Orçado (mensal) × Realizado (no período) por centro de custo,
 * + Ponto de Equilíbrio (custo fixo = OPEX total). Realizado respeita o período do filtro.
 */
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { fmtBRL } from '../lib/formatters'
import { saidaEfetiva } from '../lib/financeiro.js'
import { toast } from '../lib/toast'

const dia = (v) => (v ? String(v).slice(0, 10) : null)
const emPeriodo = (d, ini, fim) => {
  if (!d) return false
  const x = dia(d)
  if (ini && x < dia(ini)) return false
  if (fim && x >= dia(fim)) return false
  return true
}
function mesesNoPeriodo(start, end) {
  if (!start || !end) return 1
  const a = new Date(start + 'T00:00:00')
  const b = new Date(end + 'T00:00:00')
  return Math.max(1, (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()))
}
// pró-labore conta dentro de "Pessoal"
const aliasCategoria = (c) => (c === 'Pró-labore' ? 'Pessoal' : c || 'Outros')

export default function OrcamentoView({ orcamento = [], movimentacoes = [], receitaPeriodo = 0, start = null, end = null, periodoLabel = 'no período', onReload }) {
  const meses = mesesNoPeriodo(start, end)

  // Custo de pessoal (folha) — agregado vindo do RH (RPC; sem expor salários individuais)
  const [custoPessoal, setCustoPessoal] = useState(null)
  useEffect(() => {
    supabase.rpc('rh_custo_pessoal').then(({ data }) => setCustoPessoal(Array.isArray(data) ? data[0] : data))
  }, [])

  const realizadoPorCat = useMemo(() => {
    const acc = {}
    for (const m of movimentacoes) {
      const ef = saidaEfetiva(m)
      if (!ef.conta || !emPeriodo(ef.data, start, end)) continue
      const cat = aliasCategoria(m.categoria)
      acc[cat] = (acc[cat] || 0) + Number(m.valor || 0)
    }
    return acc
  }, [movimentacoes, start, end])

  const linhas = useMemo(() => {
    const catsOrcadas = new Set(orcamento.map((o) => o.categoria))
    const rows = orcamento.map((o) => {
      const orcadoPeriodo = Number(o.valor_orcado || 0) * meses
      const realizado = realizadoPorCat[o.categoria] || 0
      return { ...o, orcadoPeriodo, realizado, desvio: realizado - orcadoPeriodo }
    })
    // categorias com gasto realizado mas sem orçamento
    for (const [cat, val] of Object.entries(realizadoPorCat)) {
      if (!catsOrcadas.has(cat)) rows.push({ id: `extra-${cat}`, categoria: cat, tipo: 'sem orçamento', valor_orcado: 0, orcadoPeriodo: 0, realizado: val, desvio: val, _extra: true })
    }
    return rows.sort((a, b) => b.realizado - a.realizado)
  }, [orcamento, realizadoPorCat, meses])

  const custoFixoMensal = useMemo(
    () => orcamento.filter((o) => o.tipo === 'opex').reduce((s, o) => s + Number(o.valor_orcado || 0), 0),
    [orcamento],
  )
  const receitaMensalMedia = receitaPeriodo / meses
  const pctEquilibrio = custoFixoMensal > 0 ? Math.min(100, (receitaMensalMedia / custoFixoMensal) * 100) : 0

  // edição inline / novo
  const [novo, setNovo] = useState({ categoria: '', tipo: 'opex', valor: '' })
  async function salvarCampo(id, campo, valor) {
    const v = campo === 'valor_orcado' ? Number(valor) || 0 : valor
    const { error } = await supabase.from('financeiro_orcamento').update({ [campo]: v }).eq('id', id)
    if (error) toast.error(error.message)
    else onReload?.()
  }
  async function orcarExtra(categoria) {
    const { error } = await supabase.from('financeiro_orcamento').insert({ categoria, tipo: 'opex', valor_orcado: 0 })
    if (error) toast.error(error.message)
    else onReload?.()
  }
  async function adicionar() {
    if (!novo.categoria.trim()) return toast.error('Informe a categoria.')
    const { error } = await supabase.from('financeiro_orcamento').insert({ categoria: novo.categoria.trim(), tipo: novo.tipo, valor_orcado: Number(novo.valor) || 0 })
    if (error) return toast.error(error.message)
    setNovo({ categoria: '', tipo: 'opex', valor: '' })
    onReload?.()
  }
  async function remover(id) {
    const { error } = await supabase.from('financeiro_orcamento').delete().eq('id', id)
    if (error) toast.error(error.message)
    else onReload?.()
  }

  return (
    <div className="space-y-5">
      {/* Ponto de equilíbrio */}
      <div className="card p-5">
        <div className="label-uppercase mb-1">Ponto de Equilíbrio mensal</div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="font-display font-extrabold text-[28px]" style={{ color: '#2222FF' }}>{fmtBRL(custoFixoMensal)}</div>
            <div className="text-xs text-gray">Faturamento mínimo/mês para cobrir os custos fixos (OPEX)</div>
          </div>
          <div className="text-right">
            <div className="text-xs text-gray">Receita média mensal {periodoLabel}</div>
            <div className="font-display font-bold text-[18px]" style={{ color: receitaMensalMedia >= custoFixoMensal ? '#19C37D' : '#FDAB3D' }}>{fmtBRL(receitaMensalMedia)}</div>
          </div>
        </div>
        <div className="h-2 rounded-full bg-surface-2 overflow-hidden mt-3">
          <div className="h-full rounded-full" style={{ width: `${pctEquilibrio}%`, background: pctEquilibrio >= 100 ? '#19C37D' : '#FDAB3D' }} />
        </div>
        <div className="text-[11px] text-gray mt-1">
          {receitaMensalMedia >= custoFixoMensal
            ? `Acima do ponto de equilíbrio (+${fmtBRL(receitaMensalMedia - custoFixoMensal)}/mês).`
            : `Faltam ${fmtBRL(custoFixoMensal - receitaMensalMedia)}/mês para o ponto de equilíbrio.`}
        </div>
      </div>

      {/* Custo de pessoal (folha — do módulo RH) */}
      {custoPessoal && Number(custoPessoal.total) > 0 && (
        <div className="card p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="label-uppercase mb-1">Custo de pessoal (folha) · {custoPessoal.n} pessoa(s)</div>
              <div className="font-display font-extrabold text-[26px]" style={{ color: '#7C3AED' }}>{fmtBRL(custoPessoal.total)}<span className="text-[13px] text-gray font-normal"> /mês</span></div>
              <div className="text-[11px] text-gray mt-1">
                CLT {fmtBRL(custoPessoal.clt)} · Pró-labore {fmtBRL(custoPessoal.pro_labore)} · PJ {fmtBRL(custoPessoal.pj)}
              </div>
            </div>
            <div className="text-right text-[11px] text-gray max-w-[260px]">
              Soma das remunerações vigentes cadastradas no <strong>RH</strong> (apenas o total — sem valores individuais). Use como referência para o orçamento de <strong>Pessoal</strong>.
            </div>
          </div>
        </div>
      )}

      {/* Tabela orçado × realizado */}
      <div className="card p-4 overflow-x-auto">
        <div className="label-uppercase mb-3">Orçado × Realizado {periodoLabel} {meses > 1 ? `(${meses} meses)` : ''}</div>
        <table className="w-full text-[13px]">
          <thead>
            <tr className="text-gray label-uppercase text-[11px] text-left border-b border-border">
              <th className="py-2">Centro de custo</th>
              <th className="py-2">Tipo</th>
              <th className="py-2 text-right">Orçado</th>
              <th className="py-2 text-right">Realizado</th>
              <th className="py-2 text-right">Desvio</th>
              <th className="py-2"></th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((r) => {
              const acima = r.desvio > 0
              const pct = r.orcadoPeriodo > 0 ? Math.round((r.desvio / r.orcadoPeriodo) * 100) : null
              return (
                <tr key={r.id} className="border-b border-border/60">
                  <td className="py-2">
                    {r._extra ? (
                      <span className="text-gray">{r.categoria}</span>
                    ) : (
                      <input
                        defaultValue={r.categoria}
                        className="input py-1 text-[13px] w-44"
                        onBlur={(e) => e.target.value.trim() && e.target.value !== r.categoria && salvarCampo(r.id, 'categoria', e.target.value.trim())}
                      />
                    )}
                  </td>
                  <td className="py-2">
                    {r._extra ? (
                      <span className="text-gray uppercase text-[11px]">{r.tipo}</span>
                    ) : (
                      <select className="input py-1 text-[12px] w-24" value={r.tipo} onChange={(e) => salvarCampo(r.id, 'tipo', e.target.value)}>
                        <option value="opex">OPEX</option>
                        <option value="capex">CAPEX</option>
                      </select>
                    )}
                  </td>
                  <td className="py-2 text-right">
                    {r._extra ? <span className="text-gray">—</span> : (
                      <input
                        type="number"
                        defaultValue={r.valor_orcado}
                        className="input py-1 text-[13px] w-28 text-right"
                        onBlur={(e) => Number(e.target.value) !== Number(r.valor_orcado) && salvarCampo(r.id, 'valor_orcado', e.target.value)}
                      />
                    )}
                  </td>
                  <td className="py-2 text-right text-text-primary">{fmtBRL(r.realizado)}</td>
                  <td className="py-2 text-right font-medium" style={{ color: acima ? '#FF4D6D' : '#19C37D' }}>
                    {acima ? '+' : ''}{fmtBRL(r.desvio)}{pct != null ? ` (${pct > 0 ? '+' : ''}${pct}%)` : ''}
                  </td>
                  <td className="py-2 text-right">
                    {r._extra
                      ? <button className="text-blue hover:underline text-[11px]" onClick={() => orcarExtra(r.categoria)}>+ orçar</button>
                      : <button className="text-red hover:underline text-[11px]" onClick={() => remover(r.id)}>remover</button>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>

        {/* Adicionar */}
        <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-border">
          <input className="input flex-1 min-w-[160px]" placeholder="Novo centro de custo" value={novo.categoria} onChange={(e) => setNovo((n) => ({ ...n, categoria: e.target.value }))} />
          <select className="input w-28" value={novo.tipo} onChange={(e) => setNovo((n) => ({ ...n, tipo: e.target.value }))}>
            <option value="opex">OPEX</option>
            <option value="capex">CAPEX</option>
          </select>
          <input type="number" className="input w-28" placeholder="Orçado/mês" value={novo.valor} onChange={(e) => setNovo((n) => ({ ...n, valor: e.target.value }))} />
          <button className="btn-secondary text-[12px]" onClick={adicionar}>Adicionar</button>
        </div>
      </div>
    </div>
  )
}
