/**
 * KPIsDashboard.jsx — KPIs organizados por área, com gráfico de histórico
 */
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import KPICard from './KPICard.jsx'

const AREAS = [
  { key: 'comercial',  label: 'Comercial',   cor: '#2222FF' },
  { key: 'financeiro', label: 'Financeiro',  cor: '#19C37D' },
  { key: 'marketing',  label: 'Marketing',   cor: '#7C3CFF' },
  { key: 'operacoes',  label: 'Operações',   cor: '#FFD000' },
  { key: 'produto',    label: 'Produto',     cor: '#14B8A6' },
]

export default function KPIsDashboard() {
  const [area, setArea]           = useState('comercial')
  const [kpis, setKpis]           = useState([])
  const [historico, setHistorico] = useState([])
  const [loading, setLoading]     = useState(true)
  const [adding, setAdding]       = useState(false)
  const [novoKPI, setNovoKPI]     = useState({ nome: '', descricao: '', meta: '', valor_atual: '', unidade: '', tendencia: 'estavel', frequencia: '' })

  useEffect(() => { load() }, [area])

  async function load() {
    setLoading(true)
    const [{ data: kpisData }, { data: histData }] = await Promise.all([
      supabase.from('kpis').select('*').eq('area', area).order('created_at'),
      supabase.from('kpi_historico').select('*').order('data_registro'),
    ])
    setKpis(kpisData ?? [])
    setHistorico(histData ?? [])
    setLoading(false)
  }

  const historicoForKPI = (kpiId) => historico.filter((h) => h.kpi_id === kpiId)

  async function handleAddKPI() {
    if (!novoKPI.nome.trim()) return
    const { data } = await supabase
      .from('kpis')
      .insert({
        area,
        nome: novoKPI.nome.trim(),
        descricao: novoKPI.descricao.trim() || null,
        meta: novoKPI.meta !== '' ? Number(novoKPI.meta) : null,
        valor_atual: novoKPI.valor_atual !== '' ? Number(novoKPI.valor_atual) : null,
        unidade: novoKPI.unidade.trim() || null,
        tendencia: novoKPI.tendencia,
        frequencia: novoKPI.frequencia.trim() || null,
      })
      .select()
      .single()
    if (data) {
      setKpis((prev) => [...prev, data])
      setNovoKPI({ nome: '', descricao: '', meta: '', valor_atual: '', unidade: '', tendencia: 'estavel', frequencia: '' })
      setAdding(false)
    }
  }

  async function handleUpdateKPI(kpiAtualizado) {
    // Registrar snapshot do valor anterior no histórico
    const kpiAnterior = kpis.find((k) => k.id === kpiAtualizado.id)
    if (kpiAnterior?.valor_atual != null && kpiAnterior.valor_atual !== kpiAtualizado.valor_atual) {
      await supabase.from('kpi_historico').insert({
        kpi_id: kpiAtualizado.id,
        valor: kpiAnterior.valor_atual,
        data_registro: new Date().toISOString().slice(0, 10),
      })
      // Atualizar histórico local
      setHistorico((prev) => [...prev, {
        kpi_id: kpiAtualizado.id,
        valor: kpiAnterior.valor_atual,
        data_registro: new Date().toISOString().slice(0, 10),
      }])
    }

    await supabase
      .from('kpis')
      .update({
        nome: kpiAtualizado.nome,
        descricao: kpiAtualizado.descricao || null,
        meta: kpiAtualizado.meta,
        valor_atual: kpiAtualizado.valor_atual,
        unidade: kpiAtualizado.unidade || null,
        tendencia: kpiAtualizado.tendencia,
      })
      .eq('id', kpiAtualizado.id)

    setKpis((prev) => prev.map((k) => k.id === kpiAtualizado.id ? { ...k, ...kpiAtualizado } : k))
  }

  async function handleDeleteKPI(id) {
    await supabase.from('kpis').delete().eq('id', id)
    setKpis((prev) => prev.filter((k) => k.id !== id))
  }

  const areaAtual = AREAS.find((a) => a.key === area)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Tabs de área */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {AREAS.map((a) => (
          <button
            key={a.key}
            onClick={() => setArea(a.key)}
            style={{
              padding: '6px 16px', borderRadius: 100, fontSize: 12, fontWeight: 600,
              border: area === a.key ? `2px solid ${a.cor}` : '2px solid #E8E9F2',
              background: area === a.key ? `${a.cor}15` : '#FFFFFF',
              color: area === a.key ? a.cor : '#72758A',
              cursor: 'pointer', transition: 'all 0.15s',
            }}
          >
            {a.label}
          </button>
        ))}
      </div>

      {/* Header da área */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: '#11121A' }}>
          KPIs de {areaAtual?.label}
          <span style={{ fontSize: 12, fontWeight: 400, color: '#72758A', marginLeft: 8 }}>
            {kpis.length} indicador{kpis.length !== 1 ? 'es' : ''}
          </span>
        </div>
        <button
          onClick={() => setAdding(true)}
          style={{ background: areaAtual?.cor ?? '#2222FF', color: '#fff', border: 'none', borderRadius: 8, padding: '7px 16px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
        >
          + Novo KPI
        </button>
      </div>

      {/* Form novo KPI */}
      {adding && (
        <div style={{ background: '#F6F7FB', border: `2px dashed ${areaAtual?.cor ?? '#2222FF'}`, borderRadius: 12, padding: '16px 18px' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: areaAtual?.cor, letterSpacing: '0.07em', textTransform: 'uppercase', marginBottom: 10 }}>
            Novo KPI — {areaAtual?.label}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <input placeholder="Nome do KPI*" value={novoKPI.nome} onChange={(e) => setNovoKPI((v) => ({ ...v, nome: e.target.value }))} autoFocus
              style={{ gridColumn: '1/-1', fontSize: 13, padding: '7px 10px', border: `1.5px solid ${areaAtual?.cor}`, borderRadius: 7, color: '#11121A', outline: 'none', fontFamily: 'Inter, sans-serif' }} />
            <input placeholder="Descrição" value={novoKPI.descricao} onChange={(e) => setNovoKPI((v) => ({ ...v, descricao: e.target.value }))}
              style={{ gridColumn: '1/-1', fontSize: 12, padding: '6px 10px', border: '1.5px solid #E8E9F2', borderRadius: 7, color: '#11121A', outline: 'none', fontFamily: 'Inter, sans-serif' }} />
            <input placeholder="Valor atual" type="number" value={novoKPI.valor_atual} onChange={(e) => setNovoKPI((v) => ({ ...v, valor_atual: e.target.value }))}
              style={{ fontSize: 12, padding: '6px 10px', border: '1.5px solid #E8E9F2', borderRadius: 7, color: '#11121A', outline: 'none' }} />
            <input placeholder="Meta" type="number" value={novoKPI.meta} onChange={(e) => setNovoKPI((v) => ({ ...v, meta: e.target.value }))}
              style={{ fontSize: 12, padding: '6px 10px', border: '1.5px solid #E8E9F2', borderRadius: 7, color: '#11121A', outline: 'none' }} />
            <input placeholder="Unidade (ex: R$, leads, %)" value={novoKPI.unidade} onChange={(e) => setNovoKPI((v) => ({ ...v, unidade: e.target.value }))}
              style={{ fontSize: 12, padding: '6px 10px', border: '1.5px solid #E8E9F2', borderRadius: 7, color: '#11121A', outline: 'none' }} />
            <input placeholder="Frequência (ex: mensal)" value={novoKPI.frequencia} onChange={(e) => setNovoKPI((v) => ({ ...v, frequencia: e.target.value }))}
              style={{ fontSize: 12, padding: '6px 10px', border: '1.5px solid #E8E9F2', borderRadius: 7, color: '#11121A', outline: 'none' }} />
          </div>
          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', marginTop: 10 }}>
            <button onClick={() => setAdding(false)} style={{ background: '#F1F5F9', color: '#72758A', border: 'none', borderRadius: 7, padding: '6px 14px', fontSize: 12, cursor: 'pointer', fontWeight: 600 }}>Cancelar</button>
            <button onClick={handleAddKPI} style={{ background: areaAtual?.cor, color: '#fff', border: 'none', borderRadius: 7, padding: '6px 16px', fontSize: 12, cursor: 'pointer', fontWeight: 600 }}>Criar KPI</button>
          </div>
        </div>
      )}

      {/* Grid de KPIs */}
      {loading ? (
        <div style={{ textAlign: 'center', color: '#94A3B8', padding: '40px 0', fontSize: 13 }}>Carregando…</div>
      ) : kpis.length === 0 ? (
        <div style={{ textAlign: 'center', color: '#94A3B8', padding: '40px 0', fontSize: 13 }}>
          Nenhum KPI em {areaAtual?.label} ainda. Crie o primeiro!
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
          {kpis.map((kpi) => (
            <KPICard
              key={kpi.id}
              kpi={kpi}
              historico={historicoForKPI(kpi.id)}
              onUpdate={handleUpdateKPI}
              onDelete={handleDeleteKPI}
            />
          ))}
        </div>
      )}
    </div>
  )
}
