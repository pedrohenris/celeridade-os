/**
 * GerenciarFunisModal.jsx
 * CRUD de funis com suporte a múltiplos pipelines.
 * Permite criar, editar, reordenar e excluir etapas por pipeline,
 * e também criar/renomear/excluir pipelines inteiros.
 */

import { useEffect, useState } from 'react'
import Modal from './Modal.jsx'
import { supabase } from '../lib/supabase'

const CORES_PADRAO = [
  '#94A3B8', '#2222FF', '#8B5CF6', '#E6B800',
  '#10B981', '#EF4444', '#EC4899', '#06B6D4',
  '#FFD000', '#19C37D', '#14B8A6', '#7C3CFF',
]

export default function GerenciarFunisModal({ open, onClose, onSaved }) {
  const [funis, setFunis]             = useState([])
  const [loading, setLoading]         = useState(true)
  const [pipelineAtivo, setPipelineAtivo] = useState('Principal')
  const [editando, setEditando]       = useState(null)  // { id?, nome, cor, ordem, pipeline }
  const [saving, setSaving]           = useState(false)
  const [error, setError]             = useState('')
  const [novoPipelineMode, setNovoPipelineMode] = useState(false)
  const [novoPipelineNome, setNovoPipelineNome] = useState('')
  const [renamingPipeline, setRenamingPipeline] = useState(false)
  const [renomeNome, setRenomeNome]   = useState('')

  async function carregar() {
    setLoading(true)
    const { data } = await supabase.from('funis').select('*').eq('tipo', 'crm').order('pipeline').order('ordem')
    setFunis(data ?? [])
    setLoading(false)
  }

  useEffect(() => {
    if (open) {
      carregar()
      setEditando(null)
      setNovoPipelineMode(false)
      setRenamingPipeline(false)
      setError('')
    }
  }, [open])

  // Pipelines únicos (ordenados)
  const pipelines = [...new Set(funis.map(f => f.pipeline).filter(Boolean))].sort()
  // Garante que "Principal" existe mesmo que vazio
  const allPipelines = pipelines.includes('Principal') ? pipelines : ['Principal', ...pipelines]

  // Etapas do pipeline ativo
  const etapasAtivas = funis.filter(f => f.pipeline === pipelineAtivo).sort((a, b) => a.ordem - b.ordem)

  function iniciarNovo() {
    setEditando({ nome: '', cor: '#2222FF', ordem: etapasAtivas.length, pipeline: pipelineAtivo })
  }

  function iniciarEditar(f) {
    setEditando({ ...f })
    setError('')
  }

  async function salvar() {
    if (!editando?.nome?.trim()) return
    setSaving(true)
    setError('')
    try {
      if (editando.id) {
        const { error: e } = await supabase.from('funis')
          .update({ nome: editando.nome.trim(), cor: editando.cor })
          .eq('id', editando.id)
        if (e) throw e
      } else {
        const { error: e } = await supabase.from('funis').insert({
          nome: editando.nome.trim(),
          cor: editando.cor,
          ordem: editando.ordem,
          tipo: 'crm',
          pipeline: pipelineAtivo,
        })
        if (e) throw e
      }
      setEditando(null)
      await carregar()
      onSaved?.()
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  async function excluir(id) {
    if (!confirm('Excluir esta etapa? Leads nela podem ficar sem status.')) return
    await supabase.from('funis').delete().eq('id', id)
    await carregar()
    onSaved?.()
  }

  async function moverOrdem(id, direcao) {
    const idx = etapasAtivas.findIndex(f => f.id === id)
    if (idx === -1) return
    const novoIdx = idx + direcao
    if (novoIdx < 0 || novoIdx >= etapasAtivas.length) return
    const lista = [...etapasAtivas]
    ;[lista[idx], lista[novoIdx]] = [lista[novoIdx], lista[idx]]
    await Promise.all(lista.map((f, i) => supabase.from('funis').update({ ordem: i }).eq('id', f.id)))
    await carregar()
    onSaved?.()
  }

  // Criar novo pipeline vazio
  async function criarPipeline() {
    const nome = novoPipelineNome.trim()
    if (!nome) return
    // Verifica se já existe
    if (allPipelines.map(p => p.toLowerCase()).includes(nome.toLowerCase())) {
      setError('Já existe um pipeline com esse nome.')
      return
    }
    setSaving(true)
    // Cria a primeira etapa padrão para o pipeline existir
    const { error: e } = await supabase.from('funis').insert({
      nome: 'Novo',
      cor: '#94A3B8',
      ordem: 0,
      tipo: 'crm',
      pipeline: nome,
    })
    setSaving(false)
    if (e) { setError(e.message); return }
    setNovoPipelineMode(false)
    setNovoPipelineNome('')
    setError('')
    await carregar()
    setPipelineAtivo(nome)
    onSaved?.()
  }

  // Renomear pipeline (atualiza todos os funis do pipeline)
  async function renomearPipeline() {
    const novoNome = renomeNome.trim()
    if (!novoNome || novoNome === pipelineAtivo) { setRenamingPipeline(false); return }
    if (allPipelines.map(p => p.toLowerCase()).includes(novoNome.toLowerCase())) {
      setError('Já existe um pipeline com esse nome.')
      return
    }
    setSaving(true)
    const ids = etapasAtivas.map(f => f.id)
    if (ids.length > 0) {
      const { error: e } = await supabase.from('funis').update({ pipeline: novoNome }).in('id', ids)
      if (e) { setError(e.message); setSaving(false); return }
    }
    // Atualizar leads vinculados a esse pipeline
    await supabase.from('leads').update({ pipeline: novoNome }).eq('pipeline', pipelineAtivo)
    setSaving(false)
    setRenamingPipeline(false)
    setPipelineAtivo(novoNome)
    setError('')
    await carregar()
    onSaved?.()
  }

  // Excluir pipeline inteiro
  async function excluirPipeline() {
    if (pipelineAtivo === 'Principal') {
      setError('O pipeline Principal não pode ser excluído.')
      return
    }
    if (!confirm(`Excluir o pipeline "${pipelineAtivo}" e todas as suas ${etapasAtivas.length} etapas? Leads neste pipeline ficarão sem pipeline.`)) return
    const ids = etapasAtivas.map(f => f.id)
    if (ids.length > 0) await supabase.from('funis').delete().in('id', ids)
    setPipelineAtivo('Principal')
    await carregar()
    onSaved?.()
  }

  return (
    <Modal open={open} onClose={onClose} title="⚙️ Gerenciar Pipelines" size="lg">
      <div className="space-y-4">

        {/* ── Seletor de pipeline ── */}
        <div>
          <div className="label-uppercase mb-2">Pipelines</div>
          <div className="flex gap-1.5 flex-wrap">
            {allPipelines.map(p => (
              <button
                key={p}
                onClick={() => { setPipelineAtivo(p); setEditando(null); setError('') }}
                className={[
                  'px-3 py-1.5 rounded-pill text-[12px] font-semibold border transition-all',
                  pipelineAtivo === p
                    ? 'bg-blue text-white border-blue'
                    : 'bg-surface-2 text-gray border-border hover:border-blue/40 hover:text-white',
                ].join(' ')}
              >
                {p}
                <span className={`ml-1.5 text-[10px] ${pipelineAtivo === p ? 'text-white/70' : 'text-gray'}`}>
                  {funis.filter(f => f.pipeline === p).length}
                </span>
              </button>
            ))}

            {/* Criar novo pipeline */}
            {novoPipelineMode ? (
              <div className="flex items-center gap-1.5">
                <input
                  autoFocus
                  className="input py-1 text-[12px] w-36"
                  placeholder="Nome do pipeline"
                  value={novoPipelineNome}
                  onChange={e => { setNovoPipelineNome(e.target.value); setError('') }}
                  onKeyDown={e => { if (e.key === 'Enter') criarPipeline(); if (e.key === 'Escape') { setNovoPipelineMode(false); setNovoPipelineNome('') } }}
                />
                <button onClick={criarPipeline} disabled={saving || !novoPipelineNome.trim()} className="btn-primary py-1 text-[12px]">
                  {saving ? '…' : 'Criar'}
                </button>
                <button onClick={() => { setNovoPipelineMode(false); setNovoPipelineNome('') }} className="btn-secondary py-1 text-[12px]">
                  ✕
                </button>
              </div>
            ) : (
              <button
                onClick={() => { setNovoPipelineMode(true); setNovoPipelineNome('') }}
                className="px-3 py-1.5 rounded-pill text-[12px] font-semibold border border-dashed border-blue/40 text-blue hover:bg-blue/5 transition-colors"
              >
                + Novo pipeline
              </button>
            )}
          </div>
        </div>

        {/* ── Ações do pipeline ativo ── */}
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            {renamingPipeline ? (
              <div className="flex items-center gap-1.5">
                <input
                  autoFocus
                  className="input py-1 text-[12px] w-40"
                  value={renomeNome}
                  onChange={e => { setRenomeNome(e.target.value); setError('') }}
                  onKeyDown={e => { if (e.key === 'Enter') renomearPipeline(); if (e.key === 'Escape') setRenamingPipeline(false) }}
                />
                <button onClick={renomearPipeline} disabled={saving} className="btn-primary py-1 text-[11px]">Salvar</button>
                <button onClick={() => setRenamingPipeline(false)} className="btn-secondary py-1 text-[11px]">✕</button>
              </div>
            ) : (
              <>
                <span className="font-display font-bold text-[14px]">{pipelineAtivo}</span>
                <button
                  onClick={() => { setRenamingPipeline(true); setRenomeNome(pipelineAtivo) }}
                  className="text-[11px] text-gray hover:text-blue"
                >
                  ✏️ renomear
                </button>
              </>
            )}
          </div>
          {pipelineAtivo !== 'Principal' && (
            <button onClick={excluirPipeline} className="text-[11px] text-red hover:text-red/70 font-semibold">
              🗑 Excluir pipeline
            </button>
          )}
        </div>

        {/* ── Lista de etapas ── */}
        {loading ? (
          <div className="text-center text-gray py-6 text-[13px]">Carregando…</div>
        ) : etapasAtivas.length === 0 ? (
          <div className="text-center text-gray py-4 text-[12px]">Nenhuma etapa. Adicione a primeira abaixo.</div>
        ) : (
          <div className="space-y-1.5">
            {etapasAtivas.map((f, idx) => (
              <div key={f.id} className="flex items-center gap-2 p-2 bg-surface-2 rounded-lg border border-border">
                {/* Cor */}
                <div className="w-3 h-3 rounded-full shrink-0" style={{ background: f.cor }} />

                {/* Nome */}
                <span className="flex-1 text-[13px] font-semibold truncate" style={{ color: '#11121A' }}>{f.nome}</span>

                {/* Reordenar */}
                <button onClick={() => moverOrdem(f.id, -1)} disabled={idx === 0}
                  className="text-gray hover:text-white disabled:opacity-30 text-[12px] px-1">↑</button>
                <button onClick={() => moverOrdem(f.id, 1)} disabled={idx === etapasAtivas.length - 1}
                  className="text-gray hover:text-white disabled:opacity-30 text-[12px] px-1">↓</button>

                {/* Editar */}
                <button onClick={() => iniciarEditar(f)}
                  className="text-[11px] text-gray hover:text-blue px-2 py-0.5 rounded border border-border hover:border-blue">
                  Editar
                </button>

                {/* Excluir */}
                <button onClick={() => excluir(f.id)} className="text-[11px] text-gray hover:text-red">✕</button>
              </div>
            ))}
          </div>
        )}

        {/* ── Form inline criação/edição de etapa ── */}
        {editando ? (
          <div className="border border-border rounded-lg p-3 bg-surface space-y-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-gray">
              {editando.id ? 'Editar etapa' : `Nova etapa · ${pipelineAtivo}`}
            </div>
            <input
              className="input"
              placeholder="Nome da etapa (ex: Qualificação)"
              value={editando.nome}
              onChange={e => setEditando(v => ({ ...v, nome: e.target.value }))}
              autoFocus
            />
            <div>
              <div className="text-[11px] text-gray mb-1.5">Cor</div>
              <div className="flex gap-2 flex-wrap">
                {CORES_PADRAO.map(c => (
                  <button
                    key={c}
                    onClick={() => setEditando(v => ({ ...v, cor: c }))}
                    className={[
                      'w-6 h-6 rounded-full border-2 transition-transform hover:scale-110',
                      editando.cor === c ? 'border-white scale-110' : 'border-transparent',
                    ].join(' ')}
                    style={{ background: c }}
                  />
                ))}
              </div>
            </div>
            {error && <div className="text-sm text-red">{error}</div>}
            <div className="flex gap-2 justify-end">
              <button className="btn-secondary" onClick={() => setEditando(null)}>Cancelar</button>
              <button className="btn-primary" onClick={salvar} disabled={saving || !editando.nome.trim()}>
                {saving ? 'Salvando…' : 'Salvar'}
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={iniciarNovo}
            className="w-full text-[12px] font-semibold text-blue border border-dashed border-blue/40 rounded-lg py-2 hover:bg-blue/5 transition-colors"
          >
            + Adicionar etapa ao pipeline {pipelineAtivo}
          </button>
        )}

        {error && !editando && (
          <div className="text-sm text-red border border-red/20 bg-red/5 rounded-input px-3 py-2">{error}</div>
        )}
      </div>
    </Modal>
  )
}
