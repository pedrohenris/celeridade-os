/**
 * StripePanel.jsx — aba Stripe dentro do Financeiro.
 * Cobrança avulsa (Growth Tech) e assinaturas (Celeridade OS) no mesmo lugar.
 */
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { fmtBRL, fmtDataCurta as fmtData } from '../lib/formatters'
import { toast } from '../lib/toast'
import Modal from './Modal.jsx'
import { IcGear, IcWallet } from './ui/UiIcons.jsx'
import { stripeStatus, stripeSalvarConfig, stripeCobrar, calcularMRR } from '../lib/stripe.js'

const WEBHOOK_EVENTOS = [
  'checkout.session.completed',
  'invoice.paid',
  'invoice.payment_failed',
  'charge.refunded',
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
]

const STATUS_ASSINATURA = {
  active:   { label: 'Ativa',       cor: 'bg-green/15 text-green' },
  trialing: { label: 'Teste',       cor: 'bg-blue-light/15 text-blue-light' },
  past_due: { label: 'Em atraso',   cor: 'bg-yellow/15 text-yellow' },
  unpaid:   { label: 'Não paga',    cor: 'bg-red/15 text-red' },
  canceled: { label: 'Cancelada',   cor: 'bg-surface-2 text-gray' },
}

const STATUS_PAGAMENTO = {
  pago:        'bg-green/15 text-green',
  reembolsado: 'bg-red/15 text-red',
  falhou:      'bg-red/15 text-red',
}

