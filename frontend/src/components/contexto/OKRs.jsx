/**
 * OKRs.jsx — Gerenciamento de OKRs com versionamento
 */
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import OKRCard from './OKRCard.jsx'

export default function OKRs() {
  const [okrs, setOkrs]               = useState([])
  const [krs, setKrs]                 = useState([])
  const [loading, setLoading]         = useState(true)
  const [showInativos, setShowInativos] = useState(false)
  const [addingOKR, setAddingOKR]     = useState(false)
  const [novoOKR, setNovoOKR]         = useState({ periodo: '', objetivo: '' })

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    const [{ data: okrsData }, { data: krsData }] = await Promise.all([
      supabase.from('okrs').select('*').order('created_at', { ascending: false }),
      supabase.from('okr_key_results').select('*').order('ordem'),
    ])
    setOkrs(okrsData ?? [])
    setKrs(krsData ?? [])
    setLoading(false)
  }

  const okrsFiltrados = okrs.filter((o) => showInativos ? true : o.ativo)
  const krsForOkr = (okrId) => krs.filter((k) => k.okr_id === okrId)

  async function handleAddOKR() {
    if (!novoOKR.periodo.trim() || !novoOKR.objetivo.trim()) return
    const { data } = await supabase
      .from('okrs')
      .insert({ periodo: novoOKR.periodo.trim(), objetivo: novoOKR.objetivo.trim(), versao: 1, ativo: true })
      .select()
      .single()
    if (data) {
      setOkrs((prev) => [data, ...prev])
      setNovoOKR({ periodo: '', objetivo: '' })
      setAddingOKR(false)
    }
  }

  async function handleUpdateOKR(okr) {
    // Versionar: marcar anterior como inativo e criar novo com versao+1
    await supabase.from('okrs').update({ ativo: false }).eq('id', okr.id)
    const { data: novo } = await supabase
      .from('okrs')
      .insert({ periodo: okr.periodo, objetivo: okr.objetivo, versao: okr.versao + 1, ativo: true })
      .select()
      .single()
    if (novo) {
      // Copiar KRs para o novo OKR
      const krsAntigos = krs.filter((k) => k.okr_id === okr.id)
      if (krsAntigos.length > 0) {
        const novosKRs = krsAntigos.map(({ id: _id, okr_id: _okrId, ...kr }) => ({
          ...kr, okr_id: novo.id
        }))
        const { data: krsNovos } = await supabase.from('okr_key_results').insert(novosKRs).select()
        if (krsNovos) setKrs((prev) => [...prev, ...krsNovos])
      }
      setOkrs((prev) => prev.map((o) => o.id === okr.id ? { ...o, ativo: false } : o).concat([novo]))
    }
  }

  async function handleAddKR(okrId, dados) {
    const { data } = await supabase
      .from('okr_key_results')
      .insert({ ...dados, okr_id: okrId })
      .select()
      .single()
    if (data) setKrs((prev) => [...prev, data])
  }

  async function handleUpdateKR(kr) {
    await supabase
      .from('okr_key_results')
      .update({
        descricao: kr.descricao,
        meta: kr.meta !== '' ? Number(kr.meta) : null,
        valor_atual: kr.valor_atual !== '' ? Number(kr.valor_atual) : 0,
        unidade: kr.unidade || null,
      })
      .eq('id', kr.id)
    setKrs((prev) => prev.map((k) => k.id === kr.id ? { ...k, ...kr } : k))
  }

  async function handleDeleteKR(id) {
    if (!confirm('Remover este Key Result?')) return
    await supabase.from('okr_key_results').delete().eq('id', id)
    setKrs((prev) => prev.filter((k) => k.id !== id))
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header de ações */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, color: '#72758A', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={showInativos}
            onChange={(e) => setShowInativos(e.target.checked)}
            style={{ accentColor: '#2222FF' }}
          />
          Ver versões anteriores
        </label>
        <button
          onClick={() => setAddingOKR(true)}
          style={{
            background: '#2222FF', color: '#fff', border: 'none', borderRadius: 8,
            padding: '7px 16px', fontSize: 12, fontWeight: 600, cursor: 'pointer',
          }}
        >
          + Novo OKR
        </button>
      </div>

      {/* Form novo OKR */}
      {addingOKR && (
        <div style={{ background: '#EFF6FF', border: '2px dashed #2222FF', borderRadius: 12, padding: '16px 18px' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#2222FF', letterSpacing: '0.07em', textTransform: 'uppercase', marginBottom: 10 }}>
            Novo Período OKR
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <input
              autoFocus
              placeholder="Período (ex: Q2 2026)"
              value={novoOKR.periodo}
              onChange={(e) => setNovoOKR((v) => ({ ...v, periodo: e.target.value }))}
              style={{ fontSize: 13, padding: '8px 12px', border: '1.5px solid #2222FF', borderRadius: 8, color: '#11121A', outline: 'none', fontFamily: 'Inter, sans-serif' }}
            />
            <textarea
              placeholder="Qual é o objetivo principal deste período?"
              value={novoOKR.objetivo}
              onChange={(e) => setNovoOKR((v) => ({ ...v, objetivo: e.target.value }))}
              rows={2}
              style={{ fontSize: 13, padding: '8px 12px', border: '1.5px solid #E8E9F2', borderRadius: 8, color: '#11121A', outline: 'none', resize: 'vertical', fontFamily: 'Inter, sans-serif' }}
            />
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button onClick={() => setAddingOKR(false)} style={{ background: '#F1F5F9', color: '#72758A', border: 'none', borderRadius: 8, padding: '7px 16px', fontSize: 12, cursor: 'pointer', fontWeight: 600 }}>
                Cancelar
              </button>
              <button onClick={handleAddOKR} style={{ background: '#2222FF', color: '#fff', border: 'none', borderRadius: 8, padding: '7px 16px', fontSize: 12, cursor: 'pointer', fontWeight: 600 }}>
                Criar OKR
              </button>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', color: '#94A3B8', padding: '40px 0', fontSize: 13 }}>Carregando OKRs…</div>
      ) : okrsFiltrados.length === 0 ? (
        <div style={{ textAlign: 'center', color: '#94A3B8', padding: '40px 0', fontSize: 13 }}>
          Nenhum OKR encontrado. Crie o primeiro!
        </div>
      ) : (
        okrsFiltrados.map((okr) => (
          <div key={okr.id}>
            {!okr.ativo && (
              <div style={{ fontSize: 10, color: '#94A3B8', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 4, paddingLeft: 4 }}>
                Versão anterior · inativa
              </div>
            )}
            <div style={{ opacity: okr.ativo ? 1 : 0.6 }}>
              <OKRCard
                okr={okr}
                keyResults={krsForOkr(okr.id)}
                onUpdateOKR={handleUpdateOKR}
                onAddKR={handleAddKR}
                onUpdateKR={handleUpdateKR}
                onDeleteKR={handleDeleteKR}
              />
            </div>
          </div>
        ))
      )}
    </div>
  )
}
