import { useEffect, useMemo, useState } from 'react'
import Modal from './Modal.jsx'
import { supabase } from '../lib/supabase'
import { hojeISO } from '../lib/datas'

const CATEGORIAS_ENTRADA = ['Receita', 'Pessoal', 'Impostos', 'Outros']

// Alinhadas aos centros de custo (OPEX/CAPEX) do planejamento
const CATEGORIAS_SAIDA = [
  'Pessoal', 'Pró-labore', 'Marketing', 'Plataformas/Assinaturas',
  'Escritório/Utilidades', 'Contabilidade/Advocacia', 'Tecnologia',
  'Infraestrutura', 'Impostos', 'Distribuição de Lucros', 'Outros',
]

// Categorias que forçam AI Start + Caixa
const CATS_AISTART = ['Pró-labore', 'Distribuição de Lucros']

const FORMAS_PAGAMENTO = [
  { v: 'dinheiro_proprio', l: 'Dinheiro próprio' },
  { v: 'cartao_pessoal', l: 'Cartão pessoal' },
  { v: 'caixa', l: 'Caixa' },
]

const hoje = () => hojeISO()

// CRUD de movimentação financeira (entrada ou saída)
// Props: open, onClose, onSaved, movimentacao (opcional), tipoInicial ('entrada'|'saida'), socios[]
export default function MovimentacaoModal({
  open,
  onClose,
  onSaved,
  movimentacao,
  tipoInicial = 'saida',
  socios = [],
  categoriasSaida = [],
}) {
  const isEdit = Boolean(movimentacao?.id)

  const [form, setForm] = useState({
    tipo: 'saida',
    descricao: '',
    valor: '',
    data: hoje(),
    categoria: '',
    forma_pagamento: 'dinheiro_proprio',
    pago_por: '',
    status: 'recebido',
  })

  // Quando categoria muda para Pró-labore/Distribuição de Lucros, força AI Start + Caixa
  function handleCategoriaChange(e) {
    const cat = e.target.value
    if (CATS_AISTART.includes(cat)) {
      setForm(f => ({ ...f, categoria: cat, pago_por: 'aistart', forma_pagamento: 'caixa' }))
    } else {
      setForm(f => ({ ...f, categoria: cat }))
    }
  }

  // Quando pago_por muda para AI Start, força Caixa
  function handlePagoPorChange(e) {
    const val = e.target.value
    if (val === 'aistart') {
      setForm(f => ({ ...f, pago_por: val, forma_pagamento: 'caixa' }))
    } else {
      setForm(f => ({ ...f, pago_por: val }))
    }
  }
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const [audit, setAudit] = useState([])

  // Trilha de auditoria (alterações de valor/status desta movimentação)
  useEffect(() => {
    if (!open || !isEdit) {
      setAudit([])
      return
    }
    supabase
      .from('financeiro_auditoria')
      .select('campo, valor_anterior, valor_novo, created_at')
      .eq('movimentacao_id', movimentacao.id)
      .order('created_at', { ascending: false })
      .limit(20)
      .then(({ data }) => setAudit(data ?? []))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, movimentacao?.id])

  useEffect(() => {
    if (!open) return
    if (isEdit) {
      setForm({
        tipo: movimentacao.tipo ?? 'saida',
        descricao: movimentacao.descricao ?? '',
        valor: movimentacao.valor != null ? String(movimentacao.valor) : '',
        data: movimentacao.data ?? hoje(),
        categoria: movimentacao.categoria ?? '',
        forma_pagamento: movimentacao.forma_pagamento ?? 'dinheiro_proprio',
        // AI Start = pago_por null + forma 'caixa'; reconstituímos o sentinel ao editar
        pago_por: movimentacao.pago_por ?? (movimentacao.forma_pagamento === 'caixa' ? 'aistart' : ''),
        status: movimentacao.status ?? (movimentacao.tipo === 'saida' ? 'pago' : 'recebido'),
      })
    } else {
      setForm({
        tipo: tipoInicial,
        descricao: '',
        valor: '',
        data: hoje(),
        categoria: '',
        forma_pagamento: 'dinheiro_proprio',
        pago_por: socios[0]?.id ?? '',
        status: tipoInicial === 'saida' ? 'pago' : 'recebido',
      })
    }
    setError('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [movimentacao, open, tipoInicial])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const isSaida = form.tipo === 'saida'

  // Reembolso só quando é socio (não AI Start) pagando com dinheiro/cartão próprio
  const gerarReembolso =
    isSaida &&
    form.pago_por !== 'aistart' &&
    (form.forma_pagamento === 'dinheiro_proprio' || form.forma_pagamento === 'cartao_pessoal') &&
    form.pago_por

  const socioSelecionado = useMemo(
    () => socios.find((s) => s.id === form.pago_por),
    [socios, form.pago_por],
  )

  // Campos bloqueados quando categoria é Pró-labore/Distribuição ou pago por AI Start
  const pagoAiStart = form.pago_por === 'aistart'
  const catBloqueada = CATS_AISTART.includes(form.categoria)
  // Saída: categorias vêm da aba Orçamento (centros de custo) + especiais, p/ linkar Orçado×Realizado
  const categorias = isSaida
    ? [...new Set([...(categoriasSaida.length ? categoriasSaida : CATEGORIAS_SAIDA), 'Pró-labore', 'Impostos', 'Distribuição de Lucros', 'Outros'])]
    : CATEGORIAS_ENTRADA

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.descricao.trim()) {
      setError('Descrição é obrigatória.')
      return
    }
    if (!form.valor || Number(form.valor) <= 0) {
      setError('Valor deve ser maior que zero.')
      return
    }

    setSaving(true)
    setError('')
    try {
      const payload = {
        tipo: form.tipo,
        descricao: form.descricao.trim(),
        valor: Number(form.valor),
        data: form.data,
        categoria: form.categoria || null,
        forma_pagamento: isSaida ? form.forma_pagamento || null : null,
        // 'aistart' é sentinel de UI — no banco vira null (pago_por é UUID de sócio).
        // AI Start fica identificado por forma_pagamento = 'caixa' + pago_por null.
        pago_por: isSaida && form.pago_por && form.pago_por !== 'aistart' ? form.pago_por : null,
        // entrada: recebido/pendente/nao_recebido · saída: pago/pendente (a pagar)
        status: isSaida ? (form.status || 'pago') : (form.status || 'recebido'),
      }

      const q = isEdit
        ? supabase.from('movimentacoes').update(payload).eq('id', movimentacao.id).select().single()
        : supabase.from('movimentacoes').insert(payload).select().single()

      const { data, error: err } = await q
      if (err) throw new Error(err.message)

      onSaved?.(data)
      onClose?.()
    } catch (err) {
      setError(err.message || 'Erro ao salvar.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!isEdit) return
    if (!confirm('Excluir esta movimentação?')) return
    setDeleting(true)
    try {
      const { error: err } = await supabase
        .from('movimentacoes')
        .delete()
        .eq('id', movimentacao.id)
      if (err) throw new Error(err.message)
      onSaved?.({ ...movimentacao, _deleted: true })
      onClose?.()
    } catch (err) {
      setError(err.message)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Editar movimentação' : 'Nova movimentação'}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Toggle tipo */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setForm((f) => ({ ...f, tipo: 'entrada' }))}
            className={[
              'py-2.5 rounded-input border text-[13px] font-medium transition-colors',
              form.tipo === 'entrada'
                ? 'bg-green/15 border-green text-green'
                : 'bg-surface-2 border-border text-gray hover:text-white',
            ].join(' ')}
          >
            ↓ Entrada
          </button>
          <button
            type="button"
            onClick={() => setForm((f) => ({ ...f, tipo: 'saida' }))}
            className={[
              'py-2.5 rounded-input border text-[13px] font-medium transition-colors',
              form.tipo === 'saida'
                ? 'bg-red/15 border-red text-red'
                : 'bg-surface-2 border-border text-gray hover:text-white',
            ].join(' ')}
          >
            ↑ Saída
          </button>
        </div>

        <div>
          <label className="label-uppercase block mb-2">Descrição*</label>
          <input
            required
            className="input"
            value={form.descricao}
            onChange={set('descricao')}
            placeholder={isSaida ? 'Ex.: Assinatura ChatGPT Plus' : 'Ex.: Consultoria avulsa cliente X'}
          />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Valor (R$)*</label>
            <input
              required
              type="number"
              step="0.01"
              min="0"
              className="input"
              value={form.valor}
              onChange={set('valor')}
              placeholder="0,00"
            />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Data</label>
            <input type="date" className="input" value={form.data} onChange={set('data')} />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Categoria</label>
            <select className="input" value={form.categoria} onChange={handleCategoriaChange}>
              <option value="">— selecione —</option>
              {categorias.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Status da entrada */}
        {!isSaida && (
          <div>
            <label className="label-uppercase block mb-2">Status do recebimento</label>
            <select className="input" value={form.status} onChange={set('status')}>
              <option value="recebido">Recebido</option>
              <option value="pendente">Pendente</option>
              <option value="nao_recebido">Não recebido</option>
              <option value="calote">Calote (não entra em "a receber")</option>
            </select>
            <p className="text-[11px] text-gray mt-1">Só entradas <strong>recebidas</strong> contam na receita e no caixa.</p>
          </div>
        )}

        {/* Bloco de saída */}
        {isSaida && (
          <div className="border-t border-border pt-4 space-y-4">
            <div>
              <label className="label-uppercase block mb-2">Status do pagamento</label>
              <select className="input" value={form.status} onChange={set('status')}>
                <option value="pago">Pago</option>
                <option value="pendente">Pendente</option>
                <option value="nao_pago">Não pago</option>
              </select>
              <p className="text-[11px] text-gray mt-1">Saídas <strong>pendentes</strong> ou <strong>não pagas</strong> entram em "Contas a pagar" e não reduzem o caixa até serem pagas.</p>
            </div>
            <div className="label-uppercase">Quem pagou</div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-uppercase block mb-2">Forma de pagamento</label>
                <select
                  className="input"
                  value={form.forma_pagamento}
                  onChange={set('forma_pagamento')}
                  disabled={pagoAiStart || catBloqueada}
                  style={(pagoAiStart || catBloqueada) ? { opacity: 0.6, cursor: 'not-allowed' } : {}}
                >
                  {FORMAS_PAGAMENTO.map((f) => (
                    <option key={f.v} value={f.v}>
                      {f.l}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label-uppercase block mb-2">Pagante</label>
                <select
                  className="input"
                  value={form.pago_por}
                  onChange={handlePagoPorChange}
                  disabled={catBloqueada}
                  style={catBloqueada ? { opacity: 0.6, cursor: 'not-allowed' } : {}}
                >
                  <option value="">— selecione —</option>
                  <option value="aistart">Empresa (Caixa)</option>
                  {socios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nome}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {pagoAiStart && (
              <div className="text-[12px] p-3 rounded-input bg-blue/10 border border-blue/30 text-blue-light">
                ℹ Esta saída será registrada como despesa da empresa (Caixa). Não gera reembolso.
              </div>
            )}

            {gerarReembolso && (
              <div className="text-[12px] p-3 rounded-input bg-yellow/10 border border-yellow/30 text-yellow">
                ⚠ Esta saída vai gerar reembolso pendente de{' '}
                <strong>R$ {Number(form.valor || 0).toFixed(2).replace('.', ',')}</strong> para{' '}
                <strong>{socioSelecionado?.nome ?? 'o pagante selecionado'}</strong>.
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="text-sm text-red border border-red/40 bg-red/10 rounded-input px-3 py-2">
            {error}
          </div>
        )}

        {audit.length > 0 && (
          <div className="border-t border-border pt-3">
            <div className="label-uppercase mb-2">Histórico de alterações</div>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {audit.map((a, i) => (
                <div key={i} className="text-[11px] text-gray">
                  {new Date(a.created_at).toLocaleString('pt-BR')} · <strong className="text-text-primary">{a.campo}</strong>: {a.valor_anterior ?? '—'} → {a.valor_novo ?? '—'}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-2">
          <div>
            {isEdit && (
              <button
                type="button"
                className="text-sm text-red hover:underline"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? 'Excluindo…' : 'Excluir'}
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  )
}
