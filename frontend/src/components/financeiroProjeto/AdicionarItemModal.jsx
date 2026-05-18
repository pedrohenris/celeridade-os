/**
 * AdicionarItemModal.jsx — Modal de criação/edição de item de orçamento
 * Auto-fetch de imagem via Open Graph quando o usuário cola link
 */
import { useEffect, useState } from 'react'
import Modal from '../Modal.jsx'
import { supabase } from '../../lib/supabase'
import { fetchProductImage } from '../../lib/fetchProductImage'

const TIPOS = [
  { value: 'equipamento', label: 'Equipamento', emoji: '💻' },
  { value: 'servico',     label: 'Serviço',     emoji: '🛠️' },
  { value: 'material',    label: 'Material',    emoji: '📦' },
  { value: 'outro',       label: 'Outro',       emoji: '📁' },
]

const CATEGORIAS_SUGERIDAS = ['hardware', 'software', 'consultoria', 'cloud', 'licença', 'frete', 'manutenção']

const VAZIO = {
  tipo: 'equipamento',
  nome: '',
  descricao: '',
  quantidade: 1,
  valor_unitario: '',
  categoria: '',
  link_produto: '',
  imagem_url: '',
  fornecedor: '',
  prazo_entrega: '',
  observacoes: '',
}

export default function AdicionarItemModal({ open, onClose, onSaved, item, orcamentoId }) {
  const [form, setForm]               = useState(item ?? VAZIO)
  const [fetchingImg, setFetchingImg] = useState(false)
  const [saving, setSaving]           = useState(false)
  const [error, setError]             = useState('')

  useEffect(() => {
    if (open) {
      setForm(item ? { ...item } : { ...VAZIO })
      setError('')
    }
  }, [open, item])

  async function buscarImagem() {
    if (!form.link_produto?.trim()) return
    setFetchingImg(true)
    const { imageUrl, productName, success } = await fetchProductImage(form.link_produto.trim())
    setFetchingImg(false)
    if (success) {
      setForm((v) => ({
        ...v,
        imagem_url: imageUrl,
        nome: v.nome || productName,
      }))
    } else {
      setError('Não foi possível extrair imagem deste link.')
      setTimeout(() => setError(''), 3000)
    }
  }

  async function salvar() {
    if (!form.nome.trim() || !form.valor_unitario || Number(form.valor_unitario) <= 0) {
      setError('Nome e valor unitário (>0) são obrigatórios.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const payload = {
        orcamento_id: orcamentoId,
        tipo: form.tipo,
        nome: form.nome.trim(),
        descricao: form.descricao?.trim() || null,
        quantidade: Number(form.quantidade) || 1,
        valor_unitario: Number(form.valor_unitario),
        categoria: form.categoria?.trim() || null,
        link_produto: form.link_produto?.trim() || null,
        imagem_url: form.imagem_url?.trim() || null,
        fornecedor: form.fornecedor?.trim() || null,
        prazo_entrega: form.prazo_entrega?.trim() || null,
        observacoes: form.observacoes?.trim() || null,
      }
      let result
      if (item?.id) {
        result = await supabase.from('orcamento_itens').update(payload).eq('id', item.id).select().single()
      } else {
        result = await supabase.from('orcamento_itens').insert(payload).select().single()
      }
      if (result.error) throw result.error
      onSaved?.(result.data)
      onClose?.()
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  const valorTotal = (Number(form.quantidade) || 0) * (Number(form.valor_unitario) || 0)

  return (
    <Modal open={open} onClose={onClose} title={item?.id ? '✎ Editar item' : '+ Novo item do orçamento'} size="lg">
      <div className="space-y-3">
        {/* Tipo */}
        <div className="flex gap-1.5">
          {TIPOS.map((t) => (
            <button
              key={t.value}
              onClick={() => setForm((v) => ({ ...v, tipo: t.value }))}
              className={[
                'flex-1 py-2 rounded-input text-[12px] font-semibold border-2 transition-colors',
                form.tipo === t.value ? 'border-blue bg-blue/10 text-blue' : 'border-border text-gray hover:border-blue/40',
              ].join(' ')}
            >
              {t.emoji} {t.label}
            </button>
          ))}
        </div>

        {/* Nome + valor */}
        <div className="grid grid-cols-3 gap-2">
          <input
            className="input col-span-2"
            placeholder="Nome do item*"
            value={form.nome}
            onChange={(e) => setForm((v) => ({ ...v, nome: e.target.value }))}
            autoFocus
          />
          <input
            type="number"
            className="input"
            placeholder="Valor unit.*"
            value={form.valor_unitario}
            onChange={(e) => setForm((v) => ({ ...v, valor_unitario: e.target.value }))}
            min="0"
            step="0.01"
          />
        </div>

        <textarea
          className="input"
          placeholder="Descrição (opcional)"
          rows={2}
          value={form.descricao ?? ''}
          onChange={(e) => setForm((v) => ({ ...v, descricao: e.target.value }))}
        />

        {/* Link produto + preview */}
        <div>
          <label className="label-uppercase">Link do produto (opcional)</label>
          <div className="flex gap-2 mt-1">
            <input
              className="input flex-1"
              placeholder="https://..."
              value={form.link_produto ?? ''}
              onChange={(e) => setForm((v) => ({ ...v, link_produto: e.target.value }))}
            />
            <button
              type="button"
              className="btn-secondary text-[12px]"
              onClick={buscarImagem}
              disabled={fetchingImg || !form.link_produto?.trim()}
            >
              {fetchingImg ? 'Buscando…' : '🖼️ Buscar imagem'}
            </button>
          </div>
        </div>

        {form.imagem_url && (
          <div className="flex items-center gap-3 p-3 border border-border rounded-input bg-surface-2">
            <img
              src={form.imagem_url}
              alt={form.nome}
              className="w-16 h-16 rounded-input object-cover border border-border"
              onError={(e) => { e.target.style.display = 'none' }}
            />
            <div className="flex-1 min-w-0">
              <div className="text-[12px] font-bold text-white truncate">{form.nome || 'Preview'}</div>
              <div className="text-[10px] text-gray truncate">{form.imagem_url}</div>
            </div>
            <button
              onClick={() => setForm((v) => ({ ...v, imagem_url: '' }))}
              className="text-gray hover:text-red text-sm"
              title="Remover imagem"
            >✕</button>
          </div>
        )}

        {/* Quantidade + categoria + fornecedor */}
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="label-uppercase">Quantidade</label>
            <input
              type="number"
              className="input mt-1"
              value={form.quantidade}
              onChange={(e) => setForm((v) => ({ ...v, quantidade: e.target.value }))}
              min="1"
            />
          </div>
          <div className="col-span-2">
            <label className="label-uppercase">Categoria</label>
            <input
              className="input mt-1"
              list="categorias-orcamento"
              placeholder="ex: hardware, cloud…"
              value={form.categoria ?? ''}
              onChange={(e) => setForm((v) => ({ ...v, categoria: e.target.value }))}
            />
            <datalist id="categorias-orcamento">
              {CATEGORIAS_SUGERIDAS.map((c) => <option key={c} value={c} />)}
            </datalist>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <input
            className="input"
            placeholder="Fornecedor"
            value={form.fornecedor ?? ''}
            onChange={(e) => setForm((v) => ({ ...v, fornecedor: e.target.value }))}
          />
          <input
            className="input"
            placeholder="Prazo de entrega (ex: 7 dias)"
            value={form.prazo_entrega ?? ''}
            onChange={(e) => setForm((v) => ({ ...v, prazo_entrega: e.target.value }))}
          />
        </div>

        <textarea
          className="input"
          placeholder="Observações"
          rows={2}
          value={form.observacoes ?? ''}
          onChange={(e) => setForm((v) => ({ ...v, observacoes: e.target.value }))}
        />

        {/* Total preview */}
        <div className="flex items-center justify-between p-3 rounded-input bg-blue/5 border border-blue/20">
          <span className="text-[12px] text-gray">Total do item</span>
          <span className="font-display font-bold text-lg text-blue">
            {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valorTotal)}
          </span>
        </div>

        {error && <div className="text-sm text-red">{error}</div>}

        <div className="flex gap-2 justify-end pt-2">
          <button className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={salvar} disabled={saving}>
            {saving ? 'Salvando…' : item?.id ? 'Salvar' : 'Adicionar item'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