export default function StripePanel() {
  const { isAdmin, isSocio } = useAuth()
  const podeConfig = isAdmin || isSocio

  const [pagamentos, setPagamentos] = useState([])
  const [assinaturas, setAssinaturas] = useState([])
  const [loading, setLoading] = useState(true)
  const [info, setInfo] = useState(null)
  const [aba, setAba] = useState('pagamentos')
  const [configOpen, setConfigOpen] = useState(false)
  const [cobrarOpen, setCobrarOpen] = useState(false)

  useEffect(() => { carregar() }, [])

  async function carregar() {
    setLoading(true)
    const [p, a] = await Promise.all([
      supabase.from('stripe_pagamentos').select('*').order('pago_em', { ascending: false }).limit(200),
      supabase.from('stripe_assinaturas').select('*').order('created_at', { ascending: false }),
    ])
    setPagamentos(p.data ?? [])
    setAssinaturas(a.data ?? [])
    setLoading(false)
    if (podeConfig) {
      try { setInfo(await stripeStatus()) } catch { /* sem config ainda */ }
    }
  }

  const conectado = info?.status?.STRIPE_SECRET_KEY && info?.status?.STRIPE_WEBHOOK_SECRET
  const mrr = useMemo(() => calcularMRR(assinaturas), [assinaturas])
  const ativas = assinaturas.filter(a => ['active', 'trialing'].includes(a.status)).length

  const recebidoMes = useMemo(() => {
    const inicio = new Date(); inicio.setDate(1); inicio.setHours(0, 0, 0, 0)
    return pagamentos
      .filter(p => p.status === 'pago' && p.pago_em && new Date(p.pago_em) >= inicio)
      .reduce((s, p) => s + Number(p.valor || 0), 0)
  }, [pagamentos])

  const taxasMes = useMemo(() => {
    const inicio = new Date(); inicio.setDate(1); inicio.setHours(0, 0, 0, 0)
    return pagamentos
      .filter(p => p.status === 'pago' && p.pago_em && new Date(p.pago_em) >= inicio)
      .reduce((s, p) => s + Number(p.taxa || 0), 0)
  }, [pagamentos])

  return (
    <div className="space-y-4">
      {/* ---------------------------------------------------- barra de status */}
      <div className={`card ${conectado ? 'glass-verde' : ''} p-4 flex flex-wrap items-center gap-3`}>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: conectado ? '#0FA968' : '#CBD5E1' }} />
          <span className="text-[13px] font-semibold">
            Stripe {conectado ? 'conectado' : 'não configurado'}
          </span>
          {info?.conta?.modo === 'teste' && (
            <span className="badge text-[11px] bg-yellow/15 text-yellow">modo teste</span>
          )}
          {info?.conta?.modo === 'live' && (
            <span className="badge text-[11px] bg-green/15 text-green">produção</span>
          )}
        </div>
        {info?.empresaNome && (
          <div className="text-[12px] text-gray">receita entra em <b>{info.empresaNome}</b></div>
        )}
        <div className="flex-1" />
        {podeConfig && (
          <>
            <button className="btn-secondary text-[12px] px-3 py-2 inline-flex items-center gap-1.5"
                    onClick={() => setConfigOpen(true)}>
              <IcGear width={13} height={13} /> Configurar
            </button>
            <button className="btn-primary text-[12px] px-3 py-2 inline-flex items-center gap-1.5"
                    onClick={() => setCobrarOpen(true)} disabled={!conectado}>
              <IcWallet width={13} height={13} /> Gerar cobrança
            </button>
          </>
        )}
      </div>

      {/* Aviso: modo teste engana, porque tudo funciona e nada é dinheiro. */}
      {conectado && info?.conta?.modo === 'teste' && (
        <div className="card glass-ambar p-4">
          <div className="text-[13px] font-semibold text-yellow mb-1">A chave é de teste</div>
          <p className="text-[12px] text-gray">
            Os links vão funcionar e os lançamentos vão aparecer no Financeiro, mas nenhum
            dinheiro é cobrado de verdade. Para vender, troque pela chave <code>sk_live_</code>.
          </p>
        </div>
      )}

      {podeConfig && !conectado && (
        <div className="card glass-ambar p-4">
          <div className="text-[13px] font-semibold text-yellow mb-1">Falta configurar</div>
          <p className="text-[12px] text-gray">
            Cole a chave secreta e o secret do webhook em <b>Configurar</b>, e aponte
            o webhook do Stripe para a URL que aparece lá.
          </p>
        </div>
      )}

      {/* ---------------------------------------------------------- números */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Indicador titulo="MRR" valor={fmtBRL(mrr)} nota={`${ativas} assinatura(s) ativa(s)`} cor="#2222FF" />
        <Indicador titulo="Recebido no mês" valor={fmtBRL(recebidoMes)} nota="bruto, antes da taxa" cor="#0FA968" />
        <Indicador titulo="Taxas do mês" valor={fmtBRL(taxasMes)} nota="lançadas como despesa" cor="#E9385C" />
        <Indicador titulo="Líquido no mês" valor={fmtBRL(recebidoMes - taxasMes)} nota="o que sobra" cor="#E0A100" />
      </div>

      {/* ------------------------------------------------------------- abas */}
      <div className="flex items-center gap-2">
        <Pill label={`Pagamentos (${pagamentos.length})`} ativo={aba === 'pagamentos'} onClick={() => setAba('pagamentos')} />
        <Pill label={`Assinaturas (${assinaturas.length})`} ativo={aba === 'assinaturas'} onClick={() => setAba('assinaturas')} />
      </div>

      {aba === 'pagamentos'
        ? <TabelaPagamentos linhas={pagamentos} loading={loading} />
        : <TabelaAssinaturas linhas={assinaturas} loading={loading} />}

      <ConfigModal open={configOpen} onClose={() => setConfigOpen(false)} info={info} onSaved={carregar} />
      <CobrarModal open={cobrarOpen} onClose={() => setCobrarOpen(false)} />
    </div>
  )
}

/* ------------------------------------------------------------------ pedaços */

function Indicador({ titulo, valor, nota, cor }) {
  return (
    <div className="card p-4">
      <div className="label-uppercase mb-1.5">{titulo}</div>
      <div className="text-[22px] font-bold leading-none" style={{ color: cor }}>{valor}</div>
      <div className="text-[11px] text-gray mt-1.5">{nota}</div>
    </div>
  )
}

function Pill({ label, ativo, onClick }) {
  return (
    <button onClick={onClick}
            className={`text-[12px] px-3 py-1.5 rounded-full transition ${ativo ? 'btn-primary' : 'btn-secondary'}`}>
      {label}
    </button>
  )
}

function Vazio({ colSpan, texto, dica }) {
  return (
    <tr><td colSpan={colSpan} className="px-4 py-10 text-center text-gray">
      {texto}<br /><span className="text-[12px]">{dica}</span>
    </td></tr>
  )
}

