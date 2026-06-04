/**
 * GerenciarProdutosModal.jsx
 * CRUD de produtos/serviços da empresa.
 */

import { useEffect, useState } from 'react'
import Modal from './Modal.jsx'
import { supabase } from '../lib/supabase'

const EMOJIS = ['📦','⚡','🔥','⚙️','🎓','💡','🚀','💎','🌟','🎯','🛠️','✨']
const CORES  = ['#2222FF','#8B5CF6','#E6B800','#10B981','#EF4444','#EC4899','#06B6D4','#F97316']

const VAZIO = { nome: '', descricao: '', preco_base: '', cor: '#2222FF', emoji: '📦', ativo: true }

export default function GerenciarProdutosModal({ open, onClose, onSaved }) {
  const [produtos, setProdutos]   = useState([])
  const [loading, setLoading]     = useState(true)
  const [editando, setEditando]   = useState(null)
  const [saving, setSaving]       = useState(false)
  const [error, setError]         = useState('')

  async function carregar() {
    setLoading(true)
    const { data } = await supabase.from('produtos').select('*').order('created_at')
    setProdutos(data ?? [])
    setLoading(false)
  }

  useEffect(() => { if (open) carregar() }, [open])

  async function salvar() {
    if (!editando?.nome?.trim()) return
    setSaving(true)
    setError('')
    try {
      const payload = {
        nome: editando.nome.trim(),
        descricao: editando.descricao.trim() || null,
        preco_base: editando.preco_base !== '' ? Number(editando.preco_base) : null,
        cor: editando.cor,
        emoji: editando.emoji,
        ativo: editando.ativo,
      }
      if (editando.id) {
        const { error: e } = await supabase.from('produtos').update(payload).eq('id', editando.id)
        if (e) throw e
      } else {
        const { error: e } = await supabase.from('produtos').insert(payload)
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

  async function toggleAtivo(p) {
    await supabase.from('produtos').update({ ativo: !p.ativo }).eq('id', p.id)
    await carregar()
  }

  async function excluir(id) {
    if (!confirm('Excluir este produto? Esta ação não pode ser desfeita.')) return
    await supabase.from('produtos').delete().eq('id', id)
    await carregar()
    onSaved?.()
  }

  const set = k => e => setEditando(v => ({ ...v, [k]: e.target.value }))

  return (
    <Modal open={open} onClose={onClose} title="📦 Gerenciar produtos" size="lg">
      <div className="space-y-3">

        {/* Lista */}
        {loading ? (
          <div className="text-center text-gray py-6">Carregando…</div>
        ) : (
          <div className="space-y-1.5">
            {produtos.map(p => (
              <div key={p.id} className={[
                'flex items-center gap-3 p-2.5 rounded-lg border transition-opacity',
                p.ativo ? 'bg-surface-2 border-border' : 'opacity-40 bg-surface-2 border-border',
              ].join(' ')}>
                {/* Emoji + nome */}
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-base shrink-0"
                  style={{ background: `${p.cor}20` }}
                >
                  {p.emoji}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-bold text-white flex items-center gap-2">
                    {p.nome}
                    {p.preco_base && (
                      <span className="text-[11px] font-normal text-gray">
                        {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(p.preco_base)}
                      </span>
                    )}
                  </div>
                  {p.descricao && <div className="text-[11px] text-gray truncate">{p.descricao}</div>}
                </div>

                {/* Status toggle */}
                <button
                  onClick={() => toggleAtivo(p)}
                  className={[
                    'text-[10px] px-2 py-0.5 rounded font-semibold border transition-colors',
                    p.ativo
                      ? 'text-[#10B981] border-[#10B981]/30 bg-[#10B981]/10'
                      : 'text-gray border-border',
                  ].join(' ')}
                >
                  {p.ativo ? 'Ativo' : 'Inativo'}
                </button>

                {/* Editar */}
                <button
                  onClick={() => setEditando({ ...p, preco_base: p.preco_base ?? '' })}
                  className="text-[11px] text-gray hover:text-blue px-2 py-0.5 rounded border border-border hover:border-blue"
                >Editar</button>

                {/* Excluir */}
                <button onClick={() => excluir(p.id)} className="text-gray hover:text-red text-[12px]">✕</button>
              </div>
            ))}
          </div>
        )}

        {/* Form inline */}
        {editando ? (
          <div className="border border-border rounded-lg p-4 bg-surface space-y-3 mt-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-gray">
              {editando.id ? 'Editar produto' : 'Novo produto'}
            </div>

            {/* Emoji picker + Nome */}
            <div className="flex gap-2">
              <div className="relative">
                <select
                  className="input w-16 text-lg text-center"
                  value={editando.emoji}
                  onChange={set('emoji')}
                >
                  {EMOJIS.map(e => <option key={e} value={e}>{e}</option>)}
                </select>
              </div>
              <input
                className="input flex-1"
                placeholder="Nome do produto*"
                value={editando.nome}
                onChange={set('nome')}
                autoFocus
                required
              />
            </div>

            <input
              className="input"
              placeholder="Descrição curta (opcional)"
              value={editando.descricao}
              onChange={set('descricao')}
            />

            <input
              type="number"
              className="input"
              placeholder="Preço base (R$) — opcional"
              value={editando.preco_base}
              onChange={set('preco_base')}
              min="0"
              step="0.01"
            />

            {/* Cor */}
            <div>
              <div className="text-[11px] text-gray mb-1.5">Cor</div>
              <div className="flex gap-2 flex-wrap">
                {CORES.map(c => (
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
            onClick={() => setEditando({ ...VAZIO })}
            className="w-full text-[12px] font-semibold text-blue border border-dashed border-blue/40 rounded-lg py-2 hover:bg-blue/5 transition-colors"
          >
            + Adicionar produto
          </button>
        )}
      </div>
    </Modal>
  )
}
