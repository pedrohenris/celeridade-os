/**
 * Criar.jsx — "Criar post" no formato da aba Tarefas: editor de blocos (BlockNote)
 * PRÉ-CONFIGURADO com um template de post. Fluxo em 2 passos:
 *   1) /marketing/criar        → metadados + botão "Criar e escrever" (insere o registro)
 *   2) /marketing/criar/:id     → editor de blocos + ações (gerar tarefa, Google Calendar, mídia)
 */
import { Suspense, lazy, useEffect, useState } from 'react'
import { useParams, useNavigate, useOutletContext } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../hooks/useAuth.jsx'
import { toast } from '../../lib/toast'
import { criarEventoGoogle } from '../../lib/googleEvents'
import { IconPlus, IconCalendar, IconTarefas, IconCheck } from '../../components/Icons.jsx'

const ConteudoPageEditor = lazy(() => import('../../components/ConteudoPageEditor.jsx'))

const TIPOS  = ['post', 'reels', 'stories', 'carrossel', 'video_curto', 'video_longo', 'email', 'artigo']
const CANAIS = ['instagram', 'linkedin', 'youtube', 'tiktok', 'email', 'whatsapp']
const PILARES = ['ia_no_trabalho', 'empreender_com_ia', 'citizen_developer']
const STATUS = ['ideia', 'roteiro', 'producao', 'revisao', 'agendado', 'postado']

// Template pré-configurado do editor (blocos BlockNote) — vira o esqueleto do post.
const TEMPLATE_POST = [
  { type: 'heading', props: { level: 2 }, content: 'Roteiro' },
  { type: 'paragraph', content: '' },
  { type: 'heading', props: { level: 2 }, content: 'Copy' },
  { type: 'paragraph', content: '' },
  { type: 'heading', props: { level: 2 }, content: 'Legenda' },
  { type: 'paragraph', content: '' },
  { type: 'heading', props: { level: 2 }, content: 'Hashtags' },
  { type: 'paragraph', content: '' },
  { type: 'heading', props: { level: 2 }, content: 'CTA' },
  { type: 'paragraph', content: '' },
]

const humano = (s) => (s || '').replace(/_/g, ' ')