function TabelaPagamentos({ linhas, loading }) {
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-[13px] min-w-[720px]">
          <thead className="bg-surface-2 text-gray">
            <tr>
              <th className="text-left px-4 py-2.5 label-uppercase font-normal">Data</th>
              <th className="text-left px-4 py-2.5 label-uppercase font-normal">Descrição</th>
              <th className="text-left px-4 py-2.5 label-uppercase font-normal">Origem</th>
              <th className="text-center px-4 py-2.5 label-uppercase font-normal">Status</th>
              <th className="text-right px-4 py-2.5 label-uppercase font-normal">Taxa</th>
              <th className="text-right px-4 py-2.5 label-uppercase font-normal">Valor</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="6" className="px-4 py-8 text-center text-gray">Carregando…</td></tr>
            ) : linhas.length === 0 ? (
              <Vazio colSpan="6" texto="Nenhum pagamento pelo Stripe ainda."
                     dica="Gere uma cobrança ou espere a primeira venda cair." />
            ) : linhas.map(p => (
              <tr key={p.id} className="border-t border-border hover:bg-surface-2/50">
                <td className="px-4 py-3 text-gray">{p.pago_em ? fmtData(p.pago_em) : '—'}</td>
                <td className="px-4 py-3">
                  <div className="text-white">{p.descricao ?? '—'}</div>
                  {p.parcela && <div className="text-[11px] text-gray">parcela {p.parcela}</div>}
                </td>
                <td className="px-4 py-3 text-gray">{p.origem === 'assinatura' ? 'Assinatura' : 'Avulso'}</td>
                <td className="px-4 py-3 text-center">
                  <span className={`badge text-[11px] ${STATUS_PAGAMENTO[p.status] ?? 'bg-surface-2 text-gray'}`}>
                    {p.status ?? '—'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right text-gray">{p.taxa != null ? fmtBRL(p.taxa) : '—'}</td>
                <td className="px-4 py-3 text-right font-semibold">{fmtBRL(p.valor)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function TabelaAssinaturas({ linhas, loading }) {
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-[13px] min-w-[680px]">
          <thead className="bg-surface-2 text-gray">
            <tr>
              <th className="text-left px-4 py-2.5 label-uppercase font-normal">Plano</th>
              <th className="text-center px-4 py-2.5 label-uppercase font-normal">Status</th>
              <th className="text-left px-4 py-2.5 label-uppercase font-normal">Renova em</th>
              <th className="text-right px-4 py-2.5 label-uppercase font-normal">Valor</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="4" className="px-4 py-8 text-center text-gray">Carregando…</td></tr>
            ) : linhas.length === 0 ? (
              <Vazio colSpan="4" texto="Nenhum assinante do Celeridade ainda."
                     dica="A primeira assinatura aparece aqui sozinha quando o cliente pagar." />
            ) : linhas.map(a => {
              const st = STATUS_ASSINATURA[a.status] ?? { label: a.status ?? '—', cor: 'bg-surface-2 text-gray' }
              return (
                <tr key={a.id} className="border-t border-border hover:bg-surface-2/50">
                  <td className="px-4 py-3">
                    <div className="text-white">{a.produto_nome ?? 'Celeridade OS'}</div>
                    <div className="text-[11px] text-gray">{a.intervalo === 'year' ? 'anual' : 'mensal'}</div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`badge text-[11px] ${st.cor}`}>{st.label}</span>
                    {a.cancela_no_fim && <div className="text-[10px] text-yellow mt-1">cancela no fim do período</div>}
                  </td>
                  <td className="px-4 py-3 text-gray">{a.periodo_fim ? fmtData(a.periodo_fim) : '—'}</td>
                  <td className="px-4 py-3 text-right font-semibold">{fmtBRL(a.valor)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------- modais */

function ConfigModal({ open, onClose, info, onSaved }) {
  const [form, setForm] = useState({ secret_key: '', webhook_secret: '' })
  const [salvando, setSalvando] = useState(false)
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))
  const url = info?.webhookUrl ?? 'https://ibtxxduwighraaqahagn.supabase.co/functions/v1/stripe-webhook'

  async function salvar() {
    setSalvando(true)
    try {
      const payload = {}
      if (form.secret_key) payload.secret_key = form.secret_key.trim()
      if (form.webhook_secret) payload.webhook_secret = form.webhook_secret.trim()
      if (!Object.keys(payload).length) { toast.error('Preencha ao menos um campo.'); return }
      await stripeSalvarConfig(payload)
      toast.success('Credenciais do Stripe salvas no servidor.')
      setForm({ secret_key: '', webhook_secret: '' })
      onSaved?.(); onClose?.()
    } catch (e) { toast.error(e.message) }
    finally { setSalvando(false) }
  }

  const tem = (k) => info?.status?.[k]

  return (
    <Modal open={open} onClose={onClose} title="Configurar Stripe" size="lg">
      <div className="space-y-4">
        <p className="text-[12px] text-gray">
          As chaves ficam <b>só no servidor</b>, nunca no navegador. Deixe em branco
          para manter o valor atual.
        </p>

        <div className="field">
          <label className="label-uppercase block mb-2">
            Chave secreta {tem('STRIPE_SECRET_KEY') && <span className="text-green">✓ configurada</span>}
          </label>
          <input className="input" type="password" value={form.secret_key} onChange={set('secret_key')}
                 placeholder="sk_live_… (Stripe → Desenvolvedores → Chaves de API)" />
          <p className="text-[10px] text-gray mt-1.5">
            É a <b>secreta</b>, não a publicável. A publicável começa com <code>pk_</code> e não serve aqui.
          </p>
        </div>

        <div className="field">
          <label className="label-uppercase block mb-2">
            Secret do webhook {tem('STRIPE_WEBHOOK_SECRET') && <span className="text-green">✓ configurado</span>}
          </label>
          <input className="input" type="password" value={form.webhook_secret} onChange={set('webhook_secret')}
                 placeholder="whsec_… (aparece ao criar o endpoint)" />
        </div>

        <div className="p-3" style={{ background: '#F4F6FA', border: '1px solid #E3E9F3', borderRadius: 14 }}>
          <div className="label-uppercase mb-1.5">URL do webhook (cole no painel do Stripe)</div>
          <div className="flex items-center gap-2">
            <code className="text-[11px] text-blue-light flex-1 break-all">{url}</code>
            <button type="button" className="btn-secondary text-[11px] px-2 py-1 shrink-0"
                    onClick={() => { navigator.clipboard.writeText(url); toast.success('URL copiada') }}>
              Copiar
            </button>
          </div>
          <div className="label-uppercase mt-3 mb-1.5">Eventos para marcar no endpoint</div>
          <div className="flex flex-wrap gap-1.5">
            {WEBHOOK_EVENTOS.map(e => (
              <code key={e} className="text-[10px] px-1.5 py-0.5 rounded bg-white border border-border text-gray">{e}</code>
            ))}
          </div>
          <button type="button" className="btn-secondary text-[11px] px-2 py-1 mt-2"
                  onClick={() => { navigator.clipboard.writeText(WEBHOOK_EVENTOS.join('\n')); toast.success('Eventos copiados') }}>
            Copiar lista
          </button>
        </div>

        <div className="flex gap-2 justify-end">
          <button className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={salvar} disabled={salvando}>
            {salvando ? 'Validando com o Stripe…' : 'Salvar credenciais'}
          </button>
        </div>
      </div>
    </Modal>
  )
}

function CobrarModal({ open, onClose }) {
  const [modo, setModo] = useState('avulso')
  const [form, setForm] = useState({ valor: '', descricao: '', email: '', parcela: '', price_id: '' })
  const [deals, setDeals] = useState([])
  const [dealId, setDealId] = useState('')
  const [gerando, setGerando] = useState(false)
  const [link, setLink] = useState(null)
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))

  useEffect(() => {
    if (!open) return
    setLink(null)
    supabase.from('deals').select('id, titulo, valor, status, produto, leads(nome, email)')
      .neq('status', 'perdido').order('created_at', { ascending: false }).limit(50)
      .then(({ data }) => setDeals(data ?? []))
  }, [open])

  function escolherDeal(id) {
    setDealId(id)
    const d = deals.find(x => x.id === id)
    if (!d) return
    setForm(f => ({
      ...f,
      descricao: d.produto || d.titulo || f.descricao,
      email: d.leads?.email || f.email,
      // Growth Tech é vendido em duas parcelas: metade agora, metade na entrega.
      valor: d.valor ? String(Number(d.valor) / 2) : f.valor,
    }))
  }

  async function gerar() {
    setGerando(true)
    try {
      const r = await stripeCobrar(modo === 'assinatura'
        ? { modo: 'assinatura', price_id: form.price_id.trim(), email: form.email.trim() }
        : {
            modo: 'avulso',
            valor: Number(String(form.valor).replace(',', '.')),
            descricao: form.descricao.trim(),
            email: form.email.trim(),
            deal_id: dealId || null,
            parcela: form.parcela || null,
          })
      setLink(r)
      toast.success('Link gerado.')
    } catch (e) { toast.error(e.message) }
    finally { setGerando(false) }
  }

  return (
    <Modal open={open} onClose={onClose} title="Gerar cobrança" size="lg">
      <div className="space-y-4">
        <div className="flex gap-2">
          <Pill label="Avulso (Growth Tech)" ativo={modo === 'avulso'} onClick={() => setModo('avulso')} />
          <Pill label="Assinatura (Celeridade)" ativo={modo === 'assinatura'} onClick={() => setModo('assinatura')} />
        </div>

        {modo === 'avulso' ? (
          <>
            <div className="field">
              <label className="label-uppercase block mb-2">Deal (opcional, liga o pagamento à venda)</label>
              <select className="input" value={dealId} onChange={e => escolherDeal(e.target.value)}>
                <option value="">— sem deal —</option>
                {deals.map(d => (
                  <option key={d.id} value={d.id}>
                    {d.titulo} {d.valor ? `· ${fmtBRL(d.valor)}` : ''} {d.leads?.nome ? `· ${d.leads.nome}` : ''}
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-gray mt-1.5">
                Ao escolher, o valor já vem pela metade — o padrão das duas parcelas do Growth Tech.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="field">
                <label className="label-uppercase block mb-2">Valor (R$)</label>
                <input className="input" value={form.valor} onChange={set('valor')} placeholder="6850" />
              </div>
              <div className="field">
                <label className="label-uppercase block mb-2">Parcela</label>
                <select className="input" value={form.parcela} onChange={set('parcela')}>
                  <option value="">—</option>
                  <option value="1">1 — reserva da vaga na agenda</option>
                  <option value="2">2 — na entrega concluída</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label className="label-uppercase block mb-2">Descrição (o cliente vê isso)</label>
              <input className="input" value={form.descricao} onChange={set('descricao')}
                     placeholder="Growth Tech — diagnóstico e implantação" />
            </div>
          </>
        ) : (
          <div className="field">
            <label className="label-uppercase block mb-2">Price ID do plano</label>
            <input className="input" value={form.price_id} onChange={set('price_id')} placeholder="price_…" />
            <p className="text-[10px] text-gray mt-1.5">
              No Stripe: Produtos → o preço recorrente → o id começa com <code>price_</code>.
            </p>
          </div>
        )}

        <div className="field">
          <label className="label-uppercase block mb-2">E-mail do cliente (opcional)</label>
          <input className="input" value={form.email} onChange={set('email')} placeholder="cliente@empresa.com.br" />
        </div>

        {link && (
          <div className="p-3" style={{ background: '#F4F6FA', border: '1px solid #E3E9F3', borderRadius: 14 }}>
            <div className="label-uppercase mb-1.5">
              Link de pagamento {link.modo === 'teste' && <span className="text-yellow">· modo teste, não cobra de verdade</span>}
            </div>
            <div className="flex items-center gap-2">
              <code className="text-[11px] text-blue-light flex-1 break-all">{link.url}</code>
              <button type="button" className="btn-primary text-[11px] px-2 py-1 shrink-0"
                      onClick={() => { navigator.clipboard.writeText(link.url); toast.success('Link copiado') }}>
                Copiar
              </button>
            </div>
            {link.expira_em && (
              <p className="text-[10px] text-gray mt-2">Expira em {fmtData(link.expira_em)}.</p>
            )}
          </div>
        )}

        <div className="flex gap-2 justify-end">
          <button className="btn-secondary" onClick={onClose}>Fechar</button>
          <button className="btn-primary" onClick={gerar} disabled={gerando}>
            {gerando ? 'Gerando…' : link ? 'Gerar outro' : 'Gerar link'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
