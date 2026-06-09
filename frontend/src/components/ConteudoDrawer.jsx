import { useEffect, useRef, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { tenantPath } from '../lib/tenant'
import { fmtDataCurta as fmtData } from '../lib/formatters'
import { AutoSaveBadge } from '../lib/useAutoSave.jsx'
import CanalIcon from './CanalIcon.jsx'
import { IconX, IconPlus } from './Icons.jsx'
import Lightbox from 'yet-another-react-lightbox'
import 'yet-another-react-lightbox/styles.css'
import { createEvent, updateEvent, deleteEvent } from '../lib/googleCalendar.js'
import { publishIGPhoto, publishIGReel, getIGInsights } from '../lib/metaGraph.js'
import { gerarCopyIA } from '../lib/iaMarketing.js'
import { toast } from '../lib/toast'

// Botão "✨ Gerar com IA" — chama a Edge Function e devolve o texto via onResult
function BotaoIA({ campo, local, onResult, tom }) {
  const [loading, setLoading] = useState(false)
  async function gerar() {
    if (!local?.titulo) { toast.error('Preencha o título primeiro — a IA usa ele como base.'); return }
    setLoading(true)
    try {
      const texto = await gerarCopyIA({
        campo,
        titulo: local.titulo,
        tipo: local.tipo,
        canal: local.canal,
        pilar: local.pilar,
        tom,
      })
      if (texto) { onResult(texto); toast.success('Gerado com IA ✨') }
    } catch (e) {
      toast.error(e.message)
    } finally {
      setLoading(false)
    }
  }
  return (
    <button type="button" onClick={gerar} disabled={loading}
      className="text-[11px] font-semibold px-2 py-0.5 rounded-full border transition-colors disabled:opacity-50"
      style={{ borderColor: '#7C3CFF55', color: '#7C3CFF', background: '#7C3CFF10' }}>
      {loading ? '✨ Gerando…' : '✨ Gerar com IA'}
    </button>
  )
}

// ─── constantes ──────────────────────────────────────────────────────────────
const TIPOS = ['post','reels','stories','carrossel','video_curto','video_longo','email','artigo']
const CANAIS = ['instagram','linkedin','youtube','tiktok','email','whatsapp']
const PILARES = ['ia_no_trabalho','empreender_com_ia','citizen_developer']
const FORMATOS = ['feed','stories','reels','carrossel','video_curto','video_longo']
const STATUS_OPT = ['ideia','roteiro','producao','revisao','agendado','postado']
const STATUS_CLS = {
  ideia:     'bg-white/10 text-gray',
  roteiro:   'bg-yellow/15 text-yellow',
  producao:  'bg-blue/15 text-blue-light',
  revisao:   'bg-yellow/15 text-yellow',
  agendado:  'bg-green/15 text-green',
  postado:   'bg-green/15 text-green',
}
const hoje = () => new Date().toISOString().slice(0, 10)

// Benchmarks de engajamento por canal (bom / ótimo %)
const BENCH = {
  instagram: [3, 6], linkedin: [2, 5], tiktok: [5, 10],
  youtube: [40, 60], default: [2, 5],
}
const engCor = (canal, pct) => {
  const [bom, otimo] = BENCH[canal] ?? BENCH.default
  if (pct >= otimo) return 'text-green'
  if (pct >= bom)   return 'text-yellow'
  return 'text-red'
}

// ─── hook debounce para auto-save de campo individual ────────────────────────
function useFieldSave(conteudoId, field, initialValue, delay = 900) {
  const [val, setVal] = useState(initialValue ?? '')
  const [status, setStatus] = useState('idle') // idle | saving | saved | error
  const timer = useRef(null)
  const mounted = useRef(false)

  useEffect(() => {
    setVal(initialValue ?? '')
    mounted.current = false
  }, [conteudoId, field])

  const onChange = useCallback((e) => {
    const newVal = typeof e === 'string' ? e : e.target.value
    setVal(newVal)
    if (!mounted.current) { mounted.current = true; return }
    if (!conteudoId) return
    clearTimeout(timer.current)
    setStatus('saving')
    timer.current = setTimeout(async () => {
      const { error } = await supabase.from('conteudos').update({ [field]: newVal || null, updated_at: new Date().toISOString() }).eq('id', conteudoId)
      setStatus(error ? 'error' : 'saved')
      if (!error) setTimeout(() => setStatus('idle'), 2000)
    }, delay)
  }, [conteudoId, field, delay])

  // Define o valor programaticamente (ex: geração por IA) e salva já, sem debounce/guard
  const setValue = useCallback((newVal) => {
    setVal(newVal)
    mounted.current = true
    if (!conteudoId) return
    clearTimeout(timer.current)
    setStatus('saving')
    ;(async () => {
      const { error } = await supabase.from('conteudos').update({ [field]: newVal || null, updated_at: new Date().toISOString() }).eq('id', conteudoId)
      setStatus(error ? 'error' : 'saved')
      if (!error) setTimeout(() => setStatus('idle'), 2000)
    })()
  }, [conteudoId, field])

  return { val, onChange, status, setValue }
}

// ─── componente principal ────────────────────────────────────────────────────
export default function ConteudoDrawer({ open, onClose, conteudo, onSaved, onDelete, googleToken, metaAccount }) {
  const [aba, setAba] = useState('producao')
  const [local, setLocal] = useState(null) // cópia local do conteúdo
  const [savingMeta, setSavingMeta] = useState(false)
  const [midias, setMidias] = useState([])
  const [loadingMidias, setLoadingMidias] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [lightbox, setLightbox] = useState({ open: false, index: 0 })

  const isEdit = Boolean(conteudo?.id)

  useEffect(() => {
    if (!open) return
    setAba('producao')
    setLocal(conteudo ? { ...conteudo } : {
      titulo: '', tipo: 'post', canal: 'instagram', pilar: '', formato: 'feed',
      status: 'ideia', data_publicacao: '', roteiro: '', copy: '', legenda: '',
      hashtags: '', cta: '', notas_producao: '', link_post: '', kpi_alcance: 0,
      kpi_impressoes: 0, kpi_engajamento: 0, kpi_curtidas: 0, kpi_comentarios: 0,
      kpi_compartilhamentos: 0, kpi_salvamentos: 0, kpi_cliques_link: 0,
      kpi_visualizacoes: 0, kpi_retencao_pct: '', kpi_leads_gerados: 0,
      kpi_seguidores_ganhos: 0, kpi_notas: '',
    })
  }, [open, conteudo?.id])

  useEffect(() => {
    if (open && aba === 'midia' && conteudo?.id) loadMidias()
  }, [open, aba, conteudo?.id])

  useEffect(() => {
    if (!open) return
    const esc = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [open, onClose])

  async function loadMidias() {
    setLoadingMidias(true)
    const { data } = await supabase.from('conteudo_midias').select('*').eq('conteudo_id', conteudo.id).order('ordem')
    setLoadingMidias(false)
    setMidias(data ?? [])
  }

  async function salvarMeta(e) {
    e?.preventDefault()
    if (!local?.titulo?.trim()) return
    setSavingMeta(true)
    const payload = {
      titulo: local.titulo.trim(), tipo: local.tipo || null, canal: local.canal || null,
      pilar: local.pilar || null, formato: local.formato || null, status: local.status,
      data_publicacao: local.data_publicacao || null,
    }
    let data
    if (isEdit) {
      const { data: d } = await supabase.from('conteudos').update({ ...payload, updated_at: new Date().toISOString() }).eq('id', conteudo.id).select().single()
      data = d
    } else {
      const { data: d } = await supabase.from('conteudos').insert(payload).select().single()
      data = d
    }

    // ── Sync Google Calendar ─────────────────────────────────────────────
    if (data && googleToken && data.data_publicacao) {
      try {
        const conteudoParaSync = { ...data }
        if (data.google_calendar_event_id) {
          // Atualizar evento existente
          await updateEvent(googleToken, data.google_calendar_event_id, conteudoParaSync)
        } else {
          // Criar novo evento e salvar o eventId
          const eventId = await createEvent(googleToken, conteudoParaSync)
          if (eventId) {
            await supabase.from('conteudos').update({ google_calendar_event_id: eventId }).eq('id', data.id)
            data = { ...data, google_calendar_event_id: eventId }
          }
        }
        setLocal(l => ({ ...l, google_calendar_event_id: data.google_calendar_event_id }))
      } catch (gcErr) {
        console.warn('[Google Calendar] Erro ao sincronizar:', gcErr.message)
      }
    }
    // ────────────────────────────────────────────────────────────────────

    setSavingMeta(false)
    if (data) { onSaved?.(data); if (!isEdit) onClose?.() }
  }

  async function handleUpload(files) {
    if (!conteudo?.id || !files?.length) return
    setUploading(true)
    for (const file of files) {
      const ext = file.name.split('.').pop().toLowerCase()
      const isVideo = ['mp4','mov','avi','webm'].includes(ext)
      const isImage = ['jpg','jpeg','png','gif','webp'].includes(ext)
      const tipo = isVideo ? 'video' : isImage ? 'imagem' : 'documento'
      const path = tenantPath(conteudo.id, `${Date.now()}-${file.name}`)
      const { error: upErr } = await supabase.storage.from('conteudo-midias').upload(path, file, { contentType: file.type, upsert: false })
      if (upErr) { console.error(upErr); continue }
      const { data: urlData } = supabase.storage.from('conteudo-midias').getPublicUrl(path)
      await supabase.from('conteudo_midias').insert({
        conteudo_id: conteudo.id, nome: file.name, tipo, storage_path: path,
        url_publica: urlData?.publicUrl, tamanho_bytes: file.size,
        ordem: midias.length,
      })
    }
    setUploading(false)
    loadMidias()
  }

  async function removerMidia(midia) {
    if (!confirm(`Remover "${midia.nome}"?`)) return
    await supabase.storage.from('conteudo-midias').remove([midia.storage_path])
    await supabase.from('conteudo_midias').delete().eq('id', midia.id)
    loadMidias()
  }

  async function salvarKPI(campo, valor) {
    if (!conteudo?.id) return
    const numVal = campo === 'kpi_retencao_pct' ? parseFloat(valor) || null : parseInt(valor) || 0
    await supabase.from('conteudos').update({ [campo]: numVal, updated_at: new Date().toISOString() }).eq('id', conteudo.id)
    setLocal(l => ({ ...l, [campo]: numVal }))
    onSaved?.({ ...local, [campo]: numVal })
  }

  async function salvarLinkPost(link) {
    if (!conteudo?.id) return
    const payload = { link_post: link || null, data_postagem_real: link ? new Date().toISOString() : null }
    if (link) payload.status = 'postado'
    await supabase.from('conteudos').update({ ...payload, updated_at: new Date().toISOString() }).eq('id', conteudo.id)
    setLocal(l => ({ ...l, ...payload }))
    onSaved?.({ ...local, ...payload })
  }

  async function excluir() {
    if (!isEdit || !confirm('Excluir este conteúdo?')) return
    // Remover do Google Calendar antes de deletar
    if (googleToken && local?.google_calendar_event_id) {
      try { await deleteEvent(googleToken, local.google_calendar_event_id) }
      catch (e) { console.warn('[Google Calendar] Erro ao remover evento:', e.message) }
    }
    await supabase.from('conteudos').delete().eq('id', conteudo.id)
    onDelete?.({ ...conteudo, _deleted: true })
    onClose?.()
  }

  if (!open) return null

  const imagens = midias.filter(m => m.tipo === 'imagem')

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      <div className="flex-1 bg-black/60 backdrop-blur-sm" />
      <aside onClick={e => e.stopPropagation()}
        className="w-full max-w-[680px] bg-surface border-l border-border h-full flex flex-col shadow-2xl animate-[slideIn_0.2s_ease-out]">

        {/* Header */}
        <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0 flex-1">
            {local?.canal && <div className="flex items-center gap-2 mb-1"><CanalIcon canal={local.canal} size={16} /><span className="label-uppercase">{local.canal}</span></div>}
            <h3 className="font-display font-bold text-[15px] truncate">{local?.titulo || (isEdit ? 'Editar conteúdo' : 'Novo conteúdo')}</h3>
            {local?.status && <span className={`badge text-[11px] mt-1 ${STATUS_CLS[local.status] ?? ''}`}>{local.status}</span>}
          </div>
          <div className="flex items-center gap-2">
            {isEdit && <button onClick={excluir} className="text-[12px] text-red hover:underline">Excluir</button>}
            <button onClick={onClose} className="text-gray hover:text-white p-1.5 rounded hover:bg-surface-2"><IconX width={18} height={18} /></button>
          </div>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 border-b border-border flex gap-1 shrink-0">
          {[['producao','Produção'],['midia','Mídia'],['pos','Pós-postagem']].map(([id, label]) => (
            <button key={id} onClick={() => setAba(id)}
              className={['px-4 py-2 text-[13px] font-medium border-b-2 -mb-px transition-colors',
                aba === id ? 'text-white border-blue' : 'text-gray border-transparent hover:text-white'].join(' ')}>
              {label}
            </button>
          ))}
        </div>

        {/* Conteúdo */}
        <div className="flex-1 overflow-y-auto p-5">
          {aba === 'producao' && (
            <ProducaoTab local={local} setLocal={setLocal} conteudoId={conteudo?.id}
              isEdit={isEdit} savingMeta={savingMeta} onSalvar={salvarMeta} onSaved={onSaved} />
          )}
          {aba === 'midia' && (
            <MidiaTab midias={midias} loading={loadingMidias} uploading={uploading}
              onUpload={handleUpload} onRemover={removerMidia} isEdit={isEdit}
              lightbox={lightbox} setLightbox={setLightbox}
              imagens={imagens} />
          )}
          {aba === 'pos' && (
            <PosTab
              conteudo={conteudo}
              local={local}
              setLocal={setLocal}
              onSalvarLink={salvarLinkPost}
              onSalvarKPI={salvarKPI}
              onSaved={onSaved}
              metaAccount={metaAccount}
              midias={midias}
            />
          )}
        </div>

        <style>{`@keyframes slideIn { from { transform:translateX(100%); } to { transform:translateX(0); } }`}</style>
      </aside>

      {lightbox.open && (
        <Lightbox open slides={imagens.map(m => ({ src: m.url_publica }))}
          index={lightbox.index} close={() => setLightbox(l => ({ ...l, open: false }))} />
      )}
    </div>
  )
}

// ─── aba PRODUÇÃO ─────────────────────────────────────────────────────────────
function ProducaoTab({ local, setLocal, conteudoId, isEdit, savingMeta, onSalvar, onSaved }) {
  const roteiro   = useFieldSave(conteudoId, 'roteiro',          local?.roteiro)
  const copy      = useFieldSave(conteudoId, 'copy',             local?.copy)
  const legenda   = useFieldSave(conteudoId, 'legenda',          local?.legenda)
  const hashtags  = useFieldSave(conteudoId, 'hashtags',         local?.hashtags)
  const cta       = useFieldSave(conteudoId, 'cta',              local?.cta)
  const notas     = useFieldSave(conteudoId, 'notas_producao',   local?.notas_producao)

  const anyStatus = [roteiro.status, copy.status, legenda.status, hashtags.status, cta.status, notas.status]
    .find(s => s === 'saving') ?? [roteiro.status, copy.status].find(s => s === 'saved') ?? 'idle'

  const sel = (k) => (e) => setLocal(l => ({ ...l, [k]: e.target.value }))

  return (
    <form onSubmit={onSalvar} className="space-y-5">
      {/* Badge auto-save */}
      {isEdit && <div className="flex justify-end"><AutoSaveBadge status={anyStatus} /></div>}

      {/* Identificação */}
      <section className="space-y-3">
        <div className="label-uppercase text-blue-light">Identificação</div>
        <div>
          <label className="label-uppercase block mb-2">Título*</label>
          <input required className="input" value={local?.titulo ?? ''} onChange={sel('titulo')} placeholder="Qual o tema deste conteúdo?" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label-uppercase block mb-2">Tipo</label>
            <select className="input" value={local?.tipo ?? ''} onChange={sel('tipo')}>
              {TIPOS.map(t => <option key={t} value={t}>{t}</option>)}
            </select></div>
          <div><label className="label-uppercase block mb-2">Canal</label>
            <select className="input" value={local?.canal ?? ''} onChange={sel('canal')}>
              {CANAIS.map(c => <option key={c} value={c}>{c}</option>)}
            </select></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label-uppercase block mb-2">Pilar</label>
            <select className="input" value={local?.pilar ?? ''} onChange={sel('pilar')}>
              <option value="">— nenhum —</option>
              {PILARES.map(p => <option key={p} value={p}>{p.replace(/_/g,' ')}</option>)}
            </select></div>
          <div><label className="label-uppercase block mb-2">Status</label>
            <select className="input" value={local?.status ?? 'ideia'} onChange={sel('status')}>
              {STATUS_OPT.map(s => <option key={s} value={s}>{s}</option>)}
            </select></div>
        </div>
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="label-uppercase">Data de publicação</label>
            {local?.google_calendar_event_id && (
              <span className="flex items-center gap-1 text-[11px] text-green">
                <span>📅</span> Sincronizado no Google Agenda
              </span>
            )}
          </div>
          <input type="datetime-local" className="input" value={local?.data_publicacao?.slice(0,16) ?? ''} onChange={sel('data_publicacao')} />
        </div>

        {/* Agendamento automático no Instagram */}
        {local?.canal === 'instagram' && (
          <div className="rounded-input border px-3 py-2.5 text-[12px] space-y-1"
            style={
              local?.status === 'agendado'
                ? { borderColor: 'rgba(36,64,255,.35)', background: 'rgba(36,64,255,.06)' }
                : { borderColor: 'var(--border, #2a2a2e)', background: 'transparent' }
            }>
            {local?.status === 'agendado' ? (
              <>
                <div className="text-blue-light font-medium flex items-center gap-1.5">
                  <span>🤖</span> Publicação automática agendada
                </div>
                <p className="text-gray">
                  No horário da <strong>data de publicação</strong> o post será enviado ao Instagram
                  automaticamente. Requisitos: Instagram conectado + <strong>1 mídia anexada</strong>
                  {' '}(aba Mídia) + legenda. O sistema verifica a cada 5 minutos.
                </p>
              </>
            ) : (
              <p className="text-gray">
                💡 Para <strong>agendar a publicação automática</strong> no Instagram, mude o status
                para <strong>"agendado"</strong> e defina a data/hora acima.
              </p>
            )}
            {local?.agendamento_erro && (
              <div className="mt-1 text-red text-[11px] bg-red/10 border border-red/20 rounded px-2 py-1.5">
                ⚠️ Última tentativa falhou: {local.agendamento_erro}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Botão salvar identificação */}
      <div className="flex gap-2">
        <button type="submit" className="btn-primary" disabled={savingMeta}>
          {savingMeta ? 'Salvando…' : isEdit ? 'Atualizar identificação' : 'Criar conteúdo'}
        </button>
      </div>

      {/* Texto — só exibido após criar */}
      {isEdit && (
        <section className="space-y-4 border-t border-border pt-5">
          <div className="label-uppercase text-blue-light">Roteiro e Copy</div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="label-uppercase">Roteiro completo</label>
              <BotaoIA campo="roteiro" local={local} onResult={roteiro.setValue} />
            </div>
            <p className="text-[10px] text-gray mb-2">Estrutura do vídeo ou conteúdo</p>
            <textarea className="input min-h-[140px] font-mono text-[12px]" value={roteiro.val} onChange={roteiro.onChange}
              placeholder={'0:00 — Gancho\n0:15 — Desenvolvimento\n0:45 — CTA'} />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="label-uppercase">Copy / Narração principal</label>
              <BotaoIA campo="copy" local={local} onResult={copy.setValue} />
            </div>
            <textarea className="input min-h-[100px]" value={copy.val} onChange={copy.onChange}
              placeholder="Texto principal ou narração…" />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="label-uppercase">Legenda final</label>
              <div className="flex items-center gap-2">
                <BotaoIA campo="legenda" local={local} onResult={legenda.setValue} />
                <button type="button" onClick={() => { navigator.clipboard.writeText(legenda.val); toast.success('Legenda copiada') }}
                  className="text-[11px] text-blue-light hover:underline">Copiar</button>
              </div>
            </div>
            <textarea className="input min-h-[80px]" value={legenda.val} onChange={legenda.onChange}
              placeholder="Legenda com emojis e hashtags para publicar…" />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="label-uppercase">Hashtags</label>
              <BotaoIA campo="hashtags" local={local} onResult={hashtags.setValue} />
            </div>
            <input className="input" value={hashtags.val} onChange={hashtags.onChange}
              placeholder="#ia #chatgpt #empreendedorismo…" />
            {hashtags.val && (
              <div className="flex flex-wrap gap-1 mt-2">
                {hashtags.val.split(/\s+/).filter(Boolean).map(h => (
                  <span key={h} className="badge bg-blue/10 text-blue-light text-[11px]">{h}</span>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="label-uppercase block mb-2">CTA — Call-to-action</label>
            <input className="input" value={cta.val} onChange={cta.onChange}
              placeholder="Ex: Salva esse post! | Link na bio | Comenta aqui" />
          </div>

          <div>
            <label className="label-uppercase block mb-2">Notas de produção</label>
            <textarea className="input min-h-[60px]" value={notas.val} onChange={notas.onChange}
              placeholder="Anotações internas…" />
          </div>
        </section>
      )}
    </form>
  )
}

// ─── aba MÍDIA ────────────────────────────────────────────────────────────────
function MidiaTab({ midias, loading, uploading, onUpload, onRemover, isEdit, lightbox, setLightbox, imagens }) {
  const dropRef = useRef(null)
  const [dragOver, setDragOver] = useState(false)

  function onDrop(e) {
    e.preventDefault(); setDragOver(false)
    onUpload([...e.dataTransfer.files])
  }

  if (!isEdit) return (
    <div className="card p-8 text-center text-sm text-gray">
      Salve o conteúdo primeiro para poder adicionar mídias.
    </div>
  )

  return (
    <div className="space-y-5">
      {/* Drop zone */}
      <div ref={dropRef} onDragOver={e => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)} onDrop={onDrop}
        className={['border-2 border-dashed rounded-card p-8 text-center transition-colors cursor-pointer',
          dragOver ? 'border-blue bg-blue/10' : 'border-border hover:border-blue/50'].join(' ')}>
        <div className="text-3xl mb-2">🎬</div>
        <div className="text-[13px] text-gray mb-3">Arraste arquivos aqui ou clique para selecionar</div>
        <div className="text-[11px] text-gray mb-4">Imagens: JPG PNG GIF WEBP · Vídeos: MP4 MOV AVI</div>
        <label className="btn-secondary cursor-pointer">
          {uploading ? 'Enviando…' : '+ Selecionar arquivos'}
          <input type="file" multiple className="hidden" disabled={uploading}
            accept="image/*,video/*,.mp4,.mov,.avi"
            onChange={e => onUpload([...e.target.files])} />
        </label>
      </div>

      {loading ? <div className="card h-40 animate-pulse" /> : midias.length === 0 ? (
        <div className="text-center text-[12px] text-gray py-4">Nenhuma mídia ainda.</div>
      ) : (
        <div className="space-y-4">
          {/* Grade de imagens */}
          {imagens.length > 0 && (
            <div>
              <div className="label-uppercase mb-3">Imagens ({imagens.length})</div>
              <div className="grid grid-cols-3 gap-2">
                {imagens.map((m, idx) => (
                  <div key={m.id} className="relative group rounded-card overflow-hidden border border-border aspect-square bg-surface-2">
                    <img src={m.url_publica} alt={m.nome} className="w-full h-full object-cover cursor-pointer"
                      onClick={() => setLightbox({ open: true, index: idx })} />
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-2 transition-opacity">
                      <button onClick={() => window.open(m.url_publica, '_blank')}
                        className="text-[11px] text-white bg-blue/80 px-2 py-1 rounded">download</button>
                      <button onClick={() => onRemover(m)}
                        className="text-[11px] text-white bg-red/80 px-2 py-1 rounded">remover</button>
                    </div>
                    <div className="absolute bottom-0 left-0 right-0 bg-black/70 px-2 py-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className="text-[9px] text-white truncate">{m.nome}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Vídeos */}
          {midias.filter(m => m.tipo === 'video').map(m => (
            <div key={m.id} className="card overflow-hidden">
              <video controls className="w-full bg-black max-h-[300px]" src={m.url_publica}>
                <source src={m.url_publica} />
                Seu browser não suporta vídeo HTML5.
              </video>
              <div className="p-3 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[12px] font-medium">{m.nome}</div>
                  <div className="text-[10px] text-gray">
                    {m.tamanho_bytes ? `${(m.tamanho_bytes/1024/1024).toFixed(1)} MB` : ''} · vídeo
                  </div>
                </div>
                <div className="flex gap-2">
                  <a href={m.url_publica} target="_blank" rel="noreferrer" className="text-[11px] text-blue-light hover:underline">download</a>
                  <button onClick={() => onRemover(m)} className="text-[11px] text-red hover:underline">remover</button>
                </div>
              </div>
            </div>
          ))}

          {/* Documentos */}
          {midias.filter(m => m.tipo === 'documento').map(m => (
            <div key={m.id} className="card p-3 flex items-center gap-3">
              <span className="text-2xl">📎</span>
              <div className="flex-1 min-w-0">
                <div className="text-[12px] font-medium truncate">{m.nome}</div>
                <div className="text-[10px] text-gray">{m.tamanho_bytes ? `${(m.tamanho_bytes/1024/1024).toFixed(2)} MB` : ''}</div>
              </div>
              <div className="flex gap-2">
                <a href={m.url_publica} target="_blank" rel="noreferrer" className="text-[11px] text-blue-light hover:underline">baixar</a>
                <button onClick={() => onRemover(m)} className="text-[11px] text-red hover:underline">remover</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ─── aba PÓS-POSTAGEM ────────────────────────────────────────────────────────
function PosTab({ conteudo, local, setLocal, onSalvarLink, onSalvarKPI, onSaved, metaAccount, midias }) {
  const [link, setLink]           = useState(conteudo?.link_post ?? '')
  const [savingLink, setSavingLink] = useState(false)

  // Publicação Instagram
  const [publishing, setPublishing]   = useState(false)
  const [publishProgress, setPublishProgress] = useState(null) // null | {step, pct}
  const [publishError, setPublishError] = useState('')

  // Sync de métricas
  const [syncingInsights, setSyncingInsights] = useState(false)
  const [syncMsg, setSyncMsg]   = useState('')
  const [syncError, setSyncError] = useState('')

  useEffect(() => setLink(conteudo?.link_post ?? ''), [conteudo?.id])

  async function handleLinkSave() {
    setSavingLink(true)
    await onSalvarLink(link)
    setSavingLink(false)
  }

  // ── Publicar no Instagram ──────────────────────────────────────────────────
  async function handlePublishIG() {
    if (!metaAccount?.pageToken || !metaAccount?.igUserId) {
      setPublishError('Conecte o Instagram no header da página de Marketing.')
      return
    }
    if (!conteudo?.id) { setPublishError('Salve o conteúdo primeiro.'); return }

    setPublishError('')
    setPublishing(true)
    setPublishProgress({ step: 'Buscando mídia…', pct: 5 })

    try {
      // Busca mídias do conteúdo
      const { data: mediasData } = await supabase
        .from('conteudo_midias').select('*')
        .eq('conteudo_id', conteudo.id).order('ordem').limit(10)

      const imagens = (mediasData ?? []).filter(m => m.tipo === 'imagem')
      const videos  = (mediasData ?? []).filter(m => m.tipo === 'video')

      // Monta legenda: legenda do campo ou copy + hashtags
      const legenda = local?.legenda
        || [local?.copy, local?.hashtags].filter(Boolean).join('\n\n')
        || local?.titulo || ''

      let result

      if (videos.length > 0) {
        // Publica como Reel (primeiro vídeo)
        const videoUrl = videos[0].url_publica
        if (!videoUrl) throw new Error('URL pública do vídeo não encontrada.')
        result = await publishIGReel(
          metaAccount.pageToken,
          metaAccount.igUserId,
          videoUrl,
          legenda,
          ({ step, pct }) => setPublishProgress({ step, pct })
        )
      } else if (imagens.length > 0) {
        // Publica como foto (primeira imagem)
        const imageUrl = imagens[0].url_publica
        if (!imageUrl) throw new Error('URL pública da imagem não encontrada.')
        setPublishProgress({ step: 'Publicando foto…', pct: 50 })
        result = await publishIGPhoto(
          metaAccount.pageToken,
          metaAccount.igUserId,
          imageUrl,
          legenda
        )
        setPublishProgress({ step: 'Concluído', pct: 100 })
      } else {
        throw new Error(
          'Nenhuma mídia encontrada. Adicione uma imagem ou vídeo na aba Mídia antes de publicar.'
        )
      }

      // Salva media_id e permalink no banco
      const now = new Date().toISOString()
      const updatePayload = {
        ig_media_id:  result.mediaId,
        ig_permalink: result.permalink,
        ig_synced_at: now,
        status:        'postado',
        data_postagem_real: now,
        link_post:    result.permalink ?? link,
        updated_at:   now,
      }
      await supabase.from('conteudos').update(updatePayload).eq('id', conteudo.id)
      setLocal(l => ({ ...l, ...updatePayload }))
      setLink(result.permalink ?? link)
      onSaved?.({ ...local, ...updatePayload })

      setPublishProgress({ step: '✅ Publicado com sucesso!', pct: 100 })
      setTimeout(() => setPublishProgress(null), 3000)
    } catch (err) {
      setPublishError(err.message ?? 'Erro ao publicar no Instagram')
      setPublishProgress(null)
    } finally {
      setPublishing(false)
    }
  }

  // ── Buscar métricas do Meta ────────────────────────────────────────────────
  async function handleSyncInsights() {
    const mediaId = local?.ig_media_id
    if (!metaAccount?.pageToken) {
      setSyncError('Conecte o Instagram no header da página de Marketing.')
      return
    }
    if (!mediaId) {
      setSyncError('Este conteúdo não foi publicado via ERP — ig_media_id ausente.')
      return
    }

    setSyncingInsights(true)
    setSyncMsg('')
    setSyncError('')

    try {
      // Determina tipo de mídia para usar métricas corretas
      const mediaType = ['reels','video_curto','video_longo'].includes(local?.tipo) ? 'REELS' : 'IMAGE'
      const kpis = await getIGInsights(metaAccount.pageToken, mediaId, mediaType)

      if (Object.keys(kpis).filter(k => !k.startsWith('_')).length === 0) {
        throw new Error('Nenhuma métrica retornada pela API. O post pode ser muito recente.')
      }

      // Salva todos os KPIs no banco
      const now = new Date().toISOString()
      const kpiPayload = { ...kpis, ig_synced_at: now, updated_at: now }
      delete kpiPayload._taxaEngajamento
      await supabase.from('conteudos').update(kpiPayload).eq('id', conteudo.id)
      setLocal(l => ({ ...l, ...kpis }))

      const total = Object.keys(kpis).filter(k => !k.startsWith('_')).length
      setSyncMsg(`✅ ${total} métricas sincronizadas${kpis._taxaEngajamento ? ` · Engajamento: ${kpis._taxaEngajamento}%` : ''}`)
      onSaved?.({ ...local, ...kpis })
    } catch (err) {
      setSyncError(err.message ?? 'Erro ao buscar métricas')
    } finally {
      setSyncingInsights(false)
    }
  }

  const alcance    = local?.kpi_alcance    ?? 0
  const impressoes = local?.kpi_impressoes ?? 0
  const eng        = local?.kpi_engajamento ?? 0
  const salv       = local?.kpi_salvamentos ?? 0
  const cliques    = local?.kpi_cliques_link ?? 0
  const canal      = local?.canal ?? 'default'

  const taxaEng  = alcance  > 0 ? ((eng / alcance) * 100).toFixed(1) : null
  const taxaSalv = alcance  > 0 ? ((salv / alcance) * 100).toFixed(1) : null
  const taxaClk  = impressoes > 0 ? ((cliques / impressoes) * 100).toFixed(2) : null

  const canPublishIG = canal === 'instagram' && !!metaAccount?.pageToken && !publishing
  const hasIGMediaId = !!local?.ig_media_id

  const KPIS_GRID = [
    { campo: 'kpi_alcance',              label: 'Alcance',             icone: '👁' },
    { campo: 'kpi_impressoes',           label: 'Impressões',          icone: '📡' },
    { campo: 'kpi_engajamento',          label: 'Engajamento total',   icone: '❤' },
    { campo: 'kpi_curtidas',             label: 'Curtidas',            icone: '👍' },
    { campo: 'kpi_comentarios',          label: 'Comentários',         icone: '💬' },
    { campo: 'kpi_compartilhamentos',    label: 'Compartilhamentos',   icone: '🔁' },
    { campo: 'kpi_salvamentos',          label: 'Salvamentos',         icone: '🔖' },
    { campo: 'kpi_cliques_link',         label: 'Cliques no link',     icone: '🔗' },
    { campo: 'kpi_visualizacoes',        label: 'Visualizações',       icone: '▶' },
    { campo: 'kpi_leads_gerados',        label: 'Leads gerados',       icone: '🎯' },
    { campo: 'kpi_seguidores_ganhos',    label: 'Seguidores ganhos',   icone: '➕' },
  ]

  return (
    <div className="space-y-6">

      {/* ── Banner de status ──────────────────────────────────────────────── */}
      {local?.status !== 'postado' ? (
        <div className="p-3 rounded-input bg-yellow/10 border border-yellow/30 text-yellow text-[12px]">
          ⏳ Este conteúdo ainda não foi marcado como postado. Publique abaixo ou cole o link manualmente.
        </div>
      ) : local?.ig_media_id ? (
        <div className="p-3 rounded-input bg-green/10 border border-green/30 text-green text-[12px] flex items-center gap-2">
          <span>📸</span>
          <span>Publicado via ERP · ID: <code className="font-mono text-[11px]">{local.ig_media_id}</code></span>
          {local?.ig_synced_at && (
            <span className="ml-auto text-[10px] opacity-70">Sync: {fmtData(local.ig_synced_at)}</span>
          )}
        </div>
      ) : null}

      {/* ── Publicar no Instagram ─────────────────────────────────────────── */}
      {canal === 'instagram' && local?.status !== 'postado' && (
        <div className="space-y-3 border border-border rounded-card p-4">
          <div className="flex items-center justify-between">
            <div className="label-uppercase text-blue-light">Publicar via API do Instagram</div>
            {!metaAccount && (
              <span className="text-[11px] text-gray">Conecte o Instagram no cabeçalho</span>
            )}
          </div>

          {metaAccount && (
            <div className="text-[12px] text-gray flex items-center gap-2">
              <span>📸</span>
              <span>Conta: <strong className="text-white">@{metaAccount.igUsername}</strong></span>
              <span className="opacity-50">·</span>
              <span>Página: {metaAccount.pageName}</span>
            </div>
          )}

          {/* Barra de progresso */}
          {publishProgress && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-gray">{publishProgress.step}</span>
                <span className="text-blue-light">{publishProgress.pct}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-border overflow-hidden">
                <div
                  className="h-full bg-blue rounded-full transition-all duration-500"
                  style={{ width: `${publishProgress.pct}%` }}
                />
              </div>
            </div>
          )}

          {publishError && (
            <div className="text-[12px] text-red bg-red/10 border border-red/30 rounded-input p-3 whitespace-pre-line">
              ⚠️ {publishError}
            </div>
          )}

          <button
            onClick={handlePublishIG}
            disabled={!canPublishIG || publishing}
            className={['flex items-center gap-2 px-4 py-2.5 rounded-input text-[13px] font-semibold transition-all',
              canPublishIG
                ? 'bg-gradient-to-r from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white hover:opacity-90'
                : 'bg-surface-2 text-gray cursor-not-allowed border border-border',
            ].join(' ')}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
              <defs>
                <linearGradient id="ig-btn" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#fff"/><stop offset="100%" stopColor="#fff"/>
                </linearGradient>
              </defs>
              <rect x="2" y="2" width="20" height="20" rx="5" stroke="white" strokeWidth="2"/>
              <circle cx="12" cy="12" r="4" stroke="white" strokeWidth="2"/>
              <circle cx="17.5" cy="6.5" r="1.2" fill="white"/>
            </svg>
            {publishing ? 'Publicando…' : 'Publicar no Instagram agora'}
          </button>

          <p className="text-[10px] text-gray">
            Será usada a primeira mídia da aba Mídia. Vídeos são publicados como Reels.
          </p>
        </div>
      )}

      {/* ── Link do post ──────────────────────────────────────────────────── */}
      <div className="space-y-3">
        <div className="label-uppercase text-blue-light">Link do post</div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input className="input flex-1" placeholder="https://instagram.com/p/..." value={link}
            onChange={e => setLink(e.target.value)} />
          <div className="flex gap-2">
            <button onClick={handleLinkSave} disabled={savingLink} className="btn-primary whitespace-nowrap flex-1 sm:flex-none">
              {savingLink ? 'Salvando…' : 'Salvar'}
            </button>
            {link && <a href={link} target="_blank" rel="noreferrer" className="btn-secondary whitespace-nowrap flex-1 sm:flex-none text-center">Abrir</a>}
          </div>
        </div>
        {local?.data_postagem_real && (
          <div className="text-[11px] text-gray">Postado em: {fmtData(local.data_postagem_real)}</div>
        )}
      </div>

      {/* ── KPIs de Performance ───────────────────────────────────────────── */}
      <div className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="label-uppercase text-blue-light">KPIs de Performance</div>

          {/* Botão sync Meta Insights */}
          {canal === 'instagram' && local?.status === 'postado' && (
            <div className="flex items-center gap-2">
              {hasIGMediaId ? (
                <button
                  onClick={handleSyncInsights}
                  disabled={syncingInsights}
                  className="flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1.5 rounded-input border transition-all"
                  style={{
                    background: 'linear-gradient(135deg, #F58529, #DD2A7B)',
                    color: 'white', border: 'none',
                    opacity: syncingInsights ? 0.7 : 1,
                    cursor: syncingInsights ? 'not-allowed' : 'pointer',
                  }}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M21 2v6h-6M3 12a9 9 0 0 1 15-6.7L21 8M3 22v-6h6M21 12a9 9 0 0 1-15 6.7L3 16"/>
                  </svg>
                  {syncingInsights ? 'Buscando…' : 'Sync Meta Insights'}
                </button>
              ) : (
                <span className="text-[10px] text-gray">Publique via ERP para sincronizar métricas</span>
              )}
            </div>
          )}

          {!hasIGMediaId && (
            <div className="badge bg-blue/10 text-blue-light text-[10px]">Preenchimento manual</div>
          )}
        </div>

        {/* Feedback sync */}
        {syncMsg && (
          <div className="text-[12px] text-green bg-green/10 border border-green/30 rounded-input p-3">{syncMsg}</div>
        )}
        {syncError && (
          <div className="text-[12px] text-red bg-red/10 border border-red/30 rounded-input p-3">⚠️ {syncError}</div>
        )}

        <div className="grid grid-cols-2 gap-3">
          {KPIS_GRID.map(({ campo, label, icone }) => (
            <div key={campo} className="bg-surface-2 border border-border rounded-input p-3">
              <label className="text-[10px] text-gray block mb-1">{icone} {label}</label>
              <input type="number" min="0" className="bg-transparent outline-none text-[14px] font-display font-bold w-full"
                key={`${conteudo?.id}-${campo}-${local?.[campo]}`}
                defaultValue={local?.[campo] ?? 0}
                onBlur={e => onSalvarKPI(campo, e.target.value)}
                onKeyDown={e => e.key === 'Enter' && e.target.blur()} />
            </div>
          ))}
          <div className="bg-surface-2 border border-border rounded-input p-3">
            <label className="text-[10px] text-gray block mb-1">⏱ Retenção média %</label>
            <input type="number" min="0" max="100" step="0.1" className="bg-transparent outline-none text-[14px] font-display font-bold w-full"
              key={`${conteudo?.id}-retencao-${local?.kpi_retencao_pct}`}
              defaultValue={local?.kpi_retencao_pct ?? ''}
              onBlur={e => onSalvarKPI('kpi_retencao_pct', e.target.value)} />
          </div>
        </div>

        {/* Notas */}
        <div>
          <label className="label-uppercase block mb-2">Notas sobre performance</label>
          <textarea className="input min-h-[70px]" defaultValue={local?.kpi_notas ?? ''}
            placeholder="O que funcionou? O que melhorar?"
            onBlur={e => onSalvarKPI('kpi_notas', e.target.value)} />
        </div>

        {/* Taxas calculadas */}
        {alcance > 0 && (
          <div className="border border-border rounded-input p-4 space-y-2">
            <div className="label-uppercase mb-3">Taxas calculadas</div>
            {[
              { label: 'Taxa de engajamento', val: taxaEng,  suffix: '%', cor: taxaEng  ? engCor(canal, parseFloat(taxaEng))  : 'text-gray' },
              { label: 'Taxa de salvamento',  val: taxaSalv, suffix: '%', cor: 'text-white' },
              { label: 'Taxa de clique',      val: taxaClk,  suffix: '%', cor: 'text-white' },
            ].filter(r => r.val).map(r => (
              <div key={r.label} className="flex items-center justify-between text-[12px]">
                <span className="text-gray">{r.label}</span>
                <span className={`font-display font-bold ${r.cor}`}>{r.val}{r.suffix}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
