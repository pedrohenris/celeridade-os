// ─── Gerar o link de início do cliente ─────────────────────────────────
//
// Sai do CRM, cai no WhatsApp do cliente. Ele abre sem login, preenche e
// envia; aí o deal vira ganho e o onboarding abre sozinho.
//
// O link é UM por lead. Se já existe um aberto, este modal mostra aquele em
// vez de criar outro: dois links para o mesmo cliente significam dois
// onboardings quando os dois forem enviados.
//
// Por isso os passos da página são editáveis no link que já existe: para
// pedir o portfólio depois do kickoff, liga-se o passo no mesmo link e
// desliga-se o pagamento, em vez de gerar outro.

import { useCallback, useEffect, useMemo, useState } from 'react'
import Modal from './Modal.jsx'
import FichaDoCliente from './FichaDoCliente.jsx'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

const ETAPAS = [
  ['pagamento', 'Pagamento'],
  ['equipe', 'Organograma e horários'],
  ['portfolio', 'Portfólio de serviços'],
  ['kickoff', 'Janela do kickoff'],
]
const ETAPAS_PADRAO = ['pagamento', 'equipe', 'kickoff']

function EscolhaDeEtapas({ valor, onChange, disabled }) {
  const marcadas = Array.isArray(valor) && valor.length ? valor : ETAPAS_PADRAO
  function alternar(chave) {
    const novas = marcadas.includes(chave) ? marcadas.filter((e) => e !== chave) : [...marcadas, chave]
    if (!novas.length) return // página sem passo nenhum não existe
    onChange(ETAPAS.map(([k]) => k).filter((k) => novas.includes(k)))
  }
  return (
    <div className="flex flex-wrap gap-2">
      {ETAPAS.map(([k, rotulo]) => {
        const ativa = marcadas.includes(k)
        return (
          <label
            key={k}
            className={`inline-flex items-center gap-2 rounded-pill px-3 py-1.5 text-[12px] font-semibold cursor-pointer ${
              ativa ? 'text-blue' : 'text-gray'
            } ${disabled ? 'opacity-60 cursor-default' : ''}`}
            style={{
              background: ativa ? 'rgba(34,34,255,.06)' : '#F4F6FA',
              border: `1px solid ${ativa ? 'rgba(34,34,255,.35)' : '#E3E9F3'}`,
            }}
          >
            <input
              type="checkbox"
              className="w-3.5 h-3.5 accent-blue"
              checked={ativa}
              disabled={disabled}
              onChange={() => alternar(k)}
            />
            {rotulo}
          </label>
        )
      })}
    </div>
  )
}

const PAUTA_PADRAO = [
  'Qual processo entra primeiro, e por quê.',
  'Quem é o ponto focal do cliente, com autoridade para homologar entrega.',
  'Que sistemas e acessos nós precisamos para a fase de diagnóstico.',
  'Quem entra na squad do cliente e com quanto tempo por semana.',
  'O calendário das quatro primeiras semanas.',
]

