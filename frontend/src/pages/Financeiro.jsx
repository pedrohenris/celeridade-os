import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { fmtBRL, monthRange } from '../lib/formatters'
import MetricCard from '../components/MetricCard.jsx'
import EntradasTabela from '../components/EntradasTabela.jsx'
import MovimentacoesTabela from '../components/MovimentacoesTabela.jsx'
import ReembolsosPainel from '../components/ReembolsosPainel.jsx'
import ContratosTabela from '../components/ContratosTabela.jsx'
import MovimentacaoModal from '../components/MovimentacaoModal.jsx'
import DREView from '../components/DREView.jsx'
import CaktoPanel from '../components/CaktoPanel.jsx'
import { exportarMovimentacoes } from '../lib/exportar.js'
import { IconPlus, IconSearch } from '../components/Icons.jsx'

export default function Financeiro() {
  const [contratos, setContratos] = useState([])
  const [parcelas, setParcelas] = useState([])
  const [movimentacoes, setMovimentacoes] = useState([])
  const [socios, setSocios] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [tab, setTab] = useState('entradas') // 'entradas' | 'saidas' | 'reembolsos' | 'contratos' | 'dre'
  const [busca, setBusca] = useState('')

  // Modal
  const [modal, setModal] = useState({ open: false, mov: null, tipoInicial: 'saida' })

  useEffect(() => {
    load()
  }, [])

  async function load() {
    setLoading(true)
    setError('')
    try {
      const [cQ, pQ, mQ, sQ] = await Promise.all([
        supabase.from('contratos').select('*').order('data_inicio', { ascending: false }),
        supabase.from('parcelas').select('*').order('data_vencimento', { ascending: true }),
        supabase.from('movimentacoes').select('*').order('data', { ascending: false }),
        supabase.from('socios').select('*').eq('ativo', true).order('nome'),
      ])
      if (cQ.error) throw cQ.error
      if (pQ.error) throw pQ.error
      if (mQ.error) throw mQ.error
      if (sQ.error) throw sQ.error
      setContratos(cQ.data ?? [])
      setParcelas(pQ.data ?? [])
      setMovimentacoes(mQ.data ?? [])
      setSocios(sQ.data ?? [])
    } catch (e) {
      console.error(e)
      setError(e.message || 'Falha ao carregar dados financeiros.')
    } finally {
      setLoading(false)
    }
  }

  const contratosById = useMemo(() => {
    const m = {}
    for (const c of contratos) m[c.id] = c
    return m
  }, [contratos])

  const sociosById = useMemo(() => {
    const m = {}
    for (const s of socios) m[s.id] = s
    return m
  }, [socios])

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

    // Parcelas → mapped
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

    // Movimentações tipo=entrada → mapped
    for (const m of movimentacoes) {
      if (m.tipo !== 'entrada') continue
      lista.push({
        id: m.id,
        origem: 'manual',
        descricao: m.descricao,
        categoria: m.categoria,
        valor: m.valor,
        data: m.data,
        status: 'pago', // entradas manuais já estão recebidas
        _raw: m,
      })
    }

    // Ordenar por data desc
    return lista.sort((a, b) => (a.data < b.data ? 1 : -1))
  }, [parcelas, movimentacoes, contratosById])

  // Filtro de busca
  const entradasFiltradas = useMemo(() => {
    const q = busca.trim().toLowerCase()
    if (!q) return entradasUnificadas
    return entradasUnificadas.filter(
      (e) =>
        e.descricao?.toLowerCase().includes(q) || e.categoria?.toLowerCase().includes(q),
    )
  }, [entradasUnificadas, busca])

  const saidas = useMemo(
    () => movimentacoes.filter((m) => m.tipo === 'saida'),
    [movimentacoes],
  )

  const saidasFiltradas = useMemo(() => {
    const q = busca.trim().toLowerCase()
    if (!q) return saidas
    return saidas.filter(
      (s) =>
        s.descricao?.toLowerCase().includes(q) ||
        s.categoria?.toLowerCase().includes(q) ||
        sociosById[s.pago_por]?.nome?.toLowerCase().includes(q),
    )
  }, [saidas, busca, sociosById])

  // Saídas pessoais (geram reembolso)
  const saidasPessoais = useMemo(
    () =>
      saidas.filter(
        (s) =>
          s.pago_por &&
          (s.forma_pagamento === 'dinheiro_proprio' || s.forma_pagamento === 'cartao_pessoal'),
      ),
    [saidas],
  )

  const contratosFiltrados = useMemo(() => {
    const q = busca.trim().toLowerCase()
    if (!q) return contratos
    return contratos.filter(
      (c) => c.cliente?.toLowerCase().includes(q) || c.produto?.toLowerCase().includes(q),
    )
  }, [contratos, busca])

  // KPIs
  const kpis = useMemo(() => {
    const { start, end } = monthRange()

    // Receita do mês: parcelas pagas + entradas manuais no mês
    const receitaParcelas = parcelas
      .filter(
        (p) =>
          (p.status === 'pago' || p.data_pagamento) &&
          p.data_pagamento >= start &&
          p.data_pagamento < end,
      )
      .reduce((s, p) => s + Number(p.valor || 0), 0)
    const receitaManuais = movimentacoes
      .filter((m) => m.tipo === 'entrada' && m.data >= start && m.data < end)
      .reduce((s, m) => s + Number(m.valor || 0), 0)
    const receitaMes = receitaParcelas + receitaManuais

    // Saídas do mês
    const saidasMes = movimentacoes
      .filter((m) => m.tipo === 'saida' && m.data >= start && m.data < end)
      .reduce((s, m) => s + Number(m.valor || 0), 0)

    // Saldo
    const saldo = receitaMes - saidasMes

    // Reembolsos pendentes (todas, não só do mês)
    const reembolsosPendentes = saidasPessoais
      .filter((s) => !s.reembolsado)
      .reduce((sum, s) => sum + Number(s.valor || 0), 0)

    return { receitaMes, saidasMes, saldo, reembolsosPendentes }
  }, [parcelas, movimentacoes, saidasPessoais])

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
        </div>
        <div className="flex gap-2">
          <button
            className="btn-secondary"
            onClick={() => exportarMovimentacoes(movimentacoes, sociosById)}
            title="Exportar movimentações para CSV/Excel"
          >
            ⬇ Exportar
          </button>
          <button className="btn-secondary" onClick={abrirNovaEntrada}>
            <IconPlus width={14} height={14} /> Entrada
          </button>
          <button className="btn-primary" onClick={abrirNovaSaida}>
            <IconPlus width={14} height={14} /> Saída
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard
          label="Receita no mês"
          value={fmtBRL(kpis.receitaMes)}
          accent="green"
          hint="Parcelas pagas + entradas manuais"
        />
        <MetricCard
          label="Saídas no mês"
          value={fmtBRL(kpis.saidasMes)}
          accent="red"
          hint="Todas as despesas"
        />
        <MetricCard
          label="Saldo do mês"
          value={fmtBRL(kpis.saldo)}
          accent={kpis.saldo >= 0 ? 'green' : 'red'}
          hint="Receita − saídas"
        />
        <MetricCard
          label="Reembolsos pendentes"
          value={fmtBRL(kpis.reembolsosPendentes)}
          accent={kpis.reembolsosPendentes > 0 ? 'yellow' : 'green'}
          hint="Saídas pessoais não quitadas"
        />
      </div>

      {/* Tabs + busca */}
      <div className="card p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          <TabPill
            label="Entradas"
            active={tab === 'entradas'}
            onClick={() => setTab('entradas')}
          />
          <TabPill label="Saídas" active={tab === 'saidas'} onClick={() => setTab('saidas')} />
          <TabPill
            label="Reembolsos"
            active={tab === 'reembolsos'}
            onClick={() => setTab('reembolsos')}
          />
          <TabPill
            label="Contratos"
            active={tab === 'contratos'}
            onClick={() => setTab('contratos')}
          />
          <TabPill
            label="📊 DRE"
            active={tab === 'dre'}
            onClick={() => setTab('dre')}
          />
          <TabPill
            label="💳 Cakto"
            active={tab === 'cakto'}
            onClick={() => setTab('cakto')}
          />
        </div>

        {tab !== 'reembolsos' && tab !== 'dre' && tab !== 'cakto' && (
          <div className="flex items-center gap-2 bg-surface-2 rounded-pill px-3.5 py-1.5 border border-border flex-1 min-w-[220px]">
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
        <div className="text-sm text-red border border-red/40 bg-red/10 rounded-input px-3 py-2">
          {error}
        </div>
      )}

      {loading ? (
        <div className="card h-[300px] animate-pulse" />
      ) : tab === 'entradas' ? (
        <EntradasTabela entradas={entradasFiltradas} onEdit={abrirEdicao} onChange={load} />
      ) : tab === 'saidas' ? (
        <MovimentacoesTabela
          saidas={saidasFiltradas}
          sociosById={sociosById}
          onEdit={abrirEdicao}
        />
      ) : tab === 'reembolsos' ? (
        <ReembolsosPainel
          socios={socios}
          saidasPessoais={saidasPessoais}
          onChange={load}
        />
      ) : tab === 'dre' ? (
        <DREView
          parcelas={parcelas}
          movimentacoes={movimentacoes}
          contratos={contratos}
        />
      ) : tab === 'cakto' ? (
        <CaktoPanel />
      ) : (
        <ContratosTabela
          contratos={contratosFiltrados}
          parcelasByContrato={parcelasByContrato}
        />
      )}

      {/* Modal */}
      <MovimentacaoModal
        open={modal.open}
        movimentacao={modal.mov}
        tipoInicial={modal.tipoInicial}
        socios={socios}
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
        'badge capitalize transition-colors border',
        active
          ? 'bg-blue text-white border-blue'
          : 'bg-surface-2 text-gray border-border hover:text-white',
      ].join(' ')}
    >
      {label}
    </button>
  )
}
