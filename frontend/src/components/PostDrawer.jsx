/**
 * PostDrawer.jsx — o post aberto, no mesmo formato da aba Tarefa.
 *
 * Substitui o ConteudoDrawer (1.100 linhas, abas de produção/mídia/preview) por
 * uma folha só: título, propriedades em linha e a página de blocos embaixo.
 * A regra é a mesma da tarefa — o que é metadado fica no topo, e todo o resto
 * (roteiro, copy, ideia solta) vive na página, onde dá para escrever à vontade.
 *
 * A página persiste em conteudo_workspace.pagina_json pelo ConteudoPageEditor,
 * que já existia e só não estava sendo usado aqui.
 */

import { lazy, Suspense, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { toast } from '../lib/toast'
import { IconX } from './Icons.jsx'

const ConteudoPageEditor = lazy(() => import('./ConteudoPageEditor.jsx'))

const STATUS = [
  { v: 'ideia',    l: 'Ideia' },
  { v: 'producao', l: 'Produção' },
  { v: 'agendado', l: 'Agendado' },
  { v: 'postado',  l: 'Postado' },
]
const CANAIS  = ['instagram', 'linkedin', 'youtube', 'blog', 'tiktok']
const TIPOS   = ['post', 'carrossel', 'reel', 'video', 'artigo']

/* Esqueleto de post — só entra quando a página está vazia, para a pessoa não
   encarar uma folha em branco. */
const MODELO = [
  { type: 'heading', props: { level: 2 }, content: 'Gancho' },
  { type: 'paragraph', content: '' },
  { type: 'heading', props: { level: 2 }, content: 'Roteiro' },
  { type: 'paragraph', content: '' },
  { type: 'heading', props: { level: 2 }, content: 'Legenda' },
  { type: 'paragraph', content: '' },
]

const soData = (v) => (v ? String(v).slice(0, 10) : '')

export default function PostDrawer({ open, conteudo, statusInicial, onClose, onSaved }) {
  const [form, setForm] = useState(null)
  const [salvando, setSalvando] = useState(false)
  const [pagina, setPagina] = useState(null)
  const [carregandoPagina, setCarregandoPagina] = useState(false)
  // Mesma expansão do drawer de tarefa: escrever roteiro em coluna de 820px
  // é apertado, e é aqui que o texto longo do post é escrito.
  const [expanded, setExpanded] = useState(false)

  const id = conteudo?.id ?? null

  // conteudo === null significa post NOVO — o form nasce vazio, já na coluna
  // de onde a pessoa clicou. Sem este ramo o drawer não abria para criar.
  useEffect(() => {
    if (!open) return
    setForm({
      titulo: conteudo?.titulo ?? '',
      status: conteudo?.status ?? statusInicial ?? 'ideia',
      canal: conteudo?.canal ?? 'instagram',
      tipo: conteudo?.tipo ?? 'post',
      data_publicacao: soData(conteudo?.data_publicacao),
    })
  }, [open, conteudo, statusInicial])

  // Página de blocos — só existe depois que o post foi salvo uma vez.
  useEffect(() => {
    if (!open || !id) { setPagina(null); return }
    let vivo = true
    setCarregandoPagina(true)
    supabase.from('conteudo_workspace').select('pagina_json').eq('conteudo_id', id).maybeSingle()
      .then(({ data }) => {
        if (!vivo) return
        setPagina(data?.pagina_json ?? null)
        setCarregandoPagina(false)
      })
    return () => { vivo = false }
  }, [open, id])

  useEffect(() => {
    if (!open) return
    const onTecla = (e) => { if (e.key === 'Escape') onClose?.() }
    window.addEventListener('keydown', onTecla)
    return () => window.removeEventListener('keydown', onTecla)
  }, [open, onClose])

  if (!open || !form) return null

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function salvar() {
    if (!form.titulo.trim()) { toast.error('O post precisa de um título.'); return }
    setSalvando(true)
    try {
      const payload = {
        titulo: form.titulo.trim(),
        status: form.status,
        canal: form.canal,
        tipo: form.tipo,
        data_publicacao: form.data_publicacao || null,
        updated_at: new Date().toISOString(),
      }
      const q = id
        ? supabase.from('conteudos').update(payload).eq('id', id).select().single()
        : supabase.from('conteudos').insert(payload).select().single()
      const { data, error } = await q
      if (error) throw error
      toast.success('Post salvo')
      onSaved?.(data)
    } catch (e) {
      toast.error(e.message ?? 'Não consegui salvar.')
    } finally {
      setSalvando(false)
    }
  }

  async function excluir() {
    if (!id) return
    if (!confirm('Excluir este post? A página de conteúdo vai junto.')) return
    const { error } = await supabase.from('conteudos').delete().eq('id', id)
    if (error) { toast.error(error.message); return }
    onSaved?.({ id, _deleted: true })
    onClose?.()
  }

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      <div className="flex-1 bg-[#141B2E]/60 backdrop-blur-sm" />
      <aside
        onClick={(e) => e.stopPropagation()}
        className={[
          'painel-concreto h-full flex flex-col animate-[slideIn_0.2s_ease-out] transition-[width] duration-200',
          expanded ? 'w-[calc(100vw-250px)] max-w-none' : 'w-full max-w-[820px]',
        ].join(' ')}
        style={{ '--trilho': expanded ? '1600px' : '100%' }}
      >
        <div className="px-5 py-3 border-b divisor-concreto flex items-center justify-between shrink-0">
          <span className="label-uppercase">{id ? 'Post' : 'Novo post'}</span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setExpanded((v) => !v)}
              className="text-gray hover:text-text-primary p-1.5 rounded hover:bg-[#F3F6FC]"
              aria-label={expanded ? 'Recolher' : 'Expandir'}
              title={expanded ? 'Recolher' : 'Expandir para a janela'}
            >
              {expanded ? (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 9L4 4M9 9V5M9 9H5M15 9l5-5M15 9V5M15 9h4M9 15l-5 5M9 15v4M9 15H5M15 15l5 5M15 15v4M15 15h4" /></svg>
              ) : (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 3h6v6M21 3l-7 7M9 21H3v-6M3 21l7-7" /></svg>
              )}
            </button>
            <button onClick={onClose} aria-label="Fechar"
              className="text-gray hover:text-text-primary p-1.5 rounded hover:bg-[#F3F6FC]">
              <IconX width={18} height={18} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="trilho-pagina px-6 py-7">
            <input
              className="w-full bg-transparent outline-none font-display font-bold text-[27px] leading-tight text-text-primary placeholder:text-gray/35"
              value={form.titulo}
              onChange={set('titulo')}
              placeholder="Sem título"
              autoFocus={!id}
            />

            <div className="mt-5 pt-5 border-t divisor-concreto space-y-2.5">
              <div className="linha-prop">
                <span className="rotulo-prop">Etapa</span>
                <select className="campo" value={form.status} onChange={set('status')}>
                  {STATUS.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}
                </select>
              </div>
              <div className="linha-prop">
                <span className="rotulo-prop">Canal</span>
                <select className="campo" value={form.canal} onChange={set('canal')}>
                  {CANAIS.map((c) => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}
                </select>
              </div>
              <div className="linha-prop">
                <span className="rotulo-prop">Formato</span>
                <select className="campo" value={form.tipo} onChange={set('tipo')}>
                  {TIPOS.map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
                </select>
              </div>
              <div className="linha-prop">
                <span className="rotulo-prop">Publicar em</span>
                <input type="date" className="campo" value={form.data_publicacao} onChange={set('data_publicacao')} />
              </div>
            </div>
          </div>

          {/* Página de blocos — o corpo do post mora aqui. */}
          {id ? (
            <div className="border-t divisor-concreto">
              {carregandoPagina ? (
                <div className="text-sm text-gray px-6 py-4 trilho-pagina">Carregando editor…</div>
              ) : (
                <Suspense fallback={<div className="text-sm text-gray px-6 py-4 trilho-pagina">Carregando editor…</div>}>
                  <div className="trilho-pagina">
                    <ConteudoPageEditor key={id} conteudoId={id} initialContent={pagina} template={MODELO} />
                  </div>
                </Suspense>
              )}
            </div>
          ) : (
            <div className="border-t divisor-concreto">
              <div className="trilho-pagina px-6 py-5 text-[13px] text-gray">
                Salve o post para abrir a página de conteúdo.
              </div>
            </div>
          )}
        </div>

        <div className="shrink-0 border-t divisor-concreto bg-[#FFFFFF] px-6 py-3 flex items-center justify-between gap-2">
          {id ? (
            <button type="button" className="text-[13px] text-red hover:underline" onClick={excluir}>
              Excluir post
            </button>
          ) : <span />}
          <div className="flex gap-2">
            <button type="button" className="btn-secondary" onClick={onClose}>Fechar</button>
            <button type="button" className="btn-primary" onClick={salvar} disabled={salvando || !form.titulo.trim()}>
              {salvando ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        </div>
      </aside>
    </div>
  )
}
