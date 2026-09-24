import { useEffect, useRef, useState } from 'react'
import Modal from './Modal.jsx'
import ConfirmModal from './ConfirmModal.jsx'
import AgendarFollowupModal from './AgendarFollowupModal.jsx'
import LeadTimeline from './LeadTimeline.jsx'
import RegistrarToque from './RegistrarToque.jsx'
import ComentarioThread from './ComentarioThread.jsx'
import WhatsAppChat from './WhatsAppChat.jsx'
import LeadAnexos from './LeadAnexos.jsx'
import { IcChat } from './whatsapp/WaIcons.jsx'
import { IcClipboard, IcCalendar, IcComment, IcMail, IcUpload } from './ui/UiIcons.jsx'
import LeadEmail from './LeadEmail.jsx'
import IAVendasPanel from './IAVendasPanel.jsx'
import CadenciaModal from './CadenciaModal.jsx'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import LinkInicioModal from './LinkInicioModal.jsx'
import { calcLeadScore, scoreColor, scoreLabel, formatWhatsAppUrl, registrarAtividade } from '../lib/leadScore.js'
import { hojeISO } from '../lib/datas'
import { opcoesDeStatus } from '../lib/statusLead.js'

// As opções de status vêm das etapas do pipeline ativo (lib/statusLead.js).
// Lista fixa aqui era o que oferecia "novo" no Pós-perda e sumia com o lead.

// Hoje só vendemos Growth Tech. (Valores legados de deals antigos continuam
// aparecendo ao editar, mas não são oferecidos para novos.)
const PRODUTOS = ['Growth Tech']

// Modal de criação/edição de lead + upsert do deal associado
// Campos do formulário que viram coluna do lead, e como cada um é gravado.
// Existe para o save conseguir mandar SÓ o que mudou: enviar o cadastro
// inteiro fazia o formulário regravar valores que já estavam velhos na tela.
const CAMPOS_LEAD = {
  nome:        (v) => v,
  empresa:     (v) => v || null,
  email:       (v) => v || null,
  telefone:    (v) => v || null,
  telefone2:   (v) => v || null,
  whatsapp:    (v) => v || null,
  website:     (v) => v || null,
  instagram:   (v) => v || null,
  linkedin:    (v) => v || null,
  origem:      (v) => v || null,
  canal_id:    (v) => v || null,
  temperatura: (v) => v,
  status:      (v) => v,
}

/** O título que o sistema geraria sozinho para um deal. */
const tituloAutomatico = (produto, empresa, nome) => `${produto || 'Interesse'} — ${empresa || nome}`

