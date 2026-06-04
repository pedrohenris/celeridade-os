/**
 * RoadmapFaseModal.jsx — Modal CRUD para fases (swimlanes) do roadmap
 */
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { toast } from '../../lib/toast'
import Modal from '../Modal.jsx'

const CORES_SUGERIDAS = [
  '#2222FF', '#7C3CFF', '#14B8A6', '#FFD000',
  '#FF4D6D', '#19C37D', '#E6B800', '#EC4899',
  '#6366F1', '#0EA5E9', '#84CC16', '#F97316',
]

const VAZIO = { nome: '', cor: '#2222FF', ordem: 0 }

export default function RoadmapFaseModal({ open, fase, projetoId, onClose, onSaved, onDeleted }) {
  const [form, setForm] = useState(VAZIO)
  const [saving, setSaving] = useState(false)

  const isEdit = !!fase?.id

  useEffect(() => {
    if (!open) return
    if (fase) {
      setForm({
        nome: fase.nome ?? '',
        cor: fase.cor ?? '#2222FF',
        ordem: fase.ordem ?? 0,
      })
    } else {
      setForm({ ...VAZIO })
    }
  }, [open, fase])

  function set(k, v) { setForm(p => ({ ...p, [k]: v })) }

  async function save() {
    if (!form.nome.trim()) { toast.error('Preencha o nome da fase'); return }

    setSaving(true)
    const payload = {
      projeto_id: projetoId,
      nome: form.nome.trim(),
      cor: form.cor || '#2222FF',
      ordem: form.ordem,
    }

    if (isEdit) {
      const { error } = await supabase.from('roadmap_fases').update(payload).eq('id', fase.id)
      if (error) { toast.error('Erro ao atualizar: ' + error.message); setSaving(false); return }
      toast.success('Fase atualizada')
    } else {
      const { error } = await supabase.from('roadmap_fases').insert(payload)
      if (error) { toast.error('Erro ao criar: ' + error.message); setSaving(false); return }
      toast.success('Fase criada')
    }
    setSaving(false)
    onSaved?.()
  }

  function handleDelete() {
    if (!confirm('Excluir esta fase? Todos os marcos dentro dela serão removidos.')) return
    onDeleted?.(fase.id)
  }

  if (!open) return null

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Editar fase' : 'Nova fase'} size="md">
      <div className="space-y-4">
        {/* Nome */}
        <div>
          <label className="label-uppercase mb-1 block">Nome da fase *</label>
          <input
            autoFocus
            value={form.nome}
            onChange={e => set('nome', e.target.value)}
            className="input w-full"
            placeholder="Ex: Discovery, Design, Desenvolvimento..."
          />
        </div>

        {/* Cor */}
        <div>
          <label className="label-uppercase mb-1 block">Cor</label>
          <div className="flex flex-wrap gap-2 mb-2">
            {CORES_SUGERIDAS.map(c => (
              <button
                key={c}
                onClick={() => set('cor', c)}
                className="w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 flex items-center justify-center"
                style={{
                  background: c,
                  borderColor: form.cor === c ? '#11121A' : 'transparent',
                }}
                title={c}
              >
                {form.cor === c && (
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={form.cor || '#2222FF'}
              onChange={e => set('cor', e.target.value)}
              className="w-8 h-8 rounded cursor-pointer border border-border"
            />
            <span className="text-[11px] text-gray font-mono">{form.cor}</span>
          </div>
        </div>

        {/* Ordem */}
        <div>
          <label className="label-uppercase mb-1 block">Ordem de exibição</label>
          <input
            type="number"
            value={form.ordem}
            onChange={e => set('ordem', parseInt(e.target.value) || 0)}
            className="input w-20"
            min={0}
          />
          <p className="text-[10px] text-gray mt-1">Fases com menor número aparecem primeiro.</p>
        </div>

        {/* Preview */}
        <div>
          <label className="label-uppercase mb-2 block">Preview</label>
          <div className="flex items-center gap-2 bg-surface-2 rounded-input px-3 py-2.5 border border-border">
            <div
              className="w-1 rounded-pill self-stretch"
              style={{ background: form.cor, minHeight: 24 }}
            />
            <span className="text-[13px] font-semibold">
              {form.nome || 'Nome da fase'}
            </span>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between mt-6 pt-4 border-t border-border">
        <div>
          {isEdit && (
            <button onClick={handleDelete} className="text-[12px] text-red hover:text-red/80 font-semibold">
              🗑 Excluir fase
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <button onClick={onClose} className="btn-secondary">Cancelar</button>
          <button onClick={save} disabled={saving} className="btn-primary">
            {saving ? 'Salvando...' : isEdit ? 'Salvar' : 'Criar fase'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
