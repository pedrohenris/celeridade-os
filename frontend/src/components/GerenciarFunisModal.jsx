/**
 * GerenciarFunisModal.jsx
 * CRUD de funis (etapas do pipeline CRM).
 * Permite criar, editar, reordenar e excluir etapas.
 */

import { useEffect, useState } from 'react'
import Modal from './Modal.jsx'
import { supabase } from '../lib/supabase'

const CORES_PADRAO = [
  '#94A3B8', '#3B82F6', '#8B5CF6', '#F59E0B',
  '#10B981', '#EF4444', '#EC4899', '#06B6D4',
]

export default function GerenciarFunisModal({ open, onClose, onSaved }) {
  const [funis, setFunis]     = useState([])
  const [loading, setLoading] = useState(true)
  const [editando, setEditando] = useState(null) // { id?, nome, cor, ordem }
  const [saving, setSaving]   = useState(false)
  const [error, setError]     = useState('')

  async function carregar() {
    setLoading(true)
    const { data } = await supabase.from('funis').select('*').eq('tipo','crm').order('ordem')
    setFunis(data ?? [])
    setLoading(false)
  }

  useEffect(() => { if (open) carregar() }, [open])

  function iniciarNovo() {
    setEditando({ nome: '', cor: '#3B82F6', ordem: funis.length })
  }

  function iniciarEditar(f) {
    setEditando({ ...f })
  }

  async function salvar() {
    if (!editando?.nome?.trim()) return
    setSaving(true)
    setError('')
    try {
      if (editando.id) {
        const { error: e } = await supabase.from('funis')
          .update({ nome: editando.nome, cor: editando.cor })
          .eq('id', editando.id)
        if (e) throw e
      } else {
        const { error: e } = await supabase.from('funis')
          .insert({ nome: editando.nome, cor: editando.cor, ordem: editando.ordem, tipo: 'crm' })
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
    const idx = funis.findIndex(f => f.id === id)
    if (idx === -1) return
    const novoIdx = idx + direcao
    if (novoIdx < 0 || novoIdx >= funis.length) return
    const lista = [...funis]
    ;[lista[idx], lista[novoIdx]] = [lista[novoIdx], lista[idx]]
    // atualiza ordens
    const updates = lista.map((f, i) => supabase.from('funis').update({ ordem: i }).eq('id', f.id))
    await Promise.all(updates)
    await carregar()
    onSaved?.()
  }

  return (
    <Modal open={open} onClose={onClose} title="⚙️ Gerenciar etapas do funil" size="md">
      <div className="space-y-3">
        {loading ? (
          <div className="text-center text-gray py-6">Carregando…</div>
        ) : (
          <div className="space-y-1.5">
            {funis.map((f, idx) => (
              <div key={f.id} className="flex items-center gap-2 p-2 bg-surface-2 rounded-lg border border-border">
                {/* Cor */}
                <div className="w-3 h-3 rounded-full shrink-0" style={{ background: f.cor }} />

                {/* Nome */}
                <span className="flex-1 text-[13px] font-semibold text-white truncate">{f.nome}</span>

                {/* Ações de reordenação */}
                <button
                  onClick={() => moverOrdem(f.id, -1)}
                  disabled={idx === 0}
                  className="text-gray hover:text-white disabled:opacity-30 text-[12px] px-1"
                >↑</button>
                <button
                  onClick={() => moverOrdem(f.id, 1)}
                  disabled={idx === funis.length - 1}
                  className="text-gray hover:text-white disabled:opacity-30 text-[12px] px-1"
                >↓</button>

                {/* Editar */}
                <button
                  onClick={() => iniciarEditar(f)}
                  className="text-[11px] text-gray hover:text-blue px-2 py-0.5 rounded border border-border hover:border-blue"
                >Editar</button>

                {/* Excluir */}
                <button
                  onClick={() => excluir(f.id)}
                  className="text-[11px] text-gray hover:text-red"
                >✕</button>
              </div>
            ))}
          </div>
        )}

        {/* Form inline de criação/edição */}
        {editando ? (
          <div className="border border-border rounded-lg p-3 bg-surface space-y-3 mt-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-gray">
              {editando.id ? 'Editar etapa' : 'Nova etapa'}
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
                      'w-6 h-6 rounded-full border-2 transition-transform',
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
              <button
                className="btn-primary"
                onClick={salvar}
                disabled={saving || !editando.nome.trim()}
              >
                {saving ? 'Salvando…' : 'Salvar'}
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={iniciarNovo}
            className="w-full text-[12px] font-semibold text-blue border border-dashed border-blue/40 rounded-lg py-2 hover:bg-blue/5 transition-colors"
          >
            + Adicionar nova etapa
          </button>
        )}
      </div>
    </Modal>
  )
}
