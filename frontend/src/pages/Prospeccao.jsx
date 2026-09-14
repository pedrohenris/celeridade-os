import { useEffect, useMemo, useState } from 'react'
import { useFiltroLembrado } from '../hooks/useFiltroLembrado.js'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { toast } from '../lib/toast'
import MetricCard from '../components/MetricCard.jsx'
import PageTour from '../components/PageTour.jsx'

const PROSP_TOUR = [
  { el: '[data-tour-el="prosp-kpis"]', title: 'Seus números', desc: 'Prospects ativos, follow-ups de hoje e a conversão da base fria.' },
  { el: '[data-tour-el="prosp-novo"]', title: 'Novo prospect', desc: 'Adicione um prospect à base de prospecção (outbound).' },
]
import ProspectsTabela from '../components/ProspectsTabela.jsx'
import FollowupsTabela from '../components/FollowupsTabela.jsx'
import ProspectModal from '../components/ProspectModal.jsx'
import Modal from '../components/Modal.jsx'
import LinksContato from '../components/LinksContato.jsx'
import { IconPlus, IconSearch } from '../components/Icons.jsx'
import WebhookAPIPanel from '../components/WebhookAPIPanel.jsx'

const STATUS_FILTROS = [
  { v: 'todos', l: 'Todos' },
  { v: 'ativos', l: 'Ativos' }, // não descartado, não convertido
  { v: 'novo', l: 'Novo' },
  { v: 'contatado', l: 'Contatado' },
  { v: 'respondeu', l: 'Respondeu' },
  { v: 'qualificado', l: 'Qualificado' },
  { v: 'descartado', l: 'Descartado' },
  { v: 'convertido', l: 'Convertido' },
]

const FOLLOWUP_FILTROS = [
  { v: 'pendentes', l: 'Pendentes' },
  { v: 'atrasados', l: 'Atrasados' },
  { v: 'hoje', l: 'Hoje' },
  { v: 'realizados', l: 'Realizados' },
  { v: 'todos', l: 'Todos' },
]