/** "2026-09-17" → "Quinta 17/09" */
function rotuloDoDia(iso) {
  const d = new Date(`${iso}T12:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  return `${DIAS[d.getDay()]} ${dd}/${mm}`
}

export default function LinkInicioModal({ open, onClose, lead, deal }) {
  const { user, empresaId } = useAuth()

  const [carregando, setCarregando] = useState(true)
  const [existente, setExistente] = useState(null)
  const [anexosDoLink, setAnexosDoLink] = useState([])
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [copiado, setCopiado] = useState(false)

  const [form, setForm] = useState(null)
  const [dataNova, setDataNova] = useState('')

  const base = typeof window !== 'undefined' ? window.location.origin : ''
  const urlDe = useCallback((token) => `${base}/inicio/${token}`, [base])

  // ── ao abrir: procura link existente e monta os defaults ──
  useEffect(() => {
    if (!open || !lead) return
    let vivo = true
    setCarregando(true)
    setErro('')
    setCopiado(false)
    ;(async () => {
      const [{ data: links }, { data: empresa }] = await Promise.all([
        supabase.from('onboarding_links').select('*')
          .eq('lead_id', lead.id).neq('status', 'cancelado')
          .order('created_at', { ascending: false }).limit(1),
        empresaId
          ? supabase.from('empresas').select('nome,logo_url').eq('id', empresaId).maybeSingle()
          : Promise.resolve({ data: null }),
      ])
      if (!vivo) return

      const link = links?.[0] ?? null
      setExistente(link)
      if (link) {
        const { data: anexos } = await supabase.from('onboarding_anexos')
          .select('id,nome,path,mime,tamanho,categoria').eq('link_id', link.id).order('created_at')
        if (vivo) setAnexosDoLink(anexos ?? [])
      } else {
        setAnexosDoLink([])
      }

      const cliente = lead.empresa || lead.nome || ''
      setForm({
        cliente,
        titulo: 'Três coisas para começar',
        // Abertura e favorecido nascem vazios de propósito: texto genérico
        // preenchido sozinho é o que faz a página parecer modelo pronto.
        intro: '',
        marca_nome: empresa?.nome ?? '',
        marca_logo: empresa?.logo_url ?? '',
        valor_parcela: deal?.valor ? String(deal.valor) : '',
        parcelas_total: '3',
        valor_recorrente: '',
        checkout_url: '',
        pix_chave: '',
        pix_favorecido: '',
        janelas: [],
        pauta: PAUTA_PADRAO.join('\n'),
        etapas: ETAPAS_PADRAO,
      })
      setCarregando(false)
    })()
    return () => { vivo = false }
  }, [open, lead, deal, empresaId])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const totalPeriodo = useMemo(() => {
    const v = Number(form?.valor_parcela || 0)
    const n = Math.max(1, Number(form?.parcelas_total) || 1)
    return v * n
  }, [form?.valor_parcela, form?.parcelas_total])

  function adicionarData() {
    if (!dataNova) return
    const dia = rotuloDoDia(dataNova)
    setForm((f) => {
      const jaTem = new Set(f.janelas.map((j) => j.id))
      const novas = ['Manhã', 'Tarde']
        .map((periodo) => ({ id: `${dataNova}-${periodo === 'Manhã' ? 'm' : 't'}`, dia, periodo }))
        .filter((j) => !jaTem.has(j.id))
      return { ...f, janelas: [...f.janelas, ...novas] }
    })
    setDataNova('')
  }

  async function gerar() {
    if (!lead) return
    if (!form.cliente.trim()) { setErro('Informe o nome do cliente.'); return }
    setSalvando(true)
    setErro('')
    try {
      const { data, error } = await supabase.from('onboarding_links').insert({
        empresa_id: empresaId,
        lead_id: lead.id,
        deal_id: deal?.id ?? null,
        cliente: form.cliente.trim(),
        titulo: form.titulo.trim() || null,
        intro: form.intro.trim() || null,
        marca_nome: form.marca_nome.trim() || null,
        marca_logo: form.marca_logo.trim() || null,
        valor_parcela: form.valor_parcela ? Number(form.valor_parcela) : null,
        parcelas_total: Math.max(1, Number(form.parcelas_total) || 1),
        valor_recorrente: form.valor_recorrente ? Number(form.valor_recorrente) : null,
        checkout_url: form.checkout_url.trim() || null,
        pix_chave: form.pix_chave.trim() || null,
        pix_favorecido: form.pix_favorecido.trim() || null,
        janelas: form.janelas,
        pauta: form.pauta.split('\n').map((l) => l.trim()).filter(Boolean),
        etapas: form.etapas,
        created_by: user?.id ?? null,
      }).select().single()
      if (error) throw error
      setExistente(data)
    } catch (e) {
      setErro(e.message ?? 'Falha ao gerar o link.')
    } finally {
      setSalvando(false)
    }
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(urlDe(existente.token))
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2200)
    } catch { setErro('Copie o endereço da tela.') }
  }

  async function mudarEtapas(etapas) {
    const antes = existente.etapas
    setExistente((l) => ({ ...l, etapas }))
    const { error } = await supabase.from('onboarding_links').update({ etapas }).eq('id', existente.id)
    if (error) {
      setExistente((l) => ({ ...l, etapas: antes }))
      setErro('Não foi possível mudar os passos.')
    }
  }

  async function cancelarLink() {
    await supabase.from('onboarding_links').update({ status: 'cancelado' }).eq('id', existente.id)
    setExistente(null)
  }

  if (!lead) return null

  return (
    <Modal open={open} onClose={onClose} title="Link de início do cliente" size="xl">
      {carregando || !form ? (
        <p className="text-gray text-sm py-6">Carregando…</p>
      ) : existente ? (
        // ── link pronto ──
        <div className="space-y-4">
          <div className="p-3 rounded-input bg-blue/10 border border-blue/30 text-[12px]">
            <span className="text-blue font-medium">Cliente:</span>{' '}
            <span className="text-white">{existente.cliente}</span>
            <span className="text-gray">
              {' · '}
              {existente.status === 'enviado' ? 'já preenchido e enviado' : 'aguardando preenchimento'}
            </span>
          </div>

          <div>
            <label className="label-uppercase block mb-2">Endereço para mandar no WhatsApp</label>
            <div className="flex gap-2">
              <input className="input font-mono text-[13px]" readOnly value={urlDe(existente.token)} />
              <button type="button" className="btn-primary whitespace-nowrap" onClick={copiar}>
                {copiado ? 'Copiado' : 'Copiar'}
              </button>
            </div>
            <p className="text-gray text-[12px] mt-2">
              Qualquer pessoa com este endereço abre a página, sem login. Mande só para o cliente.
            </p>
          </div>

          <div>
            <label className="label-uppercase block mb-2">O que a página pede</label>
            <EscolhaDeEtapas
              valor={existente.etapas}
              disabled={existente.status === 'enviado'}
              onChange={mudarEtapas}
            />
            <p className="text-gray text-[12px] mt-2">
              {existente.status === 'enviado'
                ? 'O cliente já enviou, então a página está travada para edição.'
                : 'Muda na hora, no mesmo endereço. O cliente vê os passos marcados quando abrir.'}
            </p>
          </div>

          {erro && <p className="text-red text-[13px]">{erro}</p>}

          {existente.status === 'enviado' ? (
            <p className="text-[13px] text-green">
              {existente.onboarding_id
                ? 'O cliente já enviou. O deal virou ganho e o onboarding está aberto na aba Onboarding.'
                : 'O cliente já enviou. O deal só vira ganho quando houver organograma entregue e pagamento marcado.'}
            </p>
          ) : (
            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href={urlDe(existente.token)}
                target="_blank"
                rel="noreferrer"
                className="btn-secondary"
              >
                Abrir a página
              </a>
              <button type="button" className="text-sm text-red hover:underline" onClick={cancelarLink}>
                Cancelar este link e gerar outro
              </button>
            </div>
          )}

          <FichaDoCliente link={existente} anexos={anexosDoLink} />
        </div>
      ) : (
        // ── configurar e gerar ──
        <div className="space-y-4">
          <div className="p-3 rounded-input bg-blue/10 border border-blue/30 text-[12px]">
            <span className="text-blue font-medium">Lead:</span>{' '}
            <span className="text-white">{lead.nome}</span>
            {lead.empresa && <span className="text-gray"> · {lead.empresa}</span>}
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="label-uppercase block mb-2">Cliente*</label>
              <input className="input" value={form.cliente} onChange={set('cliente')} />
            </div>
            <div>
              <label className="label-uppercase block mb-2">Título da página</label>
              <input className="input" value={form.titulo} onChange={set('titulo')} />
            </div>
          </div>

          <div>
            <label className="label-uppercase block mb-2">O que a página pede</label>
            <EscolhaDeEtapas
              valor={form.etapas}
              onChange={(etapas) => setForm((f) => ({ ...f, etapas }))}
            />
          </div>

          <div>
            <label className="label-uppercase block mb-2">Abertura</label>
            <textarea className="input resize-y" rows={3} value={form.intro} onChange={set('intro')} />
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="label-uppercase block mb-2">Valor da parcela</label>
              <input className="input" inputMode="decimal" placeholder="2187"
                value={form.valor_parcela} onChange={set('valor_parcela')} />
            </div>
            <div>
              <label className="label-uppercase block mb-2">Nº de parcelas</label>
              <input className="input" inputMode="numeric"
                value={form.parcelas_total} onChange={set('parcelas_total')} />
            </div>
            <div>
              <label className="label-uppercase block mb-2">Mensalidade depois</label>
              <input className="input" inputMode="decimal" placeholder="4374"
                value={form.valor_recorrente} onChange={set('valor_recorrente')} />
            </div>
          </div>
          {totalPeriodo > 0 && (
            <p className="text-gray text-[12px] -mt-1">
              Período inicial:{' '}
              <span className="text-white font-semibold tabular-nums">
                {totalPeriodo.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </span>
            </p>
          )}

          <div>
            <label className="label-uppercase block mb-2">Link de checkout do banco</label>
            <input className="input" placeholder="https://checkout.nubank.com.br/…"
              value={form.checkout_url} onChange={set('checkout_url')} />
            <p className="text-gray text-[12px] mt-1.5">
              Quando preenchido, vira o botão principal de pagamento e a chave PIX aparece como alternativa.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="label-uppercase block mb-2">Chave PIX</label>
              <input className="input" placeholder="CNPJ, e-mail ou telefone"
                value={form.pix_chave} onChange={set('pix_chave')} />
            </div>
            <div>
              <label className="label-uppercase block mb-2">Favorecido</label>
              <input className="input" value={form.pix_favorecido} onChange={set('pix_favorecido')} />
            </div>
          </div>

          <div>
            <label className="label-uppercase block mb-2">Janelas do kickoff</label>
            <div className="flex gap-2">
              <input type="date" className="input" value={dataNova} onChange={(e) => setDataNova(e.target.value)} />
              <button type="button" className="btn-secondary whitespace-nowrap" onClick={adicionarData}>
                Adicionar dia
              </button>
            </div>
            {form.janelas.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {form.janelas.map((j) => (
                  <span key={j.id}
                    className="inline-flex items-center gap-2 rounded-pill px-3 py-1.5 text-[12px] font-semibold text-white"
                    style={{ background: '#F4F6FA', border: '1px solid #E3E9F3' }}
                  >
                    {j.dia} · {j.periodo}
                    <button type="button" aria-label={`Remover ${j.dia} ${j.periodo}`}
                      className="text-gray hover:text-red"
                      onClick={() => setForm((f) => ({ ...f, janelas: f.janelas.filter((x) => x.id !== j.id) }))}
                    >×</button>
                  </span>
                ))}
              </div>
            )}
            <p className="text-gray text-[12px] mt-2">
              Cada dia entra como manhã e tarde. Remova as janelas que não servirem.
            </p>
          </div>

          <div>
            <label className="label-uppercase block mb-2">Pauta do kickoff (uma por linha)</label>
            <textarea className="input resize-y font-mono text-[12px]" rows={5}
              value={form.pauta} onChange={set('pauta')} />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="label-uppercase block mb-2">Marca que assina</label>
              <input className="input" value={form.marca_nome} onChange={set('marca_nome')} />
            </div>
            <div>
              <label className="label-uppercase block mb-2">Logo (endereço)</label>
              <input className="input" placeholder="/aistart.png"
                value={form.marca_logo} onChange={set('marca_logo')} />
            </div>
          </div>

          {erro && <p className="text-red text-[13px]">{erro}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
            <button type="button" className="btn-primary" disabled={salvando} onClick={gerar}>
              {salvando ? 'Gerando…' : 'Gerar link'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}
