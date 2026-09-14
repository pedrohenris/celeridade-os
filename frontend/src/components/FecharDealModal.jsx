import { useEffect, useMemo, useState } from 'react'
import Modal from './Modal.jsx'
import { supabase } from '../lib/supabase'
import { fecharDealEAutomatizar } from '../lib/dealAutomation'
import { fmtBRL } from '../lib/formatters'
import { hojeISO } from '../lib/datas'

// Fallback caso a tabela `produtos` esteja vazia. Hoje só vendemos Growth Tech.
const PRODUTOS = ['Growth Tech']

const hoje = () => hojeISO()

// Modal disparado ao arrastar lead para "Fechado"
// Props: open, onClose, onSuccess, lead, deal (opcional)
export default function FecharDealModal({ open, onClose, onSuccess, lead, deal }) {
  const [form, setForm] = useState({
    cliente: '',
    titulo: '',
    valor: '',
    produto: 'Growth Tech',
    dataFechamento: hoje(),
    dataInicio: hoje(),
    numParcelas: 1,
    diaVencimento: 10,
    slaDias: 30,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Produtos do Portfólio (mesma tabela do CRM → espelhado). Cada produto traz
  // seu template de etapas de onboarding e SLA.
  const [produtosList, setProdutosList] = useState([])
  useEffect(() => {
    if (!open) return
    supabase
      .from('produtos')
      .select('*')
      .eq('ativo', true)
      .order('created_at')
      .then(({ data }) => setProdutosList(data ?? []))
  }, [open])

  // Preenche defaults ao abrir
  useEffect(() => {
    if (!open || !lead) return
    const cliente = lead.empresa || lead.nome || ''
    const produto = deal?.produto || 'Growth Tech'
    setForm({
      cliente,
      titulo: `${produto} — ${cliente}`,
      valor: deal?.valor != null ? String(deal.valor) : '',
      produto,
      dataFechamento: hoje(),
      dataInicio: hoje(),
      numParcelas: 1,
      diaVencimento: 10,
      slaDias: 30,
    })
    setError('')
  }, [open, lead, deal])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  // Preview do valor da parcela
  const valorParcela = useMemo(() => {
    const v = Number(form.valor || 0)
    const n = Math.max(1, Number(form.numParcelas) || 1)
    return v / n
  }, [form.valor, form.numParcelas])

  async function handleSubmit(e) {
    e.preventDefault()
    if (!lead) return
    if (!form.valor || Number(form.valor) <= 0) {
      setError('Informe um valor válido.')
      return
    }

    setLoading(true)
    setError('')
    try {
      const prodSel = produtosList.find((p) => p.nome === form.produto)
      await fecharDealEAutomatizar({
        leadId: lead.id,
        dealId: deal?.id ?? null,
        cliente: form.cliente,
        titulo: form.titulo,
        valor: Number(form.valor),
        produto: form.produto,
        dataFechamento: form.dataFechamento,
        dataInicio: form.dataInicio,
        numParcelas: Math.max(1, Number(form.numParcelas) || 1),
        diaVencimento: Math.min(28, Math.max(1, Number(form.diaVencimento) || 10)),
        slaDias: Math.max(1, Number(form.slaDias) || 30),
        etapasTemplate: prodSel?.onboarding_etapas,
      })
      onSuccess?.()
      onClose?.()
    } catch (err) {
      setError(err.message || 'Falha ao executar automação.')
    } finally {
      setLoading(false)
    }
  }

  if (!lead) return null

  return (
    <Modal open={open} onClose={onClose} title="Fechar deal — automação em cascata" size="xl">
      <div className="mb-4 p-3 rounded-input bg-green/10 border border-green/30 text-[12px]">
        <span className="text-green font-medium">Lead:</span>{' '}
        <span className="text-white">{lead.nome}</span>
        {lead.empresa && <span className="text-gray"> · {lead.empresa}</span>}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Cliente*</label>
            <input required className="input" value={form.cliente} onChange={set('cliente')} />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Produto*</label>
            <select
              className="input"
              value={form.produto}
              onChange={(e) => {
                const nome = e.target.value
                const prod = produtosList.find((p) => p.nome === nome)
                setForm((f) => ({
                  ...f,
                  produto: nome,
                  titulo: `${nome} — ${f.cliente}`,
                  slaDias: prod?.sla_onboarding_dias ?? f.slaDias,
                }))
              }}
            >
              {(() => {
                const nomes = produtosList.length ? produtosList.map((p) => p.nome) : PRODUTOS
                const opcoes = form.produto && !nomes.includes(form.produto) ? [form.produto, ...nomes] : nomes
                return opcoes.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))
              })()}
            </select>
          </div>
        </div>

        <div>
          <label className="label-uppercase block mb-2">Título do deal*</label>
          <input required className="input" value={form.titulo} onChange={set('titulo')} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Valor total (R$)*</label>
            <input
              required
              type="number"
              step="0.01"
              min="0"
              className="input"
              value={form.valor}
              onChange={set('valor')}
              placeholder="24000"
            />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Data do fechamento</label>
            <input
              type="date"
              className="input"
              value={form.dataFechamento}
              onChange={set('dataFechamento')}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Início do projeto</label>
            <input
              type="date"
              className="input"
              value={form.dataInicio}
              onChange={set('dataInicio')}
            />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Parcelas</label>
            <input
              type="number"
              min="1"
              max="36"
              className="input"
              value={form.numParcelas}
              onChange={set('numParcelas')}
            />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Dia venc. (1-28)</label>
            <input
              type="number"
              min="1"
              max="28"
              className="input"
              value={form.diaVencimento}
              onChange={set('diaVencimento')}
            />
          </div>
        </div>

        <div>
          <label className="label-uppercase block mb-2">SLA do onboarding (dias)</label>
          <input
            type="number"
            min="1"
            className="input"
            value={form.slaDias}
            onChange={set('slaDias')}
          />
        </div>

        {/* Preview da cascata */}
        <div className="border border-border rounded-card p-4 bg-surface-2">
          <div className="label-uppercase mb-2">Ao confirmar, será criado</div>
          <ul className="space-y-1.5 text-[12px]">
            <CascataItem>
              Deal marcado como <strong>ganho</strong> — {form.titulo || '(sem título)'}
            </CascataItem>
            <CascataItem>
              Projeto <strong>{form.produto} — {form.cliente || '...'}</strong> com status ativo
            </CascataItem>
            <CascataItem>
              Onboarding com <strong>7 etapas padrão</strong> · SLA {form.slaDias} dias
            </CascataItem>
            <CascataItem>
              Contrato no valor de <strong>{fmtBRL(form.valor)}</strong>
            </CascataItem>
            <CascataItem>
              <strong>{form.numParcelas}</strong> parcela(s) mensal(is) de{' '}
              <strong>{fmtBRL(valorParcela)}</strong> no dia {form.diaVencimento}
            </CascataItem>
          </ul>
        </div>

        {error && (
          <div className="text-sm text-red border border-red/40 bg-red/10 rounded-input px-3 py-2">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={loading}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Executando automação…' : 'Confirmar fechamento'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function CascataItem({ children }) {
  return (
    <li className="flex items-start gap-2 text-white">
      <span className="text-green mt-0.5">✓</span>
      <span>{children}</span>
    </li>
  )
}
