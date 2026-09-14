/**
 * ProdutoDrawer.jsx — página do produto estilo Notion (igual à da tarefa, mas com
 * propriedades de produto). Edita as propriedades (autosave no blur), o TEMPLATE de
 * etapas de onboarding do produto e o corpo (BlockNote). Persiste na tabela `produtos`
 * (mesma fonte do CRM → espelhado).
 *
 * Props: open, onClose, onSaved(produto|{_deleted}), produto
 */
import { useEffect, useState, lazy, Suspense } from 'react'
import { supabase } from '../lib/supabase'
import { toast } from '../lib/toast'
import { IconX } from './Icons.jsx'

const ProdutoPageEditor = lazy(() => import('./ProdutoPageEditor.jsx'))

export default function ProdutoDrawer({ open, onClose, onSaved, produto }) {
  const [form, setForm] = useState(null)
  const [etapas, setEtapas] = useState([])
  const [expanded, setExpanded] = useState(false)

  const produtoId = produto?.id

  useEffect(() => {
    if (!open || !produto) return
    setForm({
      nome: produto.nome ?? '',
      emoji: produto.emoji ?? '📦',
      cor: produto.cor ?? '#3B82F6',
      ativo: produto.ativo ?? true,
      tagline: produto.tagline ?? '',
      descricao: produto.descricao ?? '',
      preco_base: produto.preco_base ?? '',
      modelo_preco: produto.modelo_preco ?? '',
      publico_alvo: produto.publico_alvo ?? '',
      entregaveis: produto.entregaveis ?? '',
      prazo_entrega: produto.prazo_entrega ?? '',
      diferenciais: produto.diferenciais ?? '',
      sla_onboarding_dias: produto.sla_onboarding_dias ?? 30,
    })
    setEtapas(Array.isArray(produto.onboarding_etapas) ? produto.onboarding_etapas : [])
  }, [open, produto])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open || !form) return null

  const set = (k) => (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setForm((f) => ({ ...f, [k]: v }))
  }

  // Salva um campo no banco (no blur / on change). Converte numéricos.
  async function salvar(campo, valorRaw) {
    let valor = valorRaw
    if (campo === 'preco_base' || campo === 'sla_onboarding_dias') {
      valor = valorRaw === '' || valorRaw == null ? null : Number(valorRaw)
    }
    const { data, error } = await supabase
      .from('produtos')
      .update({ [campo]: valor })
      .eq('id', produtoId)
      .select()
      .single()
    if (error) return toast.error(error.message)
    onSaved?.(data)
  }

  async function salvarEtapas(novas) {
    setEtapas(novas)
    const { data, error } = await supabase
      .from('produtos')
      .update({ onboarding_etapas: novas })
      .eq('id', produtoId)
      .select()
      .single()
    if (error) return toast.error(error.message)
    onSaved?.(data)
  }

  async function excluir() {
    if (!confirm(`Excluir o produto "${form.nome}"? Os deals existentes não são afetados.`)) return
    const { error } = await supabase.from('produtos').delete().eq('id', produtoId)
    if (error) return toast.error(error.message)
    toast.success('Produto excluído')
    onSaved?.({ id: produtoId, _deleted: true })
    onClose?.()
  }

  // Função (não componente) p/ não remontar inputs a cada tecla.
  const campo = (label, k, { type = 'text', textarea = false, placeholder = '' } = {}) => (
    <div key={k}>
      <label className="label-uppercase block mb-1">{label}</label>
      {textarea ? (
        <textarea
          className="input min-h-[60px] text-[13px]"
          value={form[k]}
          placeholder={placeholder}
          onChange={set(k)}
          onBlur={(e) => salvar(k, e.target.value)}
        />
      ) : (
        <input
          type={type}
          className="input text-[13px]"
          value={form[k]}
          placeholder={placeholder}
          onChange={set(k)}
          onBlur={(e) => salvar(k, e.target.value)}
        />
      )}
    </div>
  )

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      <div className={`flex-1 ${expanded ? 'bg-[#141B2E]/20' : 'bg-[#141B2E]/60 backdrop-blur-sm'}`} />
      <aside
        onClick={(e) => e.stopPropagation()}
        className={[
          'glass-strong h-full flex flex-col animate-[slideIn_0.2s_ease-out] transition-[width] duration-200',
          expanded ? 'w-[calc(100vw-250px)] max-w-none' : 'w-full max-w-[820px]',
        ].join(' ')}
      >
        {/* Top bar */}
        <div className="px-5 py-3 border-b border-[#E3E9F3] flex items-center justify-between gap-3 shrink-0">
          <span className="label-uppercase">Produto</span>
          <div className="flex items-center gap-1">
            <button onClick={() => setExpanded((v) => !v)} className="text-gray hover:text-text-primary p-1.5 rounded hover:bg-[#EDF1F7]" title={expanded ? 'Recolher' : 'Expandir'}>
              {expanded ? (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 9L4 4M9 9V5M9 9H5M15 9l5-5M15 9V5M15 9h4M9 15l-5 5M9 15v4M9 15H5M15 15l5 5M15 15v4M15 15h4" /></svg>
              ) : (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 3h6v6M21 3l-7 7M9 21H3v-6M3 21l7-7" /></svg>
              )}
            </button>
            <button onClick={onClose} className="text-gray hover:text-text-primary p-1.5 rounded hover:bg-[#EDF1F7]" aria-label="Fechar">
              <IconX width={18} height={18} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="px-6 pt-6 pb-2 max-w-[760px] mx-auto space-y-4">
            {/* Cabeçalho: emoji + nome */}
            <div className="flex items-center gap-3">
              <input
                className="w-14 text-center text-3xl bg-transparent outline-none"
                value={form.emoji}
                onChange={set('emoji')}
                onBlur={(e) => salvar('emoji', e.target.value)}
                aria-label="Emoji"
              />
              <input
                className="flex-1 text-2xl font-display font-bold bg-transparent outline-none border-b border-transparent focus:border-[#E3E9F3]"
                value={form.nome}
                placeholder="Nome do produto"
                onChange={set('nome')}
                onBlur={(e) => salvar('nome', e.target.value)}
              />
            </div>

            {campo('Tagline', 'tagline', { placeholder: 'Resumo de uma linha' })}

            {/* Propriedades em grade */}
            <div className="grid grid-cols-2 gap-3">
              {campo('Preço base (R$)', 'preco_base', { type: 'number' })}
              {campo('Modelo de preço', 'modelo_preco', { placeholder: 'Mensal, fixo, por projeto…' })}
              {campo('Prazo de entrega', 'prazo_entrega', { placeholder: 'Ex.: 30 dias' })}
              {campo('SLA onboarding (dias)', 'sla_onboarding_dias', { type: 'number' })}
            </div>
            {campo('Público-alvo', 'publico_alvo', { textarea: true })}
            {campo('Entregáveis', 'entregaveis', { textarea: true })}
            {campo('Diferenciais', 'diferenciais', { textarea: true })}
            {campo('Descrição', 'descricao', { textarea: true })}

            <div className="flex items-center gap-4 pt-1">
              <label className="flex items-center gap-2 text-[13px]">
                <input type="checkbox" checked={form.ativo} onChange={(e) => { set('ativo')(e); salvar('ativo', e.target.checked) }} className="w-4 h-4" />
                Produto ativo
              </label>
              <label className="flex items-center gap-2 text-[13px]">
                Cor
                <input type="color" value={form.cor} onChange={(e) => { set('cor')(e); salvar('cor', e.target.value) }} className="w-8 h-7 rounded border border-[#E3E9F3] bg-transparent" />
              </label>
            </div>
          </div>

          {/* Template de etapas de onboarding */}
          <div className="border-t border-[#E3E9F3] mt-2 px-6 py-4 max-w-[760px] mx-auto">
            <div className="flex items-center justify-between mb-2">
              <h4 className="label-uppercase">Etapas de onboarding (template)</h4>
              <button className="text-[12px] text-blue hover:underline" onClick={() => salvarEtapas([...etapas, 'Nova etapa'])}>+ adicionar etapa</button>
            </div>
            <p className="text-[11px] text-gray mb-3">Usadas automaticamente ao fechar um deal deste produto.</p>
            <div className="space-y-1.5">
              {etapas.length === 0 && <div className="text-[12px] text-gray">Nenhuma etapa definida.</div>}
              {etapas.map((et, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="text-[11px] text-gray w-5 text-right">{i + 1}.</span>
                  <input
                    className="input py-1 text-[13px] flex-1"
                    value={et}
                    onChange={(e) => setEtapas((arr) => arr.map((x, idx) => (idx === i ? e.target.value : x)))}
                    onBlur={() => salvarEtapas(etapas)}
                  />
                  <button className="text-gray hover:text-blue px-1" title="Subir" onClick={() => { if (i > 0) { const c = etapas.slice(); [c[i - 1], c[i]] = [c[i], c[i - 1]]; salvarEtapas(c) } }}>↑</button>
                  <button className="text-gray hover:text-blue px-1" title="Descer" onClick={() => { if (i < etapas.length - 1) { const c = etapas.slice(); [c[i + 1], c[i]] = [c[i], c[i + 1]]; salvarEtapas(c) } }}>↓</button>
                  <button className="text-red hover:underline px-1 text-[12px]" title="Remover" onClick={() => salvarEtapas(etapas.filter((_, idx) => idx !== i))}>✕</button>
                </div>
              ))}
            </div>
          </div>

          {/* Corpo — página BlockNote */}
          <div className="border-t border-[#E3E9F3]">
            <Suspense fallback={<div className="p-6 text-sm text-gray max-w-[760px] mx-auto">Carregando editor…</div>}>
              <div className="max-w-[760px] mx-auto">
                <ProdutoPageEditor key={produtoId} produtoId={produtoId} initialContent={produto?.pagina_json ?? null} />
              </div>
            </Suspense>
          </div>

          {/* Excluir */}
          <div className="border-t border-[#E3E9F3] px-6 py-4 max-w-[760px] mx-auto">
            <button className="text-sm text-red hover:underline" onClick={excluir}>Excluir produto</button>
          </div>
        </div>
      </aside>
    </div>
  )
}