// Props: open, onClose, onSaved, lead (opcional), deal (opcional), initialOwner (UUID), pipeline (string)
export default function LeadModal({ open, onClose, onSaved, lead, deal, initialOwner, initialTab, initialStatus, pipeline = 'Principal', colunas, vendedores = [], onFecharDeal, onPerderDeal, onLixeira }) {
  const isEdit = Boolean(lead?.id)
  const { user, isAdmin, isSocio, isDiretora } = useAuth()
  const [linkInicioOpen, setLinkInicioOpen] = useState(false)
  const STATUS_OPCOES = opcoesDeStatus(colunas)
  // 'novo' só existe no pipeline Principal. Em Pós-perda a primeira etapa é
  // "Na geladeira", e um form nascendo com 'novo' salvava um status que nenhuma
  // coluna daquele funil reconhece — o lead sumia do board.
  const statusPadrao = STATUS_OPCOES[0]?.v ?? 'novo'
  const podeAtribuir = isAdmin || isSocio || isDiretora
  const [activeTab, setActiveTab] = useState('dados') // 'dados' | 'atividades' | 'comentarios'
  const [cadenciaOpen, setCadenciaOpen] = useState(false)

  // Score calculado a partir do lead atual
  const score = isEdit ? calcLeadScore(lead, deal) : null
  const scoreCol = score !== null ? scoreColor(score) : null

  // Retrato do formulário como ele foi CARREGADO. O save compara contra isto
  // para descobrir o que o usuário realmente mexeu.
  const carregado = useRef(null)

  const [form, setForm] = useState({
    nome: '',
    empresa: '',
    email: '',
    telefone: '',
    telefone2: '',
    whatsapp: '',
    website: '',
    instagram: '',
    linkedin: '',
    origem: '',
    canal_id: '',
    temperatura: 'frio',
    status: '',   // preenchido no efeito, quando as etapas do pipeline são conhecidas
    produto: '',
    valor: '',
    owner_id: '',
  })
  // Canais ativos para o seletor. Sem canal, a conversão por origem fica cega —
  // foi o que impediu de enxergar que 450 leads de lista fria deram 1 deal.
  const [canais, setCanais] = useState([])
  useEffect(() => {
    supabase.from('canais_aquisicao').select('id,nome,emoji').eq('ativo', true)
      .order('ordem').order('nome')
      .then(({ data }) => setCanais(data ?? []))
  }, [])

  const [saving, setSaving] = useState(false)
  const [timelineKey, setTimelineKey] = useState(0) // recarrega a timeline ao registrar um toque
  const [deleting, setDeleting] = useState(false)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [error, setError] = useState('')
  const [followupOpen, setFollowupOpen] = useState(false)
  const [followups, setFollowups] = useState([])
  const [profiles, setProfiles] = useState([])

  useEffect(() => {
    if (isEdit) {
      const inicial = {
        nome: lead.nome ?? '',
        empresa: lead.empresa ?? '',
        email: lead.email ?? '',
        telefone: lead.telefone ?? '',
        telefone2: lead.telefone2 ?? '',
        whatsapp: lead.whatsapp ?? '',
        website: lead.website ?? '',
        instagram: lead.instagram ?? '',
        linkedin: lead.linkedin ?? '',
        origem: lead.origem ?? '',
        canal_id: lead.canal_id ?? '',
        temperatura: lead.temperatura ?? 'frio',
        status: lead.status ?? statusPadrao,
        produto: deal?.produto ?? '',
        valor: deal?.valor != null ? String(deal.valor) : '',
        owner_id: lead.owner_id ?? '',
      }
      carregado.current = inicial
      setForm(inicial)
    } else {
      carregado.current = null
      setForm({
        nome: '',
        empresa: '',
        email: '',
        telefone: '',
        telefone2: '',
        whatsapp: '',
        website: '',
        instagram: '',
        linkedin: '',
        origem: '',
        canal_id: '',
        temperatura: 'frio',
        status: initialStatus ?? statusPadrao,
        produto: '',
        valor: '',
        owner_id: initialOwner ?? '',
      })
    }
    setError('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lead, deal, open])

  // Abre na aba pedida (ex.: clicar no botão WhatsApp do card → aba de chat)
  useEffect(() => {
    if (open) setActiveTab(isEdit && initialTab ? initialTab : 'dados')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialTab])

  // Carrega follow-ups do lead quando edita
  useEffect(() => {
    if (!isEdit || !open) return
    let cancel = false
    ;(async () => {
      const [t, p] = await Promise.all([
        supabase.from('tasks').select('*').eq('lead_id', lead.id).eq('tipo', 'crm_followup').order('data_vencimento', { ascending: true }),
        // `ativo` filtrado aqui: esta lista é o fallback do seletor de dono do
        // lead (assignList) quando `vendedores` vem vazio, e sem o filtro os
        // ex-SDRs voltavam a aparecer como opção de atribuição.
        supabase.from('profiles').select('id, nome, email').eq('ativo', true).order('nome'),
      ])
      if (cancel) return
      setFollowups(t.data ?? [])
      setProfiles(p.data ?? [])
    })()
    return () => { cancel = true }
  }, [lead, isEdit, open])

  async function toggleFollowup(fup) {
    const novoStatus = fup.status === 'concluido' ? 'pendente' : 'concluido'
    setFollowups(prev => prev.map(f => f.id === fup.id ? { ...f, status: novoStatus } : f))
    await supabase.from('tasks')
      .update({ status: novoStatus, data_conclusao: novoStatus === 'concluido' ? new Date().toISOString() : null })
      .eq('id', fup.id)
  }

  function onFollowupSaved(novo) {
    setFollowups(prev => [...prev, novo].sort((a, b) =>
      (a.data_vencimento ?? '').localeCompare(b.data_vencimento ?? '')
    ))
  }

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function handleSubmit(e) {
    e.preventDefault()

    // Fechar/perder um deal NÃO é um simples update de status: dispara a automação
    // em cascata (projeto + onboarding + contrato + parcelas). Por isso, marcar
    // "Fechado"/"Perdido" no status aqui abre o fluxo correto em vez de gravar só o status.
    if (isEdit && form.status === 'fechado' && lead?.status !== 'fechado' && onFecharDeal) {
      onFecharDeal(lead)
      return
    }
    if (isEdit && form.status === 'perdido' && lead?.status !== 'perdido' && onPerderDeal) {
      onPerderDeal(lead)
      return
    }

    setSaving(true)
    setError('')

    try {
      // 1. Upsert do lead.
      // Na EDIÇÃO só vai o que mudou. Mandar o cadastro inteiro fazia o
      // formulário regravar o retrato velho da tela por cima de qualquer
      // alteração feita depois que o modal abriu — foi assim que o valor de
      // um deal voltou sozinho de R$ 7.500 para R$ 10.000 em 16/09.
      const antes = carregado.current
      const leadPayload = { updated_at: new Date().toISOString() }

      if (isEdit && antes) {
        for (const [campo, comoGravar] of Object.entries(CAMPOS_LEAD)) {
          if (form[campo] !== antes[campo]) leadPayload[campo] = comoGravar(form[campo])
        }
        if (podeAtribuir && form.owner_id !== antes.owner_id) {
          leadPayload.owner_id = form.owner_id || null
        }
      } else {
        for (const [campo, comoGravar] of Object.entries(CAMPOS_LEAD)) {
          leadPayload[campo] = comoGravar(form[campo])
        }
        if (podeAtribuir && form.owner_id) leadPayload.owner_id = form.owner_id
        if (!leadPayload.owner_id && initialOwner) leadPayload.owner_id = initialOwner
        leadPayload.pipeline = pipeline ?? 'Principal'
      }

      // Só `updated_at` no payload significa que ninguém mexeu em nada do
      // cadastro. Gravar aqui seria escrever ruído e disputar com quem estiver
      // editando o mesmo lead noutra aba.
      const mexeuNoLead = Object.keys(leadPayload).length > 1

      let leadSaved = lead
      if (!isEdit || mexeuNoLead) {
        const leadQuery = isEdit
          ? supabase.from('leads').update(leadPayload).eq('id', lead.id).select().single()
          : supabase.from('leads').insert(leadPayload).select().single()

        const { data, error: leadErr } = await leadQuery
        if (leadErr) throw new Error(leadErr.message)
        leadSaved = data
      }

      // O kanban registra atividade ao arrastar, mas o modal não registrava nada.
      // Quem editava por aqui mudava o lead e não deixava rastro na timeline, e a
      // meta de "atividades registradas" fechava em zero mesmo com o trabalho feito.
      // Agora os dois caminhos gravam o mesmo histórico.
      if (isEdit) {
        const mudancas = []
        if (lead.status !== leadSaved.status) {
          mudancas.push(`status de "${lead.status}" para "${leadSaved.status}"`)
        }
        if (lead.temperatura !== leadSaved.temperatura) {
          mudancas.push(`temperatura de "${lead.temperatura}" para "${leadSaved.temperatura}"`)
        }
        if (lead.owner_id !== leadSaved.owner_id) {
          mudancas.push('responsável alterado')
        }
        if (mudancas.length > 0) {
          await registrarAtividade(supabase, {
            leadId: leadSaved.id,
            tipo: 'status_change',
            descricao: `Alterado pelo cadastro: ${mudancas.join(', ')}`,
            meta: {
              de:   { status: lead.status, temperatura: lead.temperatura, owner_id: lead.owner_id },
              para: { status: leadSaved.status, temperatura: leadSaved.temperatura, owner_id: leadSaved.owner_id },
            },
            userId: user?.id,
          })
        }
      } else {
        await registrarAtividade(supabase, {
          leadId: leadSaved.id,
          tipo: 'criacao',
          descricao: `Lead criado: ${leadSaved.nome}`,
          userId: user?.id,
        })
      }

      // 2. Upsert do deal associado (se produto ou valor preenchido)
      const temProduto = form.produto.trim() !== ''
      const temValor = form.valor !== '' && !Number.isNaN(Number(form.valor))

      let dealSaved = deal ?? null

      if (temProduto || temValor) {
        if (deal?.id && antes) {
          // Edição: só os campos tocados. E o STATUS não entra nunca — quem
          // move deal para ganho/perdido é a automação de fechamento, não este
          // formulário.
          const dealPayload = {}
          if (form.produto !== antes.produto) dealPayload.produto = form.produto || null
          if (form.valor !== antes.valor) dealPayload.valor = temValor ? Number(form.valor) : null

          // O título só é regerado quando ainda é o automático. Se alguém
          // escreveu um título à mão, reescrevê-lo aqui apagaria o trabalho —
          // era o que acontecia a cada save.
          const eraAutomatico = deal.titulo === tituloAutomatico(antes.produto, antes.empresa, antes.nome)
          const mudouABase = form.produto !== antes.produto ||
                             form.empresa !== antes.empresa ||
                             form.nome !== antes.nome
          if (eraAutomatico && mudouABase) {
            dealPayload.titulo = tituloAutomatico(form.produto, form.empresa, form.nome)
          }

          if (Object.keys(dealPayload).length > 0) {
            const { data, error: dealErr } = await supabase.from('deals')
              .update(dealPayload).eq('id', deal.id).select().single()
            if (dealErr) throw new Error(dealErr.message)
            dealSaved = data
          }
        } else if (!deal?.id) {
          const { data, error: dealErr } = await supabase.from('deals').insert({
            lead_id: leadSaved.id,
            titulo: tituloAutomatico(form.produto, form.empresa, form.nome),
            produto: form.produto || null,
            valor: temValor ? Number(form.valor) : null,
            status: 'aberto',
          }).select().single()
          if (dealErr) throw new Error(dealErr.message)
          dealSaved = data
        }
      }

      onSaved?.({ lead: leadSaved, deal: dealSaved })
      onClose?.()
    } catch (e) {
      setError(e.message || 'Erro ao salvar.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!isEdit) return
    setDeleteConfirmOpen(false)
    setDeleting(true)
    try {
      // Apaga o deal associado primeiro (FK ON DELETE SET NULL, então poderia ficar, mas limpamos)
      if (deal?.id) {
        await supabase.from('deals').delete().eq('id', deal.id)
      }
      const { error } = await supabase.from('leads').delete().eq('id', lead.id)
      if (error) throw new Error(error.message)
      onSaved?.({ lead: { ...lead, _deleted: true }, deal: null })
      onClose?.()
    } catch (e) {
      setError(e.message)
    } finally {
      setDeleting(false)
    }
  }

  const waUrl = formatWhatsAppUrl(form.whatsapp || form.telefone)
  const assignList = vendedores.length ? vendedores : profiles

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2 flex-wrap">
          <span>{isEdit ? 'Editar lead' : 'Novo lead'}</span>
          {score !== null && (
            <span
              className="text-[11px] font-bold px-2 py-0.5 rounded-full"
              style={{ background: `${scoreCol}22`, color: scoreCol, border: `1px solid ${scoreCol}44` }}
            >
              Score {score} · {scoreLabel(score)}
            </span>
          )}
          {isEdit && (form.whatsapp || form.telefone) && (
            <button
              type="button"
              onClick={() => setActiveTab('whatsapp')}
              title="Conversar no WhatsApp (dentro do CRM)"
              className="flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full"
              style={{ background: '#25D36615', color: '#25D366', border: '1px solid #25D36644' }}
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 0C5.373 0 0 5.373 0 12c0 2.123.549 4.118 1.51 5.853L.057 23.37a.75.75 0 00.927.928l5.517-1.454A11.95 11.95 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.75a9.727 9.727 0 01-4.963-1.362l-.353-.21-3.676.968.984-3.595-.23-.37A9.72 9.72 0 012.25 12C2.25 6.614 6.614 2.25 12 2.25S21.75 6.614 21.75 12 17.386 21.75 12 21.75z"/>
              </svg>
              WhatsApp
            </button>
          )}
        </div>
      }
      size="xl"
    >
      {/* Tabs (só na edição) */}
      {isEdit && (
        <div className="flex gap-1 mb-5 border-b border-border pb-3">
          {[
            { key: 'dados', label: 'Dados', Icon: IcClipboard },
            { key: 'whatsapp', label: 'WhatsApp', Icon: IcChat },
            { key: 'email', label: 'E-mail', Icon: IcMail },
            { key: 'arquivos', label: 'Arquivos', Icon: IcUpload },
            { key: 'atividades', label: 'Atividades', Icon: IcCalendar },
            { key: 'comentarios', label: 'Comentários', Icon: IcComment },
          ].map(t => (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={[
                'px-3 py-1.5 rounded-input text-[12px] font-semibold transition-all border inline-flex items-center gap-1.5',
                activeTab === t.key
                  ? 'bg-blue text-white border-blue'
                  : 'bg-surface-2 text-gray border-border hover:text-white',
              ].join(' ')}
            >
              <t.Icon width={13} height={13} /> {t.label}
            </button>
          ))}
        </div>
      )}

      {/* Aba Atividades */}
      {isEdit && activeTab === 'whatsapp' ? (
        <WhatsAppChat leadId={lead?.id} numero={lead?.whatsapp ?? lead?.telefone} nome={lead?.nome} />
      ) : isEdit && activeTab === 'email' ? (
        <LeadEmail leadId={lead?.id} email={lead?.email} nome={lead?.nome} />
      ) : isEdit && activeTab === 'arquivos' ? (
        <LeadAnexos leadId={lead?.id} />
      ) : isEdit && activeTab === 'atividades' ? (
        <>
          <div className="flex items-center justify-between mb-3">
            <span className="text-[12px] text-gray">Histórico de toques deste lead</span>
            <RegistrarToque lead={lead} onRegistrado={() => setTimelineKey(k => k + 1)} />
          </div>
          <LeadTimeline key={timelineKey} lead={lead} />
        </>
      ) : isEdit && activeTab === 'comentarios' ? (
        <ComentarioThread entidadeTipo="lead" entidadeId={lead?.id} />
      ) : (
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Painel de IA de Vendas — só na edição */}
        {isEdit && (
          <IAVendasPanel
            lead={lead}
            deal={deal}
            followups={followups}
            onIniciarCadencia={() => setCadenciaOpen(true)}
          />
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Nome*</label>
            <input
              required
              className="input"
              value={form.nome}
              onChange={set('nome')}
              placeholder="Ex.: Ana Silva"
            />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Empresa</label>
            <input
              className="input"
              value={form.empresa}
              onChange={set('empresa')}
              placeholder="Ex.: Acme Ltda"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-uppercase block mb-2">E-mail</label>
            <input
              type="email"
              className="input"
              value={form.email}
              onChange={set('email')}
              placeholder="contato@acme.com"
            />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Telefone</label>
            <input
              className="input"
              value={form.telefone}
              onChange={set('telefone')}
              placeholder="(11) 99999-0000"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Telefone 2</label>
            <input
              className="input"
              value={form.telefone2}
              onChange={set('telefone2')}
              placeholder="(opcional)"
            />
          </div>
          <div>
            <label className="label-uppercase block mb-2">WhatsApp</label>
            <input
              className="input"
              value={form.whatsapp}
              onChange={set('whatsapp')}
              placeholder="(11) 99999-0000"
            />
            <p className="text-[10px] text-gray mt-1">Número usado no botão de chat do WhatsApp.</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Site</label>
            <input
              className="input"
              value={form.website}
              onChange={set('website')}
              placeholder="https://empresa.com"
            />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Instagram</label>
            <input
              className="input"
              value={form.instagram}
              onChange={set('instagram')}
              placeholder="@empresa ou URL"
            />
          </div>
          <div>
            <label className="label-uppercase block mb-2">LinkedIn</label>
            <input
              className="input"
              value={form.linkedin}
              onChange={set('linkedin')}
              placeholder="URL do perfil/empresa"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            {/* Canal é a dimensão estruturada (mede conversão); origem continua
                sendo o detalhe em texto — qual evento, quem indicou. */}
            <label className="label-uppercase block mb-2">Canal de aquisição</label>
            <select className="input" value={form.canal_id} onChange={set('canal_id')}>
              <option value="">— sem canal —</option>
              {canais.map((c) => (
                <option key={c.id} value={c.id}>{c.emoji} {c.nome}</option>
              ))}
            </select>
            <input
              className="input mt-2"
              value={form.origem}
              onChange={set('origem')}
              placeholder="detalhe — qual evento, quem indicou…"
            />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Temperatura</label>
            <select className="input" value={form.temperatura} onChange={set('temperatura')}>
              <option value="frio">Frio</option>
              <option value="morno">Morno</option>
              <option value="quente">Quente</option>
            </select>
          </div>
          <div>
            <label className="label-uppercase block mb-2">Status</label>
            <select className="input" value={form.status} onChange={set('status')}>
              {STATUS_OPCOES.map((s) => (
                <option key={s.v} value={s.v}>
                  {s.l}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Responsável pelo lead (ITEM-05) — admin / sócio / diretora */}
        {podeAtribuir && (assignList.length > 0) && (
          <div>
            <label className="label-uppercase block mb-2">Responsável</label>
            <select className="input" value={form.owner_id} onChange={set('owner_id')}>
              <option value="">— sem responsável —</option>
              {assignList.map((v) => (
                <option key={v.id} value={v.id}>{v.nome}</option>
              ))}
            </select>
          </div>
        )}

        {/* Bloco de interesse (deal) */}
        <div className="border-t border-border pt-4">
          <div className="label-uppercase mb-3">Interesse</div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-uppercase block mb-2">Produto</label>
              <select className="input" value={form.produto} onChange={set('produto')}>
                <option value="">— selecione —</option>
                {(form.produto && !PRODUTOS.includes(form.produto) ? [form.produto, ...PRODUTOS] : PRODUTOS).map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-uppercase block mb-2">Valor estimado (R$)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="input"
                value={form.valor}
                onChange={set('valor')}
                placeholder="25000"
              />
            </div>
          </div>
          <p className="text-[11px] text-gray mt-2">
            Opcional. Se preenchido, cria/atualiza o deal vinculado. Valor final é definido no
            fechamento.
          </p>
        </div>

        {/* Follow-ups (só na edição) */}
        {isEdit && (
          <div className="border-t border-border pt-4">
            <div className="flex items-center justify-between mb-2">
              <div className="label-uppercase">📞 Follow-ups</div>
              <button
                type="button"
                onClick={() => setFollowupOpen(true)}
                className="text-[11px] font-semibold text-[#10B981] hover:underline"
              >
                + Agendar novo
              </button>
            </div>
            {followups.length === 0 ? (
              <div className="text-[12px] text-gray bg-surface-2 rounded-input p-3 text-center">
                Nenhum follow-up agendado para este lead.
                <br />
                <button
                  type="button"
                  onClick={() => setFollowupOpen(true)}
                  className="text-[#10B981] font-semibold hover:underline mt-1"
                >
                  Agendar o primeiro follow-up
                </button>
              </div>
            ) : (
              <div className="space-y-1.5">
                {followups.map(f => {
                  const concluido = f.status === 'concluido'
                  const hoje = hojeISO()
                  const atrasado = !concluido && f.data_vencimento && f.data_vencimento < hoje
                  return (
                    <div
                      key={f.id}
                      className={[
                        'flex items-center gap-2 p-2 rounded-input border text-[12px]',
                        concluido ? 'opacity-50 line-through' : '',
                        atrasado ? 'glass-vermelho' : 'border-border bg-surface-2',
                      ].join(' ')}
                    >
                      <button
                        type="button"
                        onClick={() => toggleFollowup(f)}
                        className={[
                          'w-4 h-4 rounded border-2 shrink-0 flex items-center justify-center',
                          concluido ? 'bg-[#10B981] border-[#10B981]' : 'border-border hover:border-[#10B981]',
                        ].join(' ')}
                      >
                        {concluido && (
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                        )}
                      </button>
                      <span className={[
                        'shrink-0 font-semibold',
                        atrasado ? 'text-red' : 'text-white',
                      ].join(' ')}>
                        {f.data_vencimento ? new Date(`${f.data_vencimento}T00:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }) : '—'}
                      </span>
                      <span className="flex-1 truncate text-white">{f.titulo}</span>
                      {atrasado && <span className="text-[10px] text-red font-bold">ATRASADO</span>}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="card glass-vermelho text-sm text-red rounded-input px-3 py-2">
            {error}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-2">
          <div className="flex items-center gap-4">
            {isEdit && (
              <button
                type="button"
                className="text-sm text-red hover:underline"
                onClick={() => setDeleteConfirmOpen(true)}
                disabled={deleting}
              >
                {deleting ? 'Excluindo…' : 'Excluir lead'}
              </button>
            )}
            {/* Jogar na lixeira — leads sem resposta em nenhum follow (sai do pipeline, restaurável) */}
            {isEdit && onLixeira && lead?.status !== 'lixeira' && (
              <button
                type="button"
                className="flex items-center gap-1.5 text-sm text-gray hover:text-red transition-colors"
                onClick={() => onLixeira(lead)}
                title="Jogar na lixeira (sem resposta em nenhum follow). Sai do pipeline, mas pode ser restaurado."
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m2 0v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6" />
                  <line x1="10" y1="11" x2="10" y2="17" /><line x1="14" y1="11" x2="14" y2="17" />
                </svg>
                Jogar na lixeira
              </button>
            )}
          </div>
          <div className="flex gap-2">
            {isEdit && (
              <button
                type="button"
                onClick={() => setLinkInicioOpen(true)}
                className="btn-secondary whitespace-nowrap"
                title="Gera o link que o cliente abre sem login para pagar, informar a equipe e marcar o kickoff"
              >
                🔗 Link de início
              </button>
            )}
            {isEdit && deal?.status !== 'ganho' && onFecharDeal && (
              <button
                type="button"
                onClick={() => onFecharDeal(lead)}
                className="px-3 py-2 rounded-input text-sm font-semibold whitespace-nowrap transition-transform hover:-translate-y-px"
                style={{ background: '#0FA968', color: '#FFFFFF', boxShadow: '0 10px 26px rgba(15,169,104,0.32), inset 0 1px 0 rgba(255,255,255,0.28)' }}
                title="Fecha o deal e cria projeto, onboarding, contrato e parcelas"
              >
                🏆 Ganhar deal → Onboarding
              </button>
            )}
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        </div>
      </form>
      )} {/* fim do condicional aba dados/atividades */}

      <LinkInicioModal
        open={linkInicioOpen}
        onClose={() => setLinkInicioOpen(false)}
        lead={lead}
        deal={deal}
      />

      {/* Modal aninhado de follow-up */}
      <AgendarFollowupModal
        open={followupOpen}
        onClose={() => setFollowupOpen(false)}
        onSaved={onFollowupSaved}
        lead={lead}
        profiles={profiles}
      />

      {/* Modal de cadência */}
      <CadenciaModal
        open={cadenciaOpen}
        onClose={() => setCadenciaOpen(false)}
        lead={lead}
        onAplicada={() => { setCadenciaOpen(false); onSaved?.({ lead, deal }) }}
      />

      {/* Confirmação de exclusão */}
      <ConfirmModal
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={handleDelete}
        title="Excluir lead"
        message={`Tem certeza que deseja excluir "${lead?.nome}"? O deal associado também será removido. Essa ação não pode ser desfeita.`}
        confirmLabel="Excluir"
        cancelLabel="Cancelar"
        danger
        loading={deleting}
      />
    </Modal>
  )
}
