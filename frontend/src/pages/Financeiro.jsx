import { useEffect, useMemo, useState } from 'react'
import { useFiltroLembrado } from '../hooks/useFiltroLembrado.js'
import { supabase } from '../lib/supabase'
import { fmtBRL, monthRange } from '../lib/formatters'
import MetricCard from '../components/MetricCard.jsx'
import PageTour from '../components/PageTour.jsx'

const FIN_TOUR = [
  { el: '[data-tour-el="fin-kpis"]', title: 'Saúde do período', desc: 'Receita, saídas, saldo e reembolsos pendentes — no período selecionado.' },
  { el: '[data-tour-el="fin-abas"]', title: 'As áreas do Financeiro', desc: 'Entradas, Saídas, Reembolsos, Contratos, Orçamento, Aging, DRE, Stripe, Cakto e Simulador.' },
  { el: '[data-tour-el="fin-export"]', title: 'Exportar', desc: 'Baixe as movimentações do período em CSV/Excel.' },
]
import EntradasTabela from '../components/EntradasTabela.jsx'
import MovimentacoesTabela from '../components/MovimentacoesTabela.jsx'
import ReembolsosPainel from '../components/ReembolsosPainel.jsx'
import ContratosTabela from '../components/ContratosTabela.jsx'
import MovimentacaoModal from '../components/MovimentacaoModal.jsx'
import DREView from '../components/DREView.jsx'
import CaktoPanel from '../components/CaktoPanel.jsx'
import StripePanel from '../components/StripePanel.jsx'
import SimuladorInvestimento from '../components/SimuladorInvestimento.jsx'
import OrcamentoView from '../components/OrcamentoView.jsx'
import AgingView from '../components/AgingView.jsx'
import { exportarMovimentacoes } from '../lib/exportar.js'
import { valorPipeline } from '../lib/pipeline.js'
import { IconPlus, IconSearch } from '../components/Icons.jsx'
import { receitaRecebida, saidasReais, caixaEmpresa, reembolsosPendentes, aindaAReceber, totalCalote} from '../lib/financeiro.js'
import { hojeISO } from '../lib/datas'

// ---- período ----
const diaStr = (v) => (v ? String(v).slice(0, 10) : null)
function emPeriodo(d, ini, fim) {
  if (!d) return false
  const x = diaStr(d)
  if (ini && x < diaStr(ini)) return false
  if (fim && x >= diaStr(fim)) return false // fim exclusivo
  return true
}
function periodoRange(periodo, ci, cf) {
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth()
  const iso = (d) => d.toISOString().slice(0, 10)
  if (periodo === 'tudo') return { start: null, end: null }
  if (periodo === 'ano') return { start: `${y}-01-01`, end: `${y + 1}-01-01` }
  if (periodo === 'trimestre') {
    const q = Math.floor(m / 3) * 3
    return { start: iso(new Date(y, q, 1)), end: iso(new Date(y, q + 3, 1)) }
  }
  if (periodo === 'custom') {
    if (!ci || !cf) return { start: null, end: null }
    const f = new Date(cf + 'T00:00:00')
    f.setDate(f.getDate() + 1) // fim inclusivo → exclusivo
    return { start: ci, end: iso(f) }
  }
  return monthRange() // mês atual (padrão)
}
const PERIODOS = [
  { v: 'mes', l: 'Este mês' },
  { v: 'trimestre', l: 'Trimestre' },
  { v: 'ano', l: 'Este ano' },
  { v: 'tudo', l: 'Tudo' },
  { v: 'custom', l: 'Personalizado' },
]

