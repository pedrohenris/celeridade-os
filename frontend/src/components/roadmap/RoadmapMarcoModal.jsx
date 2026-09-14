/**
 * RoadmapMarcoModal.jsx — Modal CRUD para marcos do roadmap
 */
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { toast } from '../../lib/toast'
import Modal from '../Modal.jsx'
import { hojeISO } from '../../lib/datas'

const STATUS_OPT = [
  { value: 'planejado',    label: 'Planejado'    },
  { value: 'em_andamento', label: 'Em andamento' },
  { value: 'concluido',    label: 'Concluído'    },
  { value: 'atrasado',     label: 'Atrasado'     },
  { value: 'bloqueado',    label: 'Bloqueado'    },
]

const VAZIO = {
  titulo: '', descricao: '', data_inicio: '', data_fim: '',
  status: 'planejado', responsavel: '', tags: [], cor: '',
}

export default function RoadmapMarcoModal({ open, marco, faseId, fases, projetoId, onClose, onSaved, onDeleted }) {
  const [form, setForm] = useState(VAZIO)
  const [tagInput, setTagInput] = useState('')
  const [saving, setSaving] = useState(false)

  const isEdit = !!marco?.id

  useEffect(() => {
    if (!open) return
    if (marco) {
      setForm({
        titulo: marco.titulo ?? '',
        descricao: marco.descricao ?? '',
        data_inicio: marco.data_inicio ?? '',
        data_fim: marco.data_fim ?? '',
        status: marco.status ?? 'planejado',
        responsavel: marco.responsavel ?? '',
        tags: marco.tags ?? [],
        cor: marco.cor ?? '',
        fase_id: marco.fase_id ?? faseId ?? '',
      })
    } else {
      const hoje = hojeISO()
      const em7 = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
      setForm({ ...VAZIO, data_inicio: hoje, data_fim: em7, fase_id: faseId ?? '' })
    }
    setTagInput('')
  }, [open, marco, faseId])

  function set(k, v) { setForm(p => ({ ...p, [k]: v })) }

  function addTag() {
    const t = tagInput.trim()
    if (!t || form.tags.includes(t)) return
    set('tags', [...form.tags, t])
    setTagInput('')
  }

  function removeTag(i) {
    set('tags', form.tags.filter((_, idx) => idx !== i))
  }

  async function save() {
    if (!form.titulo.trim()) { toast.error('Preencha o titulo'); return }
    if (!form.data_inicio || !form.data_fim) { toast.error('Preencha as datas'); return }
    if (!form.fase_id) { toast.error('Selecione uma fase'); return }
    if (form.data_fim < form.data_inicio) { toast.error('Data fim deve ser >= inicio'); return }

    setSaving(true)
    const payload = {
      projeto_id: projetoId,
      fase_id: form.fase_id,
      titulo: form.titulo.trim(),
      descricao: form.descricao.trim() || null,
      data_inicio: form.data_inicio,
      data_fim: form.data_fim,
      status: form.status,
      responsavel: form.responsavel.trim() || null,
      tags: form.tags,
      cor: form.cor || null,
    }

    if (isEdit) {
      const { error } = await supabase.from('roadmap_marcos').update(payload).eq('id', marco.id)
      if (error) { toast.error('Erro ao atualizar: ' + error.message); setSaving(false); return }
      toast.success('Marco atualizado')
    } else {
      const { error } = await supabase.from('roadmap_marcos').insert(payload)
      if (error) { toast.error('Erro ao criar: ' + error.message); setSaving(false); return }
      toast.success('Marco criado')
    }
    setSaving(false)
    onSaved?.()
  }

  function handleDelete() {
    if (!confirm('Excluir este marco?')) return
    onDeleted?.(marco.id)
  }

  if (!open) return null

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Editar marco' : 'Novo marco'} size="lg">
      <div className="space-y-4">
        {/* Titulo */}
        <div>
          <label className="label-uppercase mb-1 block">Titulo *</label>
          <input
            autoFocus
            value={form.titulo}
            onChange={e => set('titulo', e.target.value)}
            className="input w-full"
            placeholder="Ex: Entrega do design system"
          />
        </div>

        {/* Descrição */}
        <div>
          <label className="label-uppercase mb-1 block">Descricao</label>
          <textarea
            value={form.descricao}
            onChange={e => set('descricao', e.target.value)}
            className="input w-full"
            rows={2}
            placeholder="Detalhes opcionais..."
          />
        </div>

        {/* Fase */}
        <div>
          <label className="label-uppercase mb-1 block">Fase *</label>
          <select
            value={form.fase_id}
            onChange={e => set('fase_id', e.target.value)}
            className="input w-full"
          >
            <option value="">Selecione...</option>
            {fases.map(f => (
              <option key={f.id} value={f.id}>{f.nome}</option>
            ))}
          </select>
        </div>

        {/* Datas lado a lado */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-uppercase mb-1 block">Data inicio *</label>
            <input
              type="date"
              value={form.data_inicio}
              onChange={e => set('data_inicio', e.target.value)}
              className="input w-full"
            />
          </div>
          <div>
            <label className="label-uppercase mb-1 block">Data fim *</label>
            <input
              type="date"
              value={form.data_fim}
              onChange={e => set('data_fim', e.target.value)}
              className="input w-full"
            />
          </div>
        </div>

        {/* Status + Responsável */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-uppercase mb-1 block">Status</label>
            <select
              value={form.status}
              onChange={e => set('status', e.target.value)}
              className="input w-full"
            >
              {STATUS_OPT.map(s => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-uppercase mb-1 block">Responsavel</label>
            <input
              value={form.responsavel}
              onChange={e => set('responsavel', e.target.value)}
              className="input w-full"
              placeholder="Nome do responsavel"
            />
          </div>
        </div>

        {/* Tags */}
        <div>
          <label className="label-uppercase mb-1 block">Tags</label>
          <div className="flex gap-2">
            <input
              value={tagInput}
              onChange={e => setTagInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTag() } }}
              className="input flex-1"
              placeholder="Adicionar tag..."
            />
            <button onClick={addTag} className="btn-secondary text-[12px] py-1.5">+ Tag</button>
          </div>
          {form.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {form.tags.map((t, i) => (
                <span key={i} className="badge bg-blue/10 text-blue text-[11px] flex items-center gap-1">
                  {t}
                  <button onClick={() => removeTag(i)} className="hover:text-red text-[10px]">×</button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Cor personalizada */}
        <div>
          <label className="label-uppercase mb-1 block">Cor (opcional)</label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={form.cor || '#2222FF'}
              onChange={e => set('cor', e.target.value)}
              className="w-8 h-8 rounded cursor-pointer border border-border"
            />
            <span className="text-[11px] text-gray">{form.cor || 'Usa a cor da fase'}</span>
            {form.cor && (
              <button onClick={() => set('cor', '')} className="text-[11px] text-gray hover:text-red ml-2">Limpar</button>
            )}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between mt-6 pt-4 border-t border-border">
        <div>
          {isEdit && (
            <button onClick={handleDelete} className="text-[12px] text-red hover:text-red/80 font-semibold">
              🗑 Excluir marco
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <button onClick={onClose} className="btn-secondary">Cancelar</button>
          <button onClick={save} disabled={saving} className="btn-primary">
            {saving ? 'Salvando...' : isEdit ? 'Salvar' : 'Criar marco'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
