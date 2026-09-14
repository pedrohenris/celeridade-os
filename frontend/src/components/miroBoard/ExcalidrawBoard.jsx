/**
 * ExcalidrawBoard.jsx — Celeridade Board v2, baseado no Excalidraw (open-source, MIT).
 * Persiste 100% no Supabase (miro_boards.canvas_data) → conhecimento fica DENTRO do
 * Celeridade OS (alimenta a memória organizacional). Auto-save com debounce.
 *
 * Props: { boardId }  → abre esse board.
 *        { projetoId } → acha o quadro do projeto (ou cria um) e abre.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Excalidraw, FONT_FAMILY } from '@excalidraw/excalidraw'
import '@excalidraw/excalidraw/index.css'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../hooks/useAuth.jsx'

// Fonte "lápis/giz" (hand-drawn) como padrão pra texto novo.
const FONTE_MAO = FONT_FAMILY.Excalifont || FONT_FAMILY.Virgil || 1

function assinatura(elements) {
  let s = ''
  for (const e of elements) s += e.id + ':' + e.version + ';'
  return s
}
function limparAppState(a) {
  if (!a) return {}
  return { viewBackgroundColor: a.viewBackgroundColor, gridModeEnabled: a.gridModeEnabled, currentItemFontFamily: a.currentItemFontFamily }
}
const VAZIO = { elements: [], appState: {}, files: {} }

export default function ExcalidrawBoard({ boardId, projetoId }) {
  const { user, empresaId } = useAuth()
  const [initialData, setInitialData] = useState(undefined) // undefined = carregando
  const [status, setStatus] = useState('idle')              // idle | saving | saved
  const [full, setFull] = useState(false)                   // tela cheia
  const idRef = useRef(boardId ?? null)
  const latest = useRef(null)
  const savedSig = useRef('')
  const timer = useRef(null)
  const salvarRef = useRef(null)
  const apiRef = useRef(null)
  const wrapRef = useRef(null)
  const rafRef = useRef(0)

  // Recalcula os offsets do canvas — corrige o clique "deslocado" quando há
  // cabeçalho/abas acima do board ou quando a página rola num container.
  const agendarRefresh = useCallback(() => {
    if (rafRef.current) return
    rafRef.current = requestAnimationFrame(() => { rafRef.current = 0; apiRef.current?.refresh() })
  }, [])

  // Resolve o board (por id, ou acha/cria pelo projeto) e carrega o conteúdo.
  useEffect(() => {
    let cancel = false
    ;(async () => {
      let id = boardId
      if (!id && projetoId) {
        const { data: existentes } = await supabase.from('miro_boards')
          .select('id').eq('projeto_id', projetoId).order('created_at').limit(1)
        if (existentes && existentes[0]) {
          id = existentes[0].id
        } else {
          const { data: novo, error } = await supabase.from('miro_boards')
            .insert({ projeto_id: projetoId, titulo: 'Quadro do projeto', canvas_data: VAZIO,
                      created_by: user?.id ?? null, empresa_id: empresaId ?? undefined })
            .select('id').single()
          if (error || !novo) { if (!cancel) setInitialData({ ...VAZIO }); return }
          id = novo.id
        }
      }
      if (!id) { if (!cancel) setInitialData({ ...VAZIO }); return }
      idRef.current = id
      const { data } = await supabase.from('miro_boards').select('canvas_data').eq('id', id).maybeSingle()
      if (cancel) return
      const cd = data?.canvas_data
      const ok = cd && Array.isArray(cd.elements)
      const elements = ok ? cd.elements : []
      savedSig.current = assinatura(elements)
      setInitialData({
        elements,
        appState: { gridModeEnabled: true, ...(ok ? (cd.appState || {}) : {}), currentItemFontFamily: FONTE_MAO },
        files: ok ? (cd.files || {}) : {},
        scrollToContent: true,
      })
    })()
    return () => { cancel = true; if (timer.current) clearTimeout(timer.current) }
  }, [boardId, projetoId, user?.id, empresaId])

  // Offset fix: refresh ao montar (após layout assentar) e em scroll/resize.
  useEffect(() => {
    if (initialData === undefined) return
    const t1 = setTimeout(agendarRefresh, 120)
    const t2 = setTimeout(agendarRefresh, 500)
    const onMove = () => agendarRefresh()
    window.addEventListener('scroll', onMove, true) // capture: pega scroll de qualquer container
    window.addEventListener('resize', onMove)
    let ro
    if (wrapRef.current && 'ResizeObserver' in window) { ro = new ResizeObserver(onMove); ro.observe(wrapRef.current) }
    return () => {
      clearTimeout(t1); clearTimeout(t2)
      window.removeEventListener('scroll', onMove, true); window.removeEventListener('resize', onMove)
      ro && ro.disconnect(); if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [initialData, agendarRefresh])

  // Ao entrar/sair da tela cheia, o container muda de tamanho → refresh.
  useEffect(() => { agendarRefresh() }, [full, agendarRefresh])

  const salvar = useCallback(async () => {
    const l = latest.current, id = idRef.current
    if (!l || !id) return
    const s = assinatura(l.elements)
    if (s === savedSig.current) { setStatus((st) => (st === 'saving' ? 'saved' : st)); return }
    setStatus('saving')
    const payload = { elements: l.elements, appState: limparAppState(l.appState), files: l.files || {} }
    const { error } = await supabase.from('miro_boards')
      .update({ canvas_data: payload, updated_at: new Date().toISOString() }).eq('id', id)
    if (!error) { savedSig.current = s; setStatus('saved') } else setStatus('idle')
  }, [])
  salvarRef.current = salvar

  const onChange = useCallback((elements, appState, files) => {
    latest.current = { elements, appState, files }
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => salvarRef.current?.(), 1200)
  }, [])

  useEffect(() => () => { if (timer.current) { clearTimeout(timer.current); salvarRef.current?.() } }, [])

  if (initialData === undefined) return <div className="card p-10 text-center text-gray text-sm">Carregando quadro…</div>

  const botaoFull = () => (
    <button
      onClick={() => setFull((f) => !f)}
      title={full ? 'Sair da tela cheia' : 'Tela cheia'}
      style={{ display: 'grid', placeItems: 'center', width: '2.25rem', height: '2.25rem', border: 'none',
        background: 'transparent', color: '#1b1b1f', cursor: 'pointer', borderRadius: '.5rem' }}
      onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(0,0,0,.06)')}
      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
    >
      {full ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 3v3a3 3 0 0 1-3 3H3M21 9h-3a3 3 0 0 1-3-3V3M3 15h3a3 3 0 0 1 3 3v3M15 21v-3a3 3 0 0 1 3-3h3"/></svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9V5a2 2 0 0 1 2-2h4M21 9V5a2 2 0 0 0-2-2h-4M3 15v4a2 2 0 0 0 2 2h4M21 15v4a2 2 0 0 1-2 2h-4"/></svg>
      )}
    </button>
  )

  const wrapStyle = full
    ? { position: 'fixed', inset: 0, zIndex: 9999, height: '100vh', width: '100vw', background: '#fff' }
    : { height: 'calc(100vh - 196px)', minHeight: 540, position: 'relative' }

  return (
    <div ref={wrapRef} className={full ? '' : 'card p-0 overflow-hidden'} style={wrapStyle}>
      <div style={{ position: 'absolute', bottom: 14, right: 16, zIndex: 5, pointerEvents: 'none' }}>
        {status !== 'idle' && (
          <span style={{
            fontSize: 11, fontWeight: 700, padding: '5px 11px', borderRadius: 999,
            background: status === 'saving' ? '#FFF3CD' : '#E6F7EF',
            color: status === 'saving' ? '#8A6D00' : '#0E7A4E',
            boxShadow: '0 2px 8px rgba(0,0,0,.08)',
          }}>
            {status === 'saving' ? 'Salvando…' : 'Salvo ✓'}
          </span>
        )}
      </div>
      <Excalidraw
        excalidrawAPI={(api) => { apiRef.current = api }}
        initialData={initialData}
        onChange={onChange}
        langCode="pt-BR"
        theme="light"
        renderTopRightUI={botaoFull}
      />
    </div>
  )
}