export default function Criar() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const ctx = useOutletContext()
  const isEdit = !!id

  const [form, setForm] = useState({ titulo: '', tipo: 'post', canal: 'instagram', pilar: '', status: 'ideia', data_publicacao: '' })
  const [pagina, setPagina] = useState(null)
  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)
  const [criandoTarefa, setCriandoTarefa] = useState(false)
  const [noCalendar, setNoCalendar] = useState(false)

  useEffect(() => {
    if (!isEdit) return
    let alive = true
    ;(async () => {
      setLoading(true)
      const { data: c } = await supabase.from('conteudos').select('*').eq('id', id).single()
      const { data: ws } = await supabase.from('conteudo_workspace').select('pagina_json').eq('conteudo_id', id).maybeSingle()
      if (!alive) return
      if (c) {
        setForm({
          titulo: c.titulo ?? '', tipo: c.tipo ?? 'post', canal: c.canal ?? 'instagram',
          pilar: c.pilar ?? '', status: c.status ?? 'ideia',
          data_publicacao: c.data_publicacao ? c.data_publicacao.slice(0, 16) : '',
        })
        setNoCalendar(!!c.google_calendar_event_id)
      }
      setPagina(ws?.pagina_json ?? null)
      setLoading(false)
    })()
    return () => { alive = false }
  }, [id, isEdit])

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))

  // Persiste um campo de metadado no registro (edição).
  async function persist(patch) {
    if (!isEdit) return
    const { error } = await supabase.from('conteudos').update(patch).eq('id', id)
    if (error) toast.error('Falha ao salvar: ' + error.message)
    ctx?.setRefreshKey?.(k => k + 1)
  }

  async function criarEEscrever() {
    if (!form.titulo.trim()) { toast.error('Dê um título ao post.'); return }
    setSaving(true)
    const payload = {
      titulo: form.titulo.trim(), tipo: form.tipo, canal: form.canal,
      pilar: form.pilar || null, status: form.status,
      data_publicacao: form.data_publicacao ? new Date(form.data_publicacao).toISOString() : null,
    }
    const { data, error } = await supabase.from('conteudos').insert(payload).select('id').single()
    setSaving(false)
    if (error) { toast.error('Não foi possível criar: ' + error.message); return }
    ctx?.setRefreshKey?.(k => k + 1)
    navigate(`/marketing/criar/${data.id}`)
  }

  async function gerarTarefa() {
    setCriandoTarefa(true)
    const dataVenc = form.data_publicacao ? form.data_publicacao.slice(0, 10) : null
    const hora = form.data_publicacao ? form.data_publicacao.slice(11, 16) : null
    const { error } = await supabase.from('tasks').insert({
      titulo: `Publicar: ${form.titulo}`,
      descricao: `Conteúdo de marketing (${humano(form.tipo)} · ${humano(form.canal)}).`,
      tipo: 'marketing', status: 'pendente', prioridade: 'media',
      data_vencimento: dataVenc, hora_vencimento: hora,
      responsavel: user?.id ?? null, criado_por: user?.id ?? null,
      conteudo_id: id,
    })
    setCriandoTarefa(false)
    if (error) { toast.error('Falha ao gerar tarefa: ' + error.message); return }
    toast.success('Tarefa criada na sua aba Tarefas')
  }

  async function adicionarAoCalendar() {
    if (!form.data_publicacao) { toast.error('Defina a data de publicação primeiro.'); return }
    try {
      const d = new Date(form.data_publicacao)
      const evento = {
        titulo: `[Marketing] ${form.titulo}`,
        data: d.toISOString().slice(0, 10),
        horaInicio: form.data_publicacao.slice(11, 16) || '09:00',
        descricao: `Publicação de conteúdo (${humano(form.tipo)} · ${humano(form.canal)}).`,
      }
      const ev = await criarEventoGoogle({ evento })
      if (ev?.id) { await persist({ google_calendar_event_id: ev.id }); setNoCalendar(true) }
      toast.success('Evento criado no seu Google Calendar')
    } catch (e) {
      toast.error(e.message?.includes('conect') ? 'Conecte o Google primeiro (aba Integrações).' : ('Falha no Calendar: ' + e.message))
    }
  }

  // ---- passo 1: criar ----
  if (!isEdit) {
    return (
      <div className="max-w-2xl">
        <div className="card p-5 space-y-4">
          <div>
            <h3 className="font-semibold text-[15px]">Novo post</h3>
            <p className="text-[12.5px] text-gray">Comece pelo essencial. O texto você escreve no editor de blocos no próximo passo.</p>
          </div>
          <div>
            <label className="label-uppercase block mb-1.5">Título*</label>
            <input className="input" value={form.titulo} onChange={set('titulo')} placeholder="Ex.: Reels — 3 erros de IA na PME" autoFocus />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label-uppercase block mb-1.5">Tipo</label><select className="input" value={form.tipo} onChange={set('tipo')}>{TIPOS.map(t => <option key={t} value={t}>{humano(t)}</option>)}</select></div>
            <div><label className="label-uppercase block mb-1.5">Canal</label><select className="input" value={form.canal} onChange={set('canal')}>{CANAIS.map(c => <option key={c} value={c}>{humano(c)}</option>)}</select></div>
            <div><label className="label-uppercase block mb-1.5">Pilar</label><select className="input" value={form.pilar} onChange={set('pilar')}><option value="">—</option>{PILARES.map(p => <option key={p} value={p}>{humano(p)}</option>)}</select></div>
            <div><label className="label-uppercase block mb-1.5">Publicar em</label><input type="datetime-local" className="input" value={form.data_publicacao} onChange={set('data_publicacao')} /></div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button className="btn-secondary" onClick={() => navigate('/marketing/biblioteca')}>Cancelar</button>
            <button className="btn-primary" onClick={criarEEscrever} disabled={saving}><IconPlus width={14} height={14} /> {saving ? 'Criando…' : 'Criar e escrever'}</button>
          </div>
        </div>
      </div>
    )
  }

  // ---- passo 2: editar/escrever ----
  if (loading) return <div className="card p-8 text-center text-gray text-[13px]">Carregando…</div>

  return (
    <div className="space-y-4">
      {/* Metadados */}
      <div className="card p-4">
        <div className="grid md:grid-cols-6 gap-3 items-end">
          <div className="md:col-span-2">
            <label className="label-uppercase block mb-1.5">Título</label>
            <input className="input" value={form.titulo} onChange={set('titulo')} onBlur={() => persist({ titulo: form.titulo.trim() })} />
          </div>
          <div><label className="label-uppercase block mb-1.5">Tipo</label><select className="input" value={form.tipo} onChange={(e) => { set('tipo')(e); persist({ tipo: e.target.value }) }}>{TIPOS.map(t => <option key={t} value={t}>{humano(t)}</option>)}</select></div>
          <div><label className="label-uppercase block mb-1.5">Canal</label><select className="input" value={form.canal} onChange={(e) => { set('canal')(e); persist({ canal: e.target.value }) }}>{CANAIS.map(c => <option key={c} value={c}>{humano(c)}</option>)}</select></div>
          <div><label className="label-uppercase block mb-1.5">Status</label><select className="input" value={form.status} onChange={(e) => { set('status')(e); persist({ status: e.target.value }) }}>{STATUS.map(s => <option key={s} value={s}>{humano(s)}</option>)}</select></div>
          <div><label className="label-uppercase block mb-1.5">Publicar em</label><input type="datetime-local" className="input" value={form.data_publicacao} onChange={set('data_publicacao')} onBlur={() => persist({ data_publicacao: form.data_publicacao ? new Date(form.data_publicacao).toISOString() : null })} /></div>
        </div>
      </div>

      {/* Ações */}
      <div className="flex flex-wrap gap-2">
        <button className="btn-secondary" onClick={gerarTarefa} disabled={criandoTarefa}><IconTarefas width={14} height={14} /> {criandoTarefa ? 'Gerando…' : 'Gerar tarefa'}</button>
        <button className="btn-secondary" onClick={adicionarAoCalendar}>
          {noCalendar ? <IconCheck width={14} height={14} /> : <IconCalendar width={14} height={14} />} {noCalendar ? 'No Google Calendar' : 'Adicionar ao Google Calendar'}
        </button>
        <button className="btn-secondary" onClick={() => ctx?.openDrawer?.({ id })}>Mídia &amp; publicação</button>
        <div className="flex-1" />
        <button className="btn-secondary" onClick={() => navigate('/marketing/biblioteca')}>Concluir</button>
      </div>

      {/* Editor de blocos */}
      <div className="card overflow-hidden">
        <Suspense fallback={<div className="p-8 text-center text-gray text-[13px]">Carregando editor…</div>}>
          <ConteudoPageEditor conteudoId={id} initialContent={pagina} template={TEMPLATE_POST} />
        </Suspense>
      </div>
    </div>
  )
}