export default function Prospeccao() {
  const { user, isAdmin, isSocio, isVendedor } = useAuth()

  const [prospects, setProspects] = useState([])
  const [followups, setFollowups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [tab, setTab] = useState('prospects') // 'prospects' | 'followups' | 'webhook'
  const [filtroStatus, setFiltroStatus] = useFiltroLembrado('prosp_status', 'ativos')
  const [filtroFollowup, setFiltroFollowup] = useFiltroLembrado('prosp_followup', 'pendentes')
  const [busca, setBusca] = useState('')

  const [modal, setModal] = useState({ open: false, prospect: null })
  // Modal de confirmação de aquisição de lead (para vendedor)
  const [adquirirModal, setAdquirirModal] = useState({ open: false, prospect: null })
  const [adquirindo, setAdquirindo] = useState(false)

  useEffect(() => {
    if (user) load()
  }, [user?.id])

  async function load() {
    setLoading(true)
    setError('')
    try {
      // Vendedor: vê apenas prospects públicos (owner_id IS NULL)
      // Admin/sócio: vê todos
      let pQuery = supabase.from('prospects').select('*').order('created_at', { ascending: false })
      if (isVendedor) {
        pQuery = pQuery.is('owner_id', null)
      }

      const [pQ, fQ] = await Promise.all([
        pQuery,
        supabase.from('followups').select('*').order('data_agendada', { ascending: true }),
      ])
      if (pQ.error) throw pQ.error
      if (fQ.error) throw fQ.error
      setProspects(pQ.data ?? [])
      setFollowups(fQ.data ?? [])
    } catch (e) {
      console.error(e)
      setError(e.message || 'Falha ao carregar dados.')
    } finally {
      setLoading(false)
    }
  }

  async function handleAdquirir(prospect) {
    setAdquirindo(true)
    try {
      // 1. Reserva o prospect (só se ainda estiver livre) — trava de corrida
      const { data: reservado, error: upErr } = await supabase
        .from('prospects')
        .update({ owner_id: user.id, adquirido_em: new Date().toISOString(), status: 'convertido' })
        .eq('id', prospect.id)
        .is('owner_id', null)
        .select()
      if (upErr) throw upErr
      if (!reservado || reservado.length === 0) {
        toast.error('Este prospect já foi adquirido por outra pessoa.')
        setAdquirirModal({ open: false, prospect: null })
        load()
        return
      }

      // 2. Cria o LEAD no CRM do vendedor (é isso que aparece na aba CRM)
      const leadPayload = {
        nome: prospect.nome,
        empresa: prospect.empresa || null,
        email: prospect.email || null,
        telefone: prospect.telefone || null,
        telefone2: prospect.telefone2 || null,
        whatsapp: prospect.whatsapp || null,
        website: prospect.website || null,
        instagram: prospect.instagram || null,
        linkedin: prospect.linkedin || null,
        origem: prospect.origem || (prospect.segmento ? `Prospecção · ${prospect.segmento}` : 'Prospecção'),
        temperatura: 'morno',
        status: 'novo',
        pipeline: 'Principal',
        owner_id: user.id,
        // responsavel é o campo que a tela e os relatórios mostram; owner_id
        // sozinho fazia o lead aparecer como "sem responsável".
        responsavel: user.id,
      }
      const { error: leadErr } = await supabase.from('leads').insert(leadPayload)
      if (leadErr) {
        // Reverte a reserva do prospect para não ficar "convertido" sem lead
        await supabase.from('prospects')
          .update({ owner_id: null, adquirido_em: null, status: 'novo' })
          .eq('id', prospect.id)
        throw new Error(`Falha ao criar o lead: ${leadErr.message}`)
      }

      toast.success(`"${prospect.nome}" adquirido! Veja no seu CRM.`)
      setAdquirirModal({ open: false, prospect: null })
      load()
    } catch (e) {
      toast.error(`Falha ao adquirir: ${e.message}`)
    } finally {
      setAdquirindo(false)
    }
  }

  const prospectsById = useMemo(() => {
    const m = {}
    for (const p of prospects) m[p.id] = p
    return m
  }, [prospects])

  // KPIs
  const kpis = useMemo(() => {
    const ativos = prospects.filter(
      (p) => p.status !== 'descartado' && p.status !== 'convertido',
    ).length

    const agora = Date.now()
    const inicioHoje = new Date()
    inicioHoje.setHours(0, 0, 0, 0)
    const fimHoje = new Date()
    fimHoje.setHours(23, 59, 59, 999)

    const somenteProspect = followups.filter((f) => f.prospect_id)

    const hoje = somenteProspect.filter((f) => {
      if (f.realizado || !f.data_agendada) return false
      const d = new Date(f.data_agendada).getTime()
      return d >= inicioHoje.getTime() && d <= fimHoje.getTime()
    }).length

    const atrasados = somenteProspect.filter((f) => {
      if (f.realizado || !f.data_agendada) return false
      return new Date(f.data_agendada).getTime() < agora && new Date(f.data_agendada).getTime() < inicioHoje.getTime()
    }).length

    const convertidos = prospects.filter((p) => p.status === 'convertido').length
    const total = prospects.length
    const taxa = total ? Math.round((convertidos / total) * 100) : 0

    return { ativos, hoje, atrasados, taxa }
  }, [prospects, followups])

  // Prospects filtrados
  const prospectsFiltrados = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return prospects.filter((p) => {
      if (filtroStatus === 'ativos') {
        if (p.status === 'descartado' || p.status === 'convertido') return false
      } else if (filtroStatus !== 'todos' && p.status !== filtroStatus) {
        return false
      }
      if (q) {
        const hit =
          p.nome?.toLowerCase().includes(q) ||
          p.empresa?.toLowerCase().includes(q) ||
          p.email?.toLowerCase().includes(q) ||
          p.segmento?.toLowerCase().includes(q)
        if (!hit) return false
      }
      return true
    })
  }, [prospects, filtroStatus, busca])

  // Follow-ups filtrados (apenas os que têm prospect_id)
  const followupsFiltrados = useMemo(() => {
    const agora = Date.now()
    const inicioHoje = new Date()
    inicioHoje.setHours(0, 0, 0, 0)
    const fimHoje = new Date()
    fimHoje.setHours(23, 59, 59, 999)

    const q = busca.trim().toLowerCase()

    return followups.filter((f) => {
      if (!f.prospect_id) return false
      const d = f.data_agendada ? new Date(f.data_agendada).getTime() : 0

      switch (filtroFollowup) {
        case 'pendentes':
          if (f.realizado) return false
          break
        case 'realizados':
          if (!f.realizado) return false
          break
        case 'atrasados':
          if (f.realizado || d >= inicioHoje.getTime()) return false
          break
        case 'hoje':
          if (f.realizado || d < inicioHoje.getTime() || d > fimHoje.getTime()) return false
          break
        case 'todos':
          break
      }

      if (q) {
        const p = prospectsById[f.prospect_id]
        const hit =
          p?.nome?.toLowerCase().includes(q) ||
          p?.empresa?.toLowerCase().includes(q) ||
          f.anotacoes?.toLowerCase().includes(q)
        if (!hit) return false
      }
      return true
    })
  }, [followups, filtroFollowup, busca, prospectsById])

  function handleSaved() {
    load()
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl">Prospecção</h2>
          <p className="text-sm text-gray">
            {isVendedor
              ? 'Prospects disponíveis — clique em "Adquirir" para trazer para o seu CRM.'
              : 'Outbound — lista fria, cadência de contatos e conversão em leads do CRM.'}
          </p>
          <div className="mt-2"><PageTour pageName="Prospecção" steps={PROSP_TOUR} /></div>
        </div>
        {/* Só admin/socio podem criar novos prospects */}
        {(isAdmin || isSocio) && (
          <button
            data-tour-el="prosp-novo"
            className="btn-primary"
            onClick={() => setModal({ open: true, prospect: null })}
          >
            <IconPlus width={14} height={14} /> Novo prospect
          </button>
        )}
      </div>

      {/* KPIs */}
      <div data-tour-el="prosp-kpis" className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard
          label="Prospects ativos"
          value={kpis.ativos}
          accent="blue"
          hint="Não descartados nem convertidos"
        />
        <MetricCard
          label="Follow-ups hoje"
          value={kpis.hoje}
          accent="yellow"
          hint="Agendados para hoje"
        />
        <MetricCard
          label="Atrasados"
          value={kpis.atrasados}
          accent={kpis.atrasados > 0 ? 'red' : 'green'}
          hint="Vencidos sem realização"
        />
        <MetricCard
          label="Taxa de conversão"
          value={`${kpis.taxa}%`}
          accent={kpis.taxa >= 10 ? 'green' : 'yellow'}
          hint="Convertidos ÷ total"
        />
      </div>

      {/* Tabs + busca + filtros */}
      <div className="card p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          <TabPill
            label="Prospects"
            active={tab === 'prospects'}
            onClick={() => setTab('prospects')}
          />
          {/* Follow-ups só para admin/socio */}
          {(isAdmin || isSocio) && (
            <TabPill
              label="Follow-ups"
              active={tab === 'followups'}
              onClick={() => setTab('followups')}
            />
          )}
          {/* Webhook API — só admin/socio */}
          {(isAdmin || isSocio) && (
            <TabPill
              label="Webhook API"
              active={tab === 'webhook'}
              onClick={() => setTab('webhook')}
            />
          )}
        </div>

        {tab !== 'webhook' && (
          <div className="flex items-center gap-2 bg-surface-2 rounded-pill px-3.5 py-1.5 border border-border flex-1 min-w-[220px]">
            <IconSearch width={14} height={14} />
            <input
              placeholder={
                tab === 'prospects' ? 'Buscar por nome, empresa, segmento…' : 'Buscar…'
              }
              className="bg-transparent outline-none text-[13px] placeholder:text-gray w-full"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </div>
        )}

        {tab === 'prospects' ? (
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="label-uppercase mr-1">Status</span>
            {STATUS_FILTROS.map((s) => (
              <TabPill
                key={s.v}
                label={s.l}
                active={filtroStatus === s.v}
                onClick={() => setFiltroStatus(s.v)}
              />
            ))}
          </div>
        ) : tab === 'followups' ? (
          <div className="flex items-center gap-1.5 flex-wrap">
            {FOLLOWUP_FILTROS.map((s) => (
              <TabPill
                key={s.v}
                label={s.l}
                active={filtroFollowup === s.v}
                onClick={() => setFiltroFollowup(s.v)}
              />
            ))}
          </div>
        ) : null}
      </div>

      {error && (
        <div className="text-sm text-red border border-red/40 bg-red/10 rounded-input px-3 py-2">
          {error}
        </div>
      )}

      {tab === 'webhook' ? (
        <WebhookAPIPanel />
      ) : loading ? (
        <div className="card h-[300px] animate-pulse" />
      ) : tab === 'prospects' ? (
        isVendedor ? (
          /* Vista do vendedor — tabela simplificada de prospects públicos com botão Adquirir */
          <ProspectosPublicosTabela
            prospects={prospectsFiltrados}
            onAdquirir={(p) => setAdquirirModal({ open: true, prospect: p })}
          />
        ) : (
          <ProspectsTabela
            prospects={prospectsFiltrados}
            onEdit={(p) => setModal({ open: true, prospect: p })}
            onChange={load}
          />
        )
      ) : (
        <FollowupsTabela
          followups={followupsFiltrados}
          prospectsById={prospectsById}
          onChange={load}
        />
      )}

      {/* Modal de criação/edição (admin/socio) */}
      {(isAdmin || isSocio) && (
        <ProspectModal
          open={modal.open}
          prospect={modal.prospect}
          onClose={() => setModal({ open: false, prospect: null })}
          onSaved={handleSaved}
        />
      )}

      {/* Modal de confirmação de aquisição (vendedor) */}
      <Modal
        open={adquirirModal.open}
        onClose={() => setAdquirirModal({ open: false, prospect: null })}
        title="Adquirir prospect"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-[13px] text-gray">
            Você está prestes a adquirir o prospect{' '}
            <span className="text-white font-medium">
              {adquirirModal.prospect?.nome ?? ''}
            </span>
            {adquirirModal.prospect?.empresa ? ` (${adquirirModal.prospect.empresa})` : ''}.
          </p>
          <p className="text-[12px] text-gray">
            Após adquirir, este prospect ficará vinculado ao seu perfil e não estará mais disponível na lista pública. Ele aparecerá no seu CRM como lead.
          </p>
          <div className="flex gap-2 justify-end">
            <button
              className="btn-secondary"
              onClick={() => setAdquirirModal({ open: false, prospect: null })}
              disabled={adquirindo}
            >
              Cancelar
            </button>
            <button
              className="btn-primary"
              onClick={() => handleAdquirir(adquirirModal.prospect)}
              disabled={adquirindo}
            >
              {adquirindo ? 'Adquirindo…' : <span className="inline-flex items-center gap-1"><IconPlus width={13} height={13} /> Adquirir</span>}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

// ── Tabela de prospects públicos para vendedor ──────────────────────────────
function ProspectosPublicosTabela({ prospects, onAdquirir }) {
  if (prospects.length === 0) {
    return (
      <div className="card p-8 text-center">
        <p className="text-gray text-[13px]">Nenhum prospect disponível no momento.</p>
        <p className="text-gray text-[11px] mt-1">Aguarde novos prospects serem adicionados pela equipe.</p>
      </div>
    )
  }
  return (
    <div className="card overflow-x-auto">
      <p className="text-[11px] text-gray px-4 pt-3">Toque em um prospect para adquirir.</p>
      <table className="w-full min-w-[760px] text-[13px]">
        <thead className="bg-surface-2 text-gray">
          <tr>
            <th className="text-left px-4 py-3 label-uppercase font-normal">Prospect</th>
            <th className="text-left px-4 py-3 label-uppercase font-normal">Empresa</th>
            <th className="text-left px-4 py-3 label-uppercase font-normal">Segmento</th>
            <th className="text-left px-4 py-3 label-uppercase font-normal">Origem</th>
            <th className="text-left px-4 py-3 label-uppercase font-normal">Contato</th>
            <th className="text-left px-4 py-3 label-uppercase font-normal">Links</th>
            <th className="text-right px-4 py-3 label-uppercase font-normal">Ação</th>
          </tr>
        </thead>
        <tbody>
          {prospects.map((p) => (
            <tr key={p.id} onClick={() => onAdquirir(p)} className="border-t border-border hover:bg-surface-2/40 cursor-pointer">
              <td className="px-4 py-3">
                <div className="font-medium text-white">{p.nome}</div>
                {p.cargo && <div className="text-[11px] text-gray">{p.cargo}</div>}
              </td>
              <td className="px-4 py-3 text-gray">{p.empresa ?? '—'}</td>
              <td className="px-4 py-3 text-gray">{p.segmento ?? '—'}</td>
              <td className="px-4 py-3">
                {p.origem
                  ? <span className="badge bg-purple/10 text-purple text-[11px]">{p.origem}</span>
                  : <span className="text-gray text-[12px]">—</span>}
                {p.created_at && (
                  <div className="text-[10px] text-gray mt-1">
                    {new Date(p.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: '2-digit' })}
                  </div>
                )}
              </td>
              <td className="px-4 py-3">
                <div className="text-[11px] text-gray space-y-0.5">
                  {p.email && <div>{p.email}</div>}
                  {p.telefone && <div>{p.telefone}</div>}
                </div>
              </td>
              <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                <LinksContato site={p.website} instagram={p.instagram} linkedin={p.linkedin} />
              </td>
              <td className="px-4 py-3 text-right">
                <button
                  onClick={(e) => { e.stopPropagation(); onAdquirir(p) }}
                  className="badge bg-blue/20 text-blue-light border border-blue/30 hover:bg-blue hover:text-white transition-colors text-[11px] inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <IconPlus width={11} height={11} /> Adquirir
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function TabPill({ label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={[
        'badge capitalize transition-colors border',
        active
          ? 'bg-blue text-white border-blue'
          : 'bg-surface-2 text-gray border-border hover:text-white',
      ].join(' ')}
    >
      {label}
    </button>
  )
}
