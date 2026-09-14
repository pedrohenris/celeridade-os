/**
 * Canais de Aquisição — a estratégia de cada canal e a conversão medida dele.
 *
 * O ponto deste módulo não é catalogar canais: é tornar visível qual deles
 * converte. Enquanto `leads.origem` era texto livre (chegou a ter ~250 valores
 * distintos escritos à mão), a pergunta "de onde vêm os deals?" não tinha
 * resposta. Com canal como FK, ela tem — e a resposta reorganizou a estratégia
 * comercial inteira: 450 leads de lista fria geraram 1 deal; 2 de evento
 * geraram a única venda ganha.
 */
import { useEffect, useState, useMemo } from 'react'
import { supabase } from '../lib/supabase'
import { dealsAbertos } from '../lib/pipeline.js'
import { toast } from '../lib/toast'
import { IconX } from '../components/Icons.jsx'

const EMOJIS = ['🎤', '🤝', '👥', '💼', '📸', '🎯', '🧲', '📡', '🎪', '📞', '✉️', '🔗', '🧊', '⭐']
const CORES = ['#2222FF', '#0FA968', '#14B8A6', '#7C3CFF', '#E9385C', '#E0A100', '#8B8B86']

export default function CanaisAquisicao() {
  const [canais, setCanais] = useState(null)
  const [stats, setStats] = useState({})
  const [editando, setEditando] = useState(null)   // objeto = editar · 'novo' = criar
  const [verInativos, setVerInativos] = useState(false)

  useEffect(() => { carregar() }, [])

  async function carregar() {
    const [{ data: cs, error: e1 }, { data: leads, error: e2 }, { data: deals, error: e3 }] = await Promise.all([
      supabase.from('canais_aquisicao').select('*').order('ordem').order('nome'),
      supabase.from('leads').select('id, canal_id, status'),
      supabase.from('deals').select('id, lead_id, valor, status'),
    ])
    if (e1) { toast.error(`Não consegui carregar os canais: ${e1.message}`); setCanais([]); return }
    if (e2 || e3) toast.error('Canais carregados, mas as métricas falharam.')

    // canal de cada lead → agrega deal por canal
    const canalDoLead = {}
    for (const l of leads ?? []) canalDoLead[l.id] = l.canal_id
    const agg = {}
    for (const l of leads ?? []) {
      const k = l.canal_id ?? 'sem'
      ;(agg[k] ||= { leads: 0, abertos: 0, ganhos: 0, valor: 0 }).leads++
    }
    // "Aberto" vem do status do LEAD, não do deal: deals.status fica 'aberto'
    // para sempre e inflava o valor por canal. Ver lib/pipeline.js.
    const abertosIds = new Set(dealsAbertos(deals ?? [], leads ?? []).map((d) => d.id))
    for (const d of deals ?? []) {
      const k = canalDoLead[d.lead_id] ?? 'sem'
      const a = (agg[k] ||= { leads: 0, abertos: 0, ganhos: 0, valor: 0 })
      if (d.status === 'ganho') a.ganhos++
      else if (abertosIds.has(d.id)) { a.abertos++; a.valor += Number(d.valor || 0) }
    }
    setCanais(cs ?? []); setStats(agg)
  }

  async function salvar(dados) {
    const payload = { ...dados, updated_at: new Date().toISOString() }
    const q = dados.id
      ? supabase.from('canais_aquisicao').update(payload).eq('id', dados.id)
      : supabase.from('canais_aquisicao').insert(payload)
    const { error } = await q
    if (error) { toast.error(error.message); return }
    toast.success(dados.id ? 'Canal atualizado' : 'Canal criado')
    setEditando(null); carregar()
  }

  const visiveis = useMemo(
    () => (canais ?? []).filter((c) => verInativos || c.ativo),
    [canais, verInativos],
  )
  const semCanal = stats.sem?.leads ?? 0

  if (canais === null) return <div className="p-8 text-sm text-gray">Carregando…</div>

  return (
    <div className="p-6 max-w-[1180px] mx-auto">
      <div className="flex items-end justify-between gap-4 flex-wrap mb-6">
        <div>
          <h1 className="font-display font-bold text-[26px] leading-tight">Canais de aquisição</h1>
          <p className="text-[13.5px] text-gray mt-1 max-w-[620px]">
            A estratégia de cada canal e o que ele realmente entregou. A conversão aqui é medida,
            não estimada — sai dos leads e dos deals do CRM.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button className="btn-secondary text-[13px]" onClick={() => setVerInativos((v) => !v)}>
            {verInativos ? 'ocultar inativos' : 'ver inativos'}
          </button>
          <button className="btn-primary" onClick={() => setEditando('novo')}>+ Novo canal</button>
        </div>
      </div>

      {semCanal > 0 && (
        <div className="card p-4 mb-5 border-l-[3px]" style={{ borderLeftColor: '#E0A100' }}>
          <span className="text-[13.5px]">
            <b>{semCanal}</b> {semCanal === 1 ? 'lead ainda está' : 'leads ainda estão'} sem canal definido.
            Enquanto estiverem assim, não entram em nenhuma conta de conversão.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {visiveis.map((c) => (
          <Cartao key={c.id} canal={c} s={stats[c.id] ?? {}} onEditar={() => setEditando(c)} />
        ))}
      </div>

      {editando && (
        <Editor canal={editando === 'novo' ? null : editando}
                onFechar={() => setEditando(null)} onSalvar={salvar} />
      )}
    </div>
  )
}

function Cartao({ canal, s, onEditar }) {
  const leads = s.leads ?? 0
  const deals = (s.abertos ?? 0) + (s.ganhos ?? 0)
  const conv = leads ? (deals / leads) * 100 : 0
  // Sem baliza a porcentagem não diz nada. 5% é a régua: acima disso o canal
  // merece mais tempo, abaixo merece pergunta.
  const tom = !leads ? 'neutro' : conv >= 5 ? 'bom' : conv > 0 ? 'medio' : 'ruim'
  const CORES_TOM = { bom: '#0FA968', medio: '#E0A100', ruim: '#E9385C', neutro: '#8B8B86' }

  return (
    <div className={`card p-5 flex flex-col ${canal.ativo ? '' : 'opacity-60'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-[22px] leading-none">{canal.emoji}</span>
          <div className="min-w-0">
            <div className="font-display font-bold text-[15.5px] leading-tight truncate">{canal.nome}</div>
            {!canal.ativo && <span className="label-uppercase text-[9px]">inativo</span>}
          </div>
        </div>
        <button onClick={onEditar} className="text-gray hover:text-text-primary text-[12px] shrink-0">editar</button>
      </div>

      <div className="grid grid-cols-3 gap-2 mt-4">
        <Metrica rotulo="leads" valor={leads} />
        <Metrica rotulo="deals" valor={deals} />
        <Metrica rotulo="conversão" valor={`${conv.toFixed(1)}%`} cor={CORES_TOM[tom]} />
      </div>

      {(s.valor ?? 0) > 0 && (
        <div className="text-[12.5px] text-gray mt-3">
          pipeline aberto: <b className="text-text-primary">
            {Number(s.valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })}
          </b>
        </div>
      )}
      {(s.ganhos ?? 0) > 0 && (
        <div className="text-[12.5px] mt-1" style={{ color: '#0FA968' }}>
          <b>{s.ganhos}</b> {s.ganhos === 1 ? 'venda ganha' : 'vendas ganhas'}
        </div>
      )}

      {canal.descricao && (
        <p className="text-[13px] text-gray leading-relaxed mt-4 line-clamp-4">{canal.descricao}</p>
      )}

      {canal.meta_conversas_mes > 0 && (
        <div className="mt-auto pt-4 label-uppercase text-[10px]">
          meta · {canal.meta_conversas_mes} conversas/mês
        </div>
      )}
    </div>
  )
}

function Metrica({ rotulo, valor, cor }) {
  return (
    <div>
      <div className="font-display font-bold text-[19px] leading-none" style={cor ? { color: cor } : undefined}>{valor}</div>
      <div className="label-uppercase text-[9.5px] mt-1">{rotulo}</div>
    </div>
  )
}

function Editor({ canal, onFechar, onSalvar }) {
  const [f, setF] = useState(() => ({
    id: canal?.id, nome: canal?.nome ?? '', emoji: canal?.emoji ?? '📡', cor: canal?.cor ?? '#2222FF',
    descricao: canal?.descricao ?? '', playbook: canal?.playbook ?? '',
    meta_conversas_mes: canal?.meta_conversas_mes ?? '', custo_mensal: canal?.custo_mensal ?? 0,
    ativo: canal?.ativo ?? true, ordem: canal?.ordem ?? 10,
  }))
  const [salvando, setSalvando] = useState(false)
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))

  async function submeter(e) {
    e.preventDefault()
    if (!f.nome.trim()) return
    setSalvando(true)
    await onSalvar({
      ...f, nome: f.nome.trim(),
      meta_conversas_mes: f.meta_conversas_mes === '' ? null : Number(f.meta_conversas_mes),
      custo_mensal: Number(f.custo_mensal) || 0, ordem: Number(f.ordem) || 10,
    })
    setSalvando(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onFechar}>
      <div className="flex-1 bg-[#141B2E]/60 backdrop-blur-sm" />
      <aside onClick={(e) => e.stopPropagation()}
        className="painel-concreto h-full w-full max-w-[620px] flex flex-col animate-[slideIn_0.2s_ease-out]">
        <div className="px-5 py-3 border-b divisor-concreto flex items-center justify-between shrink-0">
          <span className="label-uppercase">{canal ? 'Editar canal' : 'Novo canal'}</span>
          <button onClick={onFechar} className="text-gray hover:text-text-primary p-1.5 rounded" aria-label="Fechar">
            <IconX width={18} height={18} />
          </button>
        </div>

        <form id="form-canal" onSubmit={submeter} className="flex-1 overflow-y-auto px-6 py-6 space-y-5">
          <div className="flex gap-3">
            <div>
              <div className="rotulo-prop mb-1.5">Ícone</div>
              <div className="flex flex-wrap gap-1 max-w-[190px]">
                {EMOJIS.map((e) => (
                  <button type="button" key={e} onClick={() => setF((x) => ({ ...x, emoji: e }))}
                    className={`w-9 h-9 rounded-lg text-[17px] border ${f.emoji === e ? 'border-blue bg-blue/10' : 'border-border'}`}>
                    {e}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex-1">
              <div className="rotulo-prop mb-1.5">Nome</div>
              <input className="campo w-full" value={f.nome} onChange={set('nome')} autoFocus
                     placeholder="ex.: Evento de terceiros" />
              <div className="rotulo-prop mb-1.5 mt-3">Cor</div>
              <div className="flex gap-1.5">
                {CORES.map((c) => (
                  <button type="button" key={c} onClick={() => setF((x) => ({ ...x, cor: c }))}
                    className={`w-8 h-8 rounded-lg border-2 ${f.cor === c ? 'border-text-primary' : 'border-transparent'}`}
                    style={{ background: c }} aria-label={c} />
                ))}
              </div>
            </div>
          </div>

          <div>
            <div className="rotulo-prop mb-1.5">Estratégia — por que este canal existe</div>
            <textarea className="campo w-full min-h-[92px] resize-y" value={f.descricao} onChange={set('descricao')}
                      placeholder="O que este canal é, para quem serve e o que ele já provou." />
          </div>

          <div>
            <div className="rotulo-prop mb-1.5">Playbook — como se opera na prática</div>
            <textarea className="campo w-full min-h-[130px] resize-y" value={f.playbook} onChange={set('playbook')}
                      placeholder="Os passos concretos. O que fazer antes, durante e depois." />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <div className="rotulo-prop mb-1.5">Meta de conversas/mês</div>
              <input className="campo w-full" type="number" min="0" value={f.meta_conversas_mes} onChange={set('meta_conversas_mes')} />
            </div>
            <div>
              <div className="rotulo-prop mb-1.5">Custo mensal (R$)</div>
              <input className="campo w-full" type="number" min="0" step="0.01" value={f.custo_mensal} onChange={set('custo_mensal')} />
            </div>
            <div>
              <div className="rotulo-prop mb-1.5">Ordem</div>
              <input className="campo w-full" type="number" value={f.ordem} onChange={set('ordem')} />
            </div>
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer">
            <input type="checkbox" checked={f.ativo} onChange={(e) => setF((x) => ({ ...x, ativo: e.target.checked }))}
                   className="w-4 h-4 accent-[#2222FF]" />
            <span className="text-[13.5px]">Canal ativo</span>
            <span className="text-[12px] text-gray">— inativo some das listas, mas o histórico fica</span>
          </label>
        </form>

        <div className="shrink-0 border-t divisor-concreto bg-[#FFFFFF] px-6 py-3 flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onFechar}>Cancelar</button>
          <button form="form-canal" className="btn-primary" disabled={salvando || !f.nome.trim()}>
            {salvando ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </aside>
    </div>
  )
}
