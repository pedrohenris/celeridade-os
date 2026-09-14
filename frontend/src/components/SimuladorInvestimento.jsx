/**
 * SimuladorInvestimento.jsx — "Vale a pena comprar isso agora?"
 * Caixa livre = caixa − reservas (potes) − reembolsos pendentes − saídas dos próximos 30 dias.
 * Veredito semáforo pelo runway pós-gasto vs. runway mínimo (configurável pela empresa).
 * Forecast do CRM entra só como informação (decisão do Pedro).
 */
import { useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { fmtBRL } from '../lib/formatters'
import { toast } from '../lib/toast'

export default function SimuladorInvestimento({
  caixa = 0,
  reservas = [],
  reservasTotal = 0,
  reembolsosPendentes = 0,
  saidas30d = 0,
  burnMensal = 0,
  receitaMediaMensal = 0,
  forecastTotal = 0,
  runwayMinimo = 3,
  onReload,
}) {
  const { empresaId } = useAuth()
  const caixaLivre = caixa - reservasTotal - reembolsosPendentes - saidas30d

  // ---- Reservas (potes) ----
  const [novoNome, setNovoNome] = useState('')
  const [novoValor, setNovoValor] = useState('')
  async function addReserva() {
    if (!novoNome.trim() || !Number(novoValor)) {
      toast.error('Informe nome e valor da reserva.')
      return
    }
    const { error } = await supabase.from('financeiro_reservas').insert({ nome: novoNome.trim(), valor: Number(novoValor) })
    if (error) return toast.error(error.message)
    setNovoNome(''); setNovoValor('')
    onReload?.()
  }
  async function removerReserva(id) {
    const { error } = await supabase.from('financeiro_reservas').delete().eq('id', id)
    if (error) return toast.error(error.message)
    onReload?.()
  }

  // ---- Config runway mínimo ----
  const [runwayInput, setRunwayInput] = useState(String(runwayMinimo))
  async function salvarRunway() {
    const v = Number(runwayInput)
    if (!v || v <= 0) return toast.error('Runway mínimo inválido.')
    const { error } = await supabase
      .from('financeiro_config')
      .upsert({ empresa_id: empresaId, runway_minimo_meses: v, updated_at: new Date().toISOString() }, { onConflict: 'empresa_id' })
    if (error) return toast.error(error.message)
    toast.success('Runway mínimo salvo.')
    onReload?.()
  }

  // ---- Simulação ----
  const [form, setForm] = useState({ valor: '', tipo: 'unico', categoria: '', data: '' })
  const [resultado, setResultado] = useState(null)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  function simular() {
    const v = Number(form.valor)
    if (!v || v <= 0) {
      toast.error('Informe o valor do investimento.')
      return
    }
    const recorrente = form.tipo === 'recorrente'
    const caixaLivrePos = caixaLivre - v
    const burnEf = burnMensal + (recorrente ? v : 0)
    const runwayPos = burnEf > 0 ? caixaLivrePos / burnEf : caixaLivrePos >= 0 ? Infinity : 0

    let cor, emoji, titulo
    if (caixaLivrePos < 0) {
      cor = '#FF4D6D'; emoji = '🔴'; titulo = 'Não recomendado agora'
    } else if (runwayPos >= runwayMinimo) {
      cor = '#19C37D'; emoji = '🟢'; titulo = 'Pode comprar'
    } else if (runwayPos >= 1) {
      cor = '#FDAB3D'; emoji = '🟡'; titulo = 'Compra com ressalva'
    } else {
      cor = '#FF4D6D'; emoji = '🔴'; titulo = 'Não recomendado agora'
    }

    const runwayTxt = runwayPos === Infinity ? 'sem despesas recorrentes registradas' : `~${runwayPos.toFixed(1)} ${runwayPos === 1 ? 'mês' : 'meses'} de operação`
    let texto = `Após esse gasto, o caixa livre cairia para ${fmtBRL(caixaLivrePos)}, garantindo ${runwayTxt} no ritmo atual de despesas.`
    if (reembolsosPendentes > 0) texto += ` Você ainda tem ${fmtBRL(reembolsosPendentes)} em reembolsos pendentes.`
    if (forecastTotal > 0) texto += ` Em vendas em aberto (forecast do CRM): ${fmtBRL(forecastTotal)} — não contabilizado como caixa garantido.`

    let projecao = null
    if (recorrente) {
      const pct = receitaMediaMensal > 0 ? (v / receitaMediaMensal) * 100 : null
      projecao = {
        m3: v * 3, m6: v * 6, m12: v * 12,
        pctReceita: pct,
      }
    }
    setResultado({ cor, emoji, titulo, texto, caixaLivrePos, runwayPos, recorrente, valor: v, projecao })
  }

  async function registrarMemoria() {
    if (!resultado) return
    const desc = `Simulação de ${resultado.recorrente ? 'gasto recorrente' : 'investimento'} de ${fmtBRL(resultado.valor)}${form.categoria ? ` (${form.categoria})` : ''}. Veredito: ${resultado.titulo}. ${resultado.texto}`
    const { error } = await supabase.from('eventos').insert({
      titulo: `Decisão financeira: ${form.categoria || 'investimento'} ${fmtBRL(resultado.valor)} — ${resultado.titulo}`,
      descricao: desc,
      tipo: 'decisao',
      event_date: new Date().toISOString(),
    })
    if (error) return toast.error(error.message)
    toast.success('Registrado na Memória como decisão.')
  }

  const linhasCaixa = [
    { l: 'Caixa da empresa', v: caixa, sinal: '' },
    { l: 'Reservas (potes)', v: -reservasTotal, sinal: '−' },
    { l: 'Reembolsos pendentes', v: -reembolsosPendentes, sinal: '−' },
    { l: 'Saídas dos próximos 30 dias', v: -saidas30d, sinal: '−' },
  ]

  return (
    <div className="space-y-5">
      {/* Caixa livre — composição */}
      <div className="card p-5">
        <div className="label-uppercase mb-3">Caixa livre (base da simulação)</div>
        <div className="space-y-1.5 max-w-md">
          {linhasCaixa.map((x) => (
            <div key={x.l} className="flex items-center justify-between text-[13px]">
              <span className="text-gray">{x.sinal} {x.l}</span>
              <span className={x.v < 0 ? 'text-red' : 'text-text-primary'}>{fmtBRL(Math.abs(x.v))}</span>
            </div>
          ))}
          <div className="flex items-center justify-between border-t border-border pt-2 mt-1">
            <span className="font-medium">= Caixa livre</span>
            <span className="font-display font-bold text-[18px]" style={{ color: caixaLivre >= 0 ? '#19C37D' : '#FF4D6D' }}>{fmtBRL(caixaLivre)}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Reservas */}
        <div className="card p-5">
          <div className="label-uppercase mb-3">Reservas / potes</div>
          <p className="text-[12px] text-gray mb-3">Caixa que não deve entrar na conta de "posso gastar": impostos a recolher, 13º, reserva de emergência.</p>
          <div className="space-y-1.5 mb-3">
            {reservas.length === 0 ? (
              <div className="text-[12px] text-gray">Nenhuma reserva ainda.</div>
            ) : reservas.map((r) => (
              <div key={r.id} className="flex items-center justify-between text-[13px] bg-surface-2 rounded-md px-2.5 py-1.5">
                <span className="text-text-primary truncate mr-2">{r.nome}</span>
                <span className="flex items-center gap-2 shrink-0">
                  <span className="text-text-primary">{fmtBRL(r.valor)}</span>
                  <button className="text-red hover:underline text-[11px]" onClick={() => removerReserva(r.id)}>remover</button>
                </span>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input className="input flex-1" placeholder="Nome (ex: Impostos)" value={novoNome} onChange={(e) => setNovoNome(e.target.value)} />
            <input type="number" className="input w-28" placeholder="R$" value={novoValor} onChange={(e) => setNovoValor(e.target.value)} />
            <button className="btn-secondary text-[12px] whitespace-nowrap" onClick={addReserva}>Adicionar</button>
          </div>
        </div>

        {/* Configuração */}
        <div className="card p-5">
          <div className="label-uppercase mb-3">Configuração</div>
          <label className="label-uppercase block mb-1 text-gray">Runway mínimo (meses)</label>
          <p className="text-[12px] text-gray mb-2">Quantos meses de operação a empresa quer manter como colchão. Define o 🟢/🟡/🔴 do simulador e o alerta de caixa baixo.</p>
          <div className="flex items-center gap-2">
            <input type="number" min="1" step="0.5" className="input w-28" value={runwayInput} onChange={(e) => setRunwayInput(e.target.value)} />
            <button className="btn-secondary text-[12px]" onClick={salvarRunway}>Salvar</button>
          </div>
          <div className="text-[12px] text-gray mt-3">
            Burn mensal (média 90d): <span className="text-text-primary">{fmtBRL(burnMensal)}</span><br />
            Vendas em aberto (forecast CRM): <span className="text-text-primary">{fmtBRL(forecastTotal)}</span>
          </div>
        </div>
      </div>

      {/* Simulador */}
      <div className="card p-5">
        <div className="label-uppercase mb-3">Simular investimento — "vale a pena comprar agora?"</div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="label-uppercase block mb-1 text-gray">Valor</label>
            <input type="number" className="input" placeholder="R$" value={form.valor} onChange={set('valor')} />
          </div>
          <div>
            <label className="label-uppercase block mb-1 text-gray">Tipo</label>
            <select className="input" value={form.tipo} onChange={set('tipo')}>
              <option value="unico">Único</option>
              <option value="recorrente">Recorrente (mensal)</option>
            </select>
          </div>
          <div>
            <label className="label-uppercase block mb-1 text-gray">Categoria (opcional)</label>
            <input className="input" placeholder="Equipamento, Marketing…" value={form.categoria} onChange={set('categoria')} />
          </div>
          <div>
            <label className="label-uppercase block mb-1 text-gray">Data prevista (opcional)</label>
            <input type="date" className="input" value={form.data} onChange={set('data')} />
          </div>
        </div>
        <button className="btn-primary mt-4" onClick={simular}>Simular</button>

        {resultado && (
          <div className="mt-4 rounded-lg border p-4" style={{ borderColor: resultado.cor, background: `${resultado.cor}10` }}>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xl">{resultado.emoji}</span>
              <span className="font-display font-bold text-[16px]" style={{ color: resultado.cor }}>{resultado.titulo}</span>
            </div>
            <p className="text-[13px] text-text-primary">{resultado.texto}</p>
            {resultado.projecao && (
              <div className="text-[12px] text-gray mt-2">
                Gasto recorrente acumulado: <b className="text-text-primary">{fmtBRL(resultado.projecao.m3)}</b> em 3m ·{' '}
                <b className="text-text-primary">{fmtBRL(resultado.projecao.m6)}</b> em 6m ·{' '}
                <b className="text-text-primary">{fmtBRL(resultado.projecao.m12)}</b> em 12m
                {resultado.projecao.pctReceita != null && <> — equivale a <b className="text-text-primary">{resultado.projecao.pctReceita.toFixed(0)}%</b> da receita média mensal.</>}
              </div>
            )}
            <button className="text-[12px] text-blue hover:underline mt-3" onClick={registrarMemoria}>
              📌 Registrar esta decisão na Memória
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