export default function Financeiro() {
  const [contratos, setContratos] = useState([])
  const [parcelas, setParcelas] = useState([])
  const [movimentacoes, setMovimentacoes] = useState([])
  const [socios, setSocios] = useState([])
  const [pagantes, setPagantes] = useState([])  // sócios + colaboradores (RPC pessoas_pagantes)
  const [reservas, setReservas] = useState([])
  const [config, setConfig] = useState(null)
  const [deals, setDeals] = useState([])
  // Leads entram só pelo status: é ele que diz se o deal ainda está vivo.
  // Ver lib/pipeline.js — deals.status fica 'aberto' para sempre e mente.
  const [leadsPipeline, setLeadsPipeline] = useState([])
  const [orcamento, setOrcamento] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [tab, setTab] = useFiltroLembrado('fin_tab', 'entradas') // 'entradas' | 'saidas' | 'reembolsos' | 'contratos' | 'dre'
  const [busca, setBusca] = useState('')

  // Filtro de período (afeta KPIs, Entradas, Saídas, Contratos e export)
  const [periodo, setPeriodo] = useFiltroLembrado('fin_periodo', 'mes')
  const [customIni, setCustomIni] = useState('')
  const [customFim, setCustomFim] = useState('')

  // Modal
  const [modal, setModal] = useState({ open: false, mov: null, tipoInicial: 'saida' })

  useEffect(() => {
    load()
  }, [])

  async function load() {
    setLoading(true)
    setError('')
    try {
      const [cQ, pQ, mQ, sQ, rQ, cfgQ, dQ, oQ, pgQ, lQ] = await Promise.all([
        supabase.from('contratos').select('*').order('data_inicio', { ascending: false }),
        supabase.from('parcelas').select('*').order('data_vencimento', { ascending: true }),
        supabase.from('movimentacoes').select('*').order('data', { ascending: false }),
        supabase.from('socios').select('*').eq('ativo', true).order('nome'),
        supabase.from('financeiro_reservas').select('*').order('created_at'),
        supabase.from('financeiro_config').select('*').maybeSingle(),
        supabase.from('deals').select('id, valor, status, lead_id'),
        supabase.from('financeiro_orcamento').select('*').order('valor_orcado', { ascending: false }),
        supabase.rpc('pessoas_pagantes'),
        supabase.from('leads').select('id, status'),
      ])
      if (cQ.error) throw cQ.error
      if (pQ.error) throw pQ.error
      if (mQ.error) throw mQ.error
      if (sQ.error) throw sQ.error
      setContratos(cQ.data ?? [])
      setParcelas(pQ.data ?? [])
      setMovimentacoes(mQ.data ?? [])
      setSocios(sQ.data ?? [])
      setPagantes(pgQ.data ?? [])
      setReservas(rQ.data ?? [])
      setConfig(cfgQ.data ?? null)
      setDeals(dQ.data ?? [])
      setLeadsPipeline(lQ.data ?? [])
      setOrcamento(oQ.data ?? [])
    } catch (e) {
      console.error(e)
      setError(e.message || 'Falha ao carregar dados financeiros.')
    } finally {
      setLoading(false)
    }
  }

  const { start, end } = useMemo(
    () => periodoRange(periodo, customIni, customFim),
    [periodo, customIni, customFim],
  )
  const periodoLabel = periodo === 'tudo' ? '(tudo)' : 'no período'

  const contratosById = useMemo(() => {
    const m = {}
    for (const c of contratos) m[c.id] = c
    return m
  }, [contratos])

  // Mapa de nomes p/ exibir "quem pagou" — sócios + colaboradores (resolve qualquer pago_por)
  const sociosById = useMemo(() => {
    const m = {}
    for (const s of socios) m[s.id] = s
    for (const p of pagantes) m[p.id] = { id: p.id, nome: p.nome }
    return m
  }, [socios, pagantes])

  // Lista do seletor "Pagante" (ativos, dedup por nome, sócio tem precedência)
  const pessoas = useMemo(() => {
    const norm = (x) => (x || '').trim().toLowerCase()
    const fonte = pagantes.length
      ? pagantes
      : socios.map((s) => ({ id: s.id, nome: s.nome, origem: 'socio', ativo: true }))
    const ativos = fonte.filter((p) => p.ativo !== false)
    const socioRows = ativos.filter((p) => p.origem === 'socio')
    const vistos = new Set(socioRows.map((p) => norm(p.nome)))
    const out = [...socioRows]
    for (const p of ativos) {
      if (p.origem === 'socio') continue
      if (vistos.has(norm(p.nome))) continue
      vistos.add(norm(p.nome))
      out.push(p)
    }
    return out
      .map((p) => ({ id: p.id, nome: p.nome }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  }, [pagantes, socios])

  const parcelasByContrato = useMemo(() => {
    const m = {}
    for (const p of parcelas) {
      if (!p.contrato_id) continue
      ;(m[p.contrato_id] ??= []).push(p)
    }
    return m
  }, [parcelas])

  // Listagem unificada de entradas (parcelas + movimentacoes.entrada)
  const entradasUnificadas = useMemo(() => {
    const lista = []
    for (const p of parcelas) {
      const contrato = contratosById[p.contrato_id]
      lista.push({
        id: p.id,
        origem: 'contrato',
        descricao: contrato?.cliente ?? 'Contrato',
        categoria: contrato?.produto ?? null,
        valor: p.valor,
        data: p.data_pagamento || p.data_vencimento,
        status: p.status === 'pago' || p.data_pagamento ? 'pago' : 'pendente',
        _raw: p,
      })
    }
    for (const m of movimentacoes) {
      if (m.tipo !== 'entrada') continue
      lista.push({
        id: m.id,
        origem: 'manual',
        descricao: m.descricao,
        categoria: m.categoria,
        valor: m.valor,
        data: m.data,
        status: m.status ?? 'recebido',
        _raw: m,
      })
    }
    return lista.sort((a, b) => (a.data < b.data ? 1 : -1))
  }, [parcelas, movimentacoes, contratosById])

  // Busca + período
  const entradasFiltradas = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return entradasUnificadas.filter((e) => {
      if (!emPeriodo(e.data, start, end)) return false
      if (!q) return true
      return e.descricao?.toLowerCase().includes(q) || e.categoria?.toLowerCase().includes(q)
    })
  }, [entradasUnificadas, busca, start, end])

  const saidas = useMemo(() => movimentacoes.filter((m) => m.tipo === 'saida'), [movimentacoes])

  const saidasFiltradas = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return saidas.filter((s) => {
      if (!emPeriodo(s.data, start, end)) return false
      if (!q) return true
      return (
        s.descricao?.toLowerCase().includes(q) ||
        s.categoria?.toLowerCase().includes(q) ||
        sociosById[s.pago_por]?.nome?.toLowerCase().includes(q)
      )
    })
  }, [saidas, busca, sociosById, start, end])

  // Saídas pessoais (geram reembolso) — passivo atual, sem período
  const saidasPessoais = useMemo(
    () =>
      saidas.filter(
        (s) =>
          s.pago_por &&
          (s.forma_pagamento === 'dinheiro_proprio' || s.forma_pagamento === 'cartao_pessoal'),
      ),
    [saidas],
  )

  // Painel de reembolsos: só mostra quem realmente tem saída pessoal (sócio ou colaborador)
  const reembolsaveis = useMemo(() => {
    const ids = [...new Set(saidasPessoais.map((s) => s.pago_por).filter(Boolean))]
    return ids.map((id) => sociosById[id] || { id, nome: '—' })
  }, [saidasPessoais, sociosById])

  const contratosFiltrados = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return contratos.filter((c) => {
      if (!emPeriodo(c.data_inicio, start, end)) return false
      if (!q) return true
      return c.cliente?.toLowerCase().includes(q) || c.produto?.toLowerCase().includes(q)
    })
  }, [contratos, busca, start, end])

  // KPIs canônicos no período. Caixa é sempre acumulado (posição da empresa).
  const kpis = useMemo(() => {
    const receita = receitaRecebida(parcelas, movimentacoes, start, end)
    const saidasPer = saidasReais(movimentacoes, start, end)
    const caixa = caixaEmpresa(parcelas, movimentacoes)
    const pendentes = reembolsosPendentes(movimentacoes)
    // runway: média mensal de saídas dos últimos 90 dias
    const d90 = new Date()
    d90.setDate(d90.getDate() - 90)
    const mediaMensalSaidas = saidasReais(movimentacoes, d90.toISOString().slice(0, 10), null) / 3
    const runwayMeses = mediaMensalSaidas > 0 ? caixa / mediaMensalSaidas : null
    return { receita, saidasPer, saldo: receita - saidasPer, caixa, reembolsosPendentes: pendentes, runwayMeses }
  }, [parcelas, movimentacoes, start, end])

  // Bases do Simulador
  const burnMensal = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() - 90)
    return saidasReais(movimentacoes, d.toISOString().slice(0, 10), null) / 3
  }, [movimentacoes])
  const receitaMediaMensal = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() - 90)
    return receitaRecebida(parcelas, movimentacoes, d.toISOString().slice(0, 10), null) / 3
  }, [parcelas, movimentacoes])
  const reservasTotal = useMemo(() => reservas.reduce((s, r) => s + Number(r.valor || 0), 0), [reservas])
  const saidas30d = useMemo(() => {
    const hoje = hojeISO()
    const lim = new Date()
    lim.setDate(lim.getDate() + 30)
    const limI = lim.toISOString().slice(0, 10)
    return movimentacoes
      .filter((m) => m.tipo === 'saida' && !m.reembolsado && diaStr(m.data) >= hoje && diaStr(m.data) <= limI)
      .reduce((s, m) => s + Number(m.valor || 0), 0)
  }, [movimentacoes])
  const forecastTotal = useMemo(
    () => valorPipeline(deals, leadsPipeline),
    [deals, leadsPipeline],
  )
  const runwayMinimo = config?.runway_minimo_meses ?? 3

  const caixaCor =
    kpis.caixa < 0 ? '#FF4D6D' : kpis.runwayMeses != null && kpis.runwayMeses < runwayMinimo ? '#FDAB3D' : '#19C37D'

  // Próximos vencimentos (7 dias): a pagar (saídas futuras) e a receber (parcelas previstas)
  const proximos = useMemo(() => {
    const hoje = hojeISO()
    const lim = new Date()
    lim.setDate(lim.getDate() + 7)
    const limISO = lim.toISOString().slice(0, 10)
    const noPrazo = (d) => d && diaStr(d) >= hoje && diaStr(d) <= limISO
    const aPagar = movimentacoes.filter((m) => m.tipo === 'saida' && (m.status === 'pendente' || m.status === 'nao_pago') && noPrazo(m.data))
    const aReceber = parcelas.filter((p) => aindaAReceber(p) && noPrazo(p.data_vencimento))
    const soma = (arr) => arr.reduce((s, x) => s + Number(x.valor || 0), 0)
    return {
      pagarTotal: soma(aPagar),
      pagarN: aPagar.length,
      receberTotal: soma(aReceber),
      receberN: aReceber.length,
    }
  }, [movimentacoes, parcelas])

  const calotePerdido = useMemo(
    () => totalCalote(parcelas, movimentacoes),
    [parcelas, movimentacoes],
  )

  // Concentração de receita por cliente (Top 5) — via parcelas pagas no período
  const concentracao = useMemo(() => {
    const porCliente = {}
    for (const p of parcelas) {
      if (!(p.status === 'pago' || p.data_pagamento)) continue
      const dt = p.data_pagamento || p.data_vencimento
      if (!emPeriodo(dt, start, end)) continue
      const cli = contratosById[p.contrato_id]?.cliente ?? 'Outros'
      porCliente[cli] = (porCliente[cli] || 0) + Number(p.valor || 0)
    }
    const total = Object.values(porCliente).reduce((a, b) => a + b, 0)
    const top = Object.entries(porCliente)
      .map(([cliente, valor]) => ({ cliente, valor, pct: total ? (valor / total) * 100 : 0 }))
      .sort((a, b) => b.valor - a.valor)
      .slice(0, 5)
    return { total, top, maiorPct: top[0]?.pct ?? 0 }
  }, [parcelas, contratosById, start, end])

  // Impostos pagos no período (categoria "Impostos")
  const impostosPeriodo = useMemo(
    () =>
      movimentacoes
        .filter((m) => m.tipo === 'saida' && (m.categoria || '').toLowerCase().includes('imposto') && emPeriodo(m.data, start, end))
        .reduce((s, m) => s + Number(m.valor || 0), 0),
    [movimentacoes, start, end],
  )

  // Movimentações do período (para export respeitar o filtro)
  const movsPeriodo = useMemo(
    () => movimentacoes.filter((m) => emPeriodo(m.data, start, end)),
    [movimentacoes, start, end],
  )

  function abrirNovaSaida() {
    setModal({ open: true, mov: null, tipoInicial: 'saida' })
  }
  function abrirNovaEntrada() {
    setModal({ open: true, mov: null, tipoInicial: 'entrada' })
  }
  function abrirEdicao(mov) {
    setModal({ open: true, mov, tipoInicial: mov.tipo })
  }
  function fecharModal() {
    setModal({ open: false, mov: null, tipoInicial: 'saida' })
  }
  function handleSaved() {
    load()
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl">Financeiro</h2>
          <p className="text-sm text-gray">
            Entradas, saídas e reembolsos. Contratos do CRM aparecem em "Entradas" como origem
            "Contrato".
          </p>
          <div className="mt-2"><PageTour pageName="Financeiro" steps={FIN_TOUR} /></div>
        </div>
        <div className="flex gap-2">
          <button
            data-tour-el="fin-export"
            className="btn-secondary flex items-center gap-1.5"
            onClick={() => exportarMovimentacoes(movsPeriodo, sociosById)}
            title="Exportar movimentações do período para CSV/Excel"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
            Exportar
          </button>
          <button className="btn-secondary" onClick={abrirNovaEntrada}>
            <IconPlus width={14} height={14} /> Entrada
          </button>
          <button className="btn-primary" onClick={abrirNovaSaida}>
            <IconPlus width={14} height={14} /> Saída
          </button>
        </div>
      </div>

      {/* Filtro de período */}
      <div className="card p-3 flex flex-wrap items-center gap-2">
        <span className="label-uppercase mr-1">Período</span>
        {PERIODOS.map((p) => (
          <button
            key={p.v}
            onClick={() => setPeriodo(p.v)}
            className={[
              'badge transition-all',
              periodo === p.v
                ? 'bg-blue text-white'
                : 'glass-chip text-gray hover:text-white',
            ].join(' ')}
          >
            {p.l}
          </button>
        ))}
        {periodo === 'custom' && (
          <div className="flex items-center gap-2 ml-1">
            <input type="date" className="input py-1 text-[13px]" value={customIni} onChange={(e) => setCustomIni(e.target.value)} />
            <span className="text-gray text-xs">até</span>
            <input type="date" className="input py-1 text-[13px]" value={customFim} onChange={(e) => setCustomFim(e.target.value)} />
          </div>
        )}
      </div>

      {/* Caixa da empresa — saldo acumulado, cor por runway */}
      <div
        className="card p-5 flex flex-wrap items-center justify-between gap-4 fade-up"
        style={{ background: `linear-gradient(140deg, ${caixaCor}33, rgba(255,255,255,0.22) 62%)` }}
      >
        <div>
          <div className="label-uppercase flex items-center gap-1.5"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v0H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9" /><circle cx="17" cy="13" r="1.3" fill="currentColor" stroke="none" /></svg> Caixa da empresa</div>
          <div className="text-xs text-gray mt-1">
            Total de entradas recebidas − total de saídas (acumulado)
            {kpis.runwayMeses != null && kpis.caixa >= 0 && (
              <span className="ml-1" style={{ color: caixaCor }}>
                · ≈ {kpis.runwayMeses.toFixed(1)} {kpis.runwayMeses === 1 ? 'mês' : 'meses'} de operação
              </span>
            )}
          </div>
        </div>
        <div className="font-display font-extrabold text-[34px] leading-none break-words" style={{ color: caixaCor }}>
          {fmtBRL(kpis.caixa)}
        </div>
      </div>

      {/* KPIs */}
      <div data-tour-el="fin-kpis" className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard label={`Receita ${periodoLabel}`} value={fmtBRL(kpis.receita)} accent="green" hint="Parcelas pagas + entradas recebidas" />
        <MetricCard label={`Saídas ${periodoLabel}`} value={fmtBRL(kpis.saidasPer)} accent="red" hint="Despesas pagas (reembolso só após quitado)" />
        <MetricCard label={`Saldo ${periodoLabel}`} value={fmtBRL(kpis.saldo)} accent={kpis.saldo >= 0 ? 'green' : 'red'} hint="Receita − saídas" />
        <MetricCard label="Reembolsos pendentes" value={fmtBRL(kpis.reembolsosPendentes)} accent={kpis.reembolsosPendentes > 0 ? 'yellow' : 'green'} hint="Saídas pessoais não quitadas" />
      </div>

      {/* Insights: próximos vencimentos (7d) + concentração de receita */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card hover-lift p-4">
          <div className="label-uppercase mb-2">Próximos 7 dias</div>
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-xs text-gray">A pagar</div>
              <div className="font-display font-bold text-lg text-red">{fmtBRL(proximos.pagarTotal)}</div>
              <div className="text-[11px] text-gray">{proximos.pagarN} conta(s)</div>
            </div>
            <div className="w-px h-10 bg-border" />
            <div>
              <div className="text-xs text-gray">A receber</div>
              <div className="font-display font-bold text-lg text-green">{fmtBRL(proximos.receberTotal)}</div>
              <div className="text-[11px] text-gray">{proximos.receberN} parcela(s)</div>
            </div>
          </div>
          {/* O calote sai de "a receber", mas não pode sumir da tela: sem esta
              linha o rombo vira uma queda inexplicada na projeção. */}
          {calotePerdido > 0 && (
            <div className="mt-3 pt-3 border-t border-border flex items-center justify-between">
              <span className="text-[11px] text-gray">Dado como perdido (calote)</span>
              <span className="text-[13px] font-semibold text-red">{fmtBRL(calotePerdido)}</span>
            </div>
          )}
        </div>

        <div className="card hover-lift p-4">
          <div className="label-uppercase mb-2 flex items-center justify-between">
            <span>Concentração de receita {periodoLabel}</span>
            {concentracao.maiorPct >= 30 && (
              <span className="badge bg-yellow/15 text-yellow text-[10px]">⚠ risco: {concentracao.maiorPct.toFixed(0)}% num cliente</span>
            )}
          </div>
          {concentracao.top.length === 0 ? (
            <div className="text-[12px] text-gray">Sem receita de contratos no período.</div>
          ) : (
            <div className="space-y-1.5">
              {concentracao.top.map((c) => (
                <div key={c.cliente}>
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="text-white truncate mr-2">{c.cliente}</span>
                    <span className="text-gray shrink-0">{fmtBRL(c.valor)} · {c.pct.toFixed(0)}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-surface-2 overflow-hidden mt-0.5">
                    <div className="h-full rounded-full" style={{ width: `${Math.min(100, c.pct)}%`, background: c.pct >= 30 ? '#FDAB3D' : '#3B82F6' }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Destaque: impostos no período */}
      {impostosPeriodo > 0 && (
        <div className="card glass-ambar p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="label-uppercase flex items-center gap-1.5">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3h18M6 3v18M18 3v18M3 21h18M9 7h6M9 11h6M9 15h6" /></svg>
            Impostos {periodoLabel}
          </div>
          <div className="text-[15px] font-display font-bold" style={{ color: '#B45309' }}>
            {fmtBRL(impostosPeriodo)}
            {kpis.saidasPer > 0 && (
              <span className="text-[11px] text-gray font-normal ml-2">
                {Math.round((impostosPeriodo / kpis.saidasPer) * 100)}% das saídas
              </span>
            )}
          </div>
        </div>
      )}

      {/* Tabs + busca */}
      <div data-tour-el="fin-abas" className="card p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          <TabPill label="Entradas" active={tab === 'entradas'} onClick={() => setTab('entradas')} />
          <TabPill label="Saídas" active={tab === 'saidas'} onClick={() => setTab('saidas')} />
          <TabPill label="Reembolsos" active={tab === 'reembolsos'} onClick={() => setTab('reembolsos')} />
          <TabPill label="Contratos" active={tab === 'contratos'} onClick={() => setTab('contratos')} />
          <TabPill label="Orçamento" active={tab === 'orcamento'} onClick={() => setTab('orcamento')} />
          <TabPill label="Aging" active={tab === 'aging'} onClick={() => setTab('aging')} />
          <TabPill label="DRE" active={tab === 'dre'} onClick={() => setTab('dre')} />
          <TabPill label="Stripe" active={tab === 'stripe'} onClick={() => setTab('stripe')} />
          <TabPill label="Cakto" active={tab === 'cakto'} onClick={() => setTab('cakto')} />
          <TabPill label="Simulador" active={tab === 'simulador'} onClick={() => setTab('simulador')} />
        </div>

        {tab !== 'reembolsos' && tab !== 'dre' && tab !== 'stripe' && tab !== 'cakto' && tab !== 'simulador' && tab !== 'orcamento' && tab !== 'aging' && (
          <div className="glass-chip flex items-center gap-2 rounded-pill px-3.5 py-1.5 flex-1 min-w-[220px]">
            <IconSearch width={14} height={14} />
            <input
              placeholder="Buscar…"
              className="bg-transparent outline-none text-[13px] placeholder:text-gray w-full"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </div>
        )}
      </div>

      {error && (
        <div className="card glass-vermelho text-sm text-red px-3 py-2">{error}</div>
      )}

      {loading ? (
        <div className="card h-[300px] animate-pulse" />
      ) : tab === 'entradas' ? (
        <EntradasTabela entradas={entradasFiltradas} onEdit={abrirEdicao} onChange={load} />
      ) : tab === 'saidas' ? (
        <MovimentacoesTabela saidas={saidasFiltradas} sociosById={sociosById} onEdit={abrirEdicao} />
      ) : tab === 'reembolsos' ? (
        <ReembolsosPainel socios={reembolsaveis} saidasPessoais={saidasPessoais} onChange={load} />
      ) : tab === 'orcamento' ? (
        <OrcamentoView
          orcamento={orcamento}
          movimentacoes={movimentacoes}
          receitaPeriodo={kpis.receita}
          start={start}
          end={end}
          periodoLabel={periodoLabel}
          onReload={load}
        />
      ) : tab === 'aging' ? (
        <AgingView parcelas={parcelas} movimentacoes={movimentacoes} />
      ) : tab === 'dre' ? (
        <DREView parcelas={parcelas} movimentacoes={movimentacoes} contratos={contratos} ini={start} fim={end} />
      ) : tab === 'stripe' ? (
        <StripePanel />
      ) : tab === 'cakto' ? (
        <CaktoPanel />
      ) : tab === 'simulador' ? (
        <SimuladorInvestimento
          caixa={kpis.caixa}
          reservas={reservas}
          reservasTotal={reservasTotal}
          reembolsosPendentes={kpis.reembolsosPendentes}
          saidas30d={saidas30d}
          burnMensal={burnMensal}
          receitaMediaMensal={receitaMediaMensal}
          forecastTotal={forecastTotal}
          runwayMinimo={runwayMinimo}
          onReload={load}
        />
      ) : (
        <ContratosTabela contratos={contratosFiltrados} parcelasByContrato={parcelasByContrato} />
      )}

      {/* Modal */}
      <MovimentacaoModal
        open={modal.open}
        movimentacao={modal.mov}
        tipoInicial={modal.tipoInicial}
        socios={pessoas}
        categoriasSaida={orcamento.map((o) => o.categoria)}
        onClose={fecharModal}
        onSaved={handleSaved}
      />
    </div>
  )
}

function TabPill({ label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={[
        'badge capitalize transition-all',
        active ? 'bg-blue text-white' : 'glass-chip text-gray hover:text-white',
      ].join(' ')}
    >
      {label}
    </button>
  )
}
