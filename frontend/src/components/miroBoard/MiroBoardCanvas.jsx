/**
 * MiroBoardCanvas.jsx — Canvas Celeridade Board
 *
 * Recursos:
 * - Canvas infinito: ⌘+Scroll = zoom · Espaço+Drag = pan · scroll normal = pan
 * - Ferramentas: select, conector/seta, pencil, rect, círculo, texto, sticky, imagem
 * - Setas ancoradas: arraste do handle azul (N/S/L/O) de qualquer forma para conectar
 * - Fontes: Normal (Inter) · Negrito (Inter Bold) · Chalk (Caveat)
 * - Resize via Transformer, link clicável, paste de imagem, undo/redo, auto-save, export PNG
 */
import { useEffect, useRef, useState, useCallback } from 'react'
import {
  Stage, Layer, Rect, Circle, Text, Line,
  Arrow as KonvaArrow, Group, Image as KonvaImage, Transformer,
} from 'react-konva'
import { supabase } from '../../lib/supabase'

// ── Constantes ────────────────────────────────────────────────────────────────

const TOOLS = [
  { key: 'select',    icon: '↖',  label: 'Selecionar (V)'       },
  { key: 'arrow',     icon: '↗',  label: 'Conector / Seta (A)'  },
  { key: 'pencil',    icon: '✏️', label: 'Desenhar (P)'         },
  { key: 'rectangle', icon: '▭',  label: 'Retângulo (R)'        },
  { key: 'circle',    icon: '○',  label: 'Círculo (C)'          },
  { key: 'text',      icon: 'T',  label: 'Texto (T)'            },
  { key: 'sticky',    icon: '🟨', label: 'Sticky (S)'           },
  { key: 'image',     icon: '🖼️', label: 'Imagem (I)'           },
]

const CORES = ['#0F172A', '#3B82F6', '#7C3AED', '#00C875', '#FDAB3D', '#E2445C', '#14B8A6']
const CORES_STICKY = ['#FEF08A', '#BAE6FD', '#BBF7D0', '#FBCFE8', '#DDD6FE', '#FED7AA']

const FONT_OPTIONS = [
  { key: 'normal', fontFamily: 'Inter, sans-serif', fontStyle: 'normal', fontWeight: 400, label: 'Aa', title: 'Normal'       },
  { key: 'bold',   fontFamily: 'Inter, sans-serif', fontStyle: 'bold',   fontWeight: 700, label: 'Aa', title: 'Negrito'      },
  { key: 'chalk',  fontFamily: 'Caveat, cursive',   fontStyle: 'normal', fontWeight: 400, label: 'Aa', title: 'Chalk / Lápis'},
]

const MIN_SCALE    = 0.08
const MAX_SCALE    = 6
const SCALE_FACTOR = 1.09
const ANCHOR_HIT_PX = 22   // distância de snap em px de tela

let elementCounter = 0
const genId = () => `el-${Date.now()}-${++elementCounter}`

// ── Geometria dos anchors ─────────────────────────────────────────────────────

function getAnchors(el) {
  if (!el) return []
  if (el.type === 'circle') {
    return [
      { a: 'top',    x: el.x,        y: el.y - el.r  },
      { a: 'right',  x: el.x + el.r, y: el.y         },
      { a: 'bottom', x: el.x,        y: el.y + el.r  },
      { a: 'left',   x: el.x - el.r, y: el.y         },
    ]
  }
  const x = el.x ?? 0, y = el.y ?? 0
  const w = el.w ?? 120, h = el.h ?? 40
  return [
    { a: 'top',    x: x + w / 2, y: y         },
    { a: 'right',  x: x + w,     y: y + h / 2 },
    { a: 'bottom', x: x + w / 2, y: y + h     },
    { a: 'left',   x: x,         y: y + h / 2 },
  ]
}

function getAnchorPt(el, a) {
  const all = getAnchors(el)
  return all.find(p => p.a === a) ?? all[0] ?? { x: el.x ?? 0, y: el.y ?? 0 }
}

/** Retorna o anchor mais próximo de (wx, wy) se dentro do limiar em px de tela */
function nearestAnchor(el, wx, wy, scale) {
  const list = getAnchors(el)
  let best = null, bestD = Infinity
  for (const p of list) {
    const dx = (p.x - wx) * scale, dy = (p.y - wy) * scale
    const d = Math.sqrt(dx * dx + dy * dy)
    if (d < bestD) { bestD = d; best = p }
  }
  return bestD <= ANCHOR_HIT_PX ? best : null
}

// ── URLImage ──────────────────────────────────────────────────────────────────

function URLImage({ src, ...props }) {
  const [img, setImg] = useState(null)
  useEffect(() => {
    if (!src) return
    const im = new window.Image()
    im.crossOrigin = 'anonymous'
    im.src = src
    im.onload = () => setImg(im)
    im.onerror = () => setImg(null)
  }, [src])
  if (!img) return null
  return <KonvaImage image={img} {...props} />
}

// ── Componente principal ──────────────────────────────────────────────────────

export default function MiroBoardCanvas({ projetoId, boardId: boardIdProp, fullHeight = false }) {
  const stageRef       = useRef(null)
  const containerRef   = useRef(null)
  const transformerRef = useRef(null)
  const shapeRefs      = useRef({})
  const fileInputRef   = useRef(null)
  const panRef         = useRef(null)   // { mx, my, px, py } — início do pan

  // Viewport
  const [stagePos,   setStagePos]   = useState({ x: 0, y: 0 })
  const [stageScale, setStageScale] = useState(1)
  const [spaceHeld,  setSpaceHeld]  = useState(false)

  // Ferramentas / estilo
  const [tool,    setTool]    = useState('select')
  const [cor,     setCor]     = useState('#3B82F6')
  const [fontKey, setFontKey] = useState('normal')

  // Canvas
  const [elements,     setElements]     = useState([])
  const [isDrawing,    setIsDrawing]    = useState(false)
  const [selectedId,   setSelectedId]   = useState(null)
  const [history,      setHistory]      = useState([[]])
  const [historyStep,  setHistoryStep]  = useState(0)
  const [boardId,      setBoardId]      = useState(boardIdProp ?? null)
  const [saveStatus,   setSaveStatus]   = useState('idle')
  const [size,         setSize]         = useState({ w: 800, h: 600 })

  // Texto
  const [editingText,  setEditingText]  = useState(null)

  // Link
  const [showLinkInput, setShowLinkInput] = useState(false)
  const [linkValue,     setLinkValue]     = useState('')

  // Setas
  const [hoveredId,    setHoveredId]    = useState(null)
  const [drawingArrow, setDrawingArrow] = useState(null) // {fromId, fromA, toX, toY}

  const font = FONT_OPTIONS.find(f => f.key === fontKey) ?? FONT_OPTIONS[0]

  // ── Caveat font ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (document.getElementById('caveat-font')) return
    const lnk = document.createElement('link')
    lnk.id = 'caveat-font'; lnk.rel = 'stylesheet'
    lnk.href = 'https://fonts.googleapis.com/css2?family=Caveat:wght@400;700&display=swap'
    document.head.appendChild(lnk)
  }, [])

  // ── Resize ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    function upd() {
      if (!containerRef.current) return
      setSize({
        w: containerRef.current.clientWidth,
        h: fullHeight ? window.innerHeight - 180 : Math.max(500, window.innerHeight - 280),
      })
    }
    upd()
    window.addEventListener('resize', upd)
    return () => window.removeEventListener('resize', upd)
  }, [fullHeight])

  // ── Load board ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (boardIdProp) {
      ;(async () => {
        const { data } = await supabase.from('miro_boards').select('*').eq('id', boardIdProp).maybeSingle()
        if (data) { setBoardId(data.id); const o = data.canvas_data?.objects ?? []; setElements(o); setHistory([o]) }
      })()
      return
    }
    if (!projetoId) return
    ;(async () => {
      const { data } = await supabase.from('miro_boards').select('*').eq('projeto_id', projetoId).order('created_at').limit(1).maybeSingle()
      if (data) { setBoardId(data.id); const o = data.canvas_data?.objects ?? []; setElements(o); setHistory([o]) }
      else {
        const { data: n } = await supabase.from('miro_boards')
          .insert({ projeto_id: projetoId, titulo: 'Quadro do projeto', canvas_data: { objects: [], background: '#ffffff' } })
          .select().single()
        if (n) setBoardId(n.id)
      }
    })()
  }, [projetoId, boardIdProp])

  // ── Auto-save ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!boardId) return
    setSaveStatus('idle')
    const t = setTimeout(async () => {
      setSaveStatus('saving')
      const { error } = await supabase.from('miro_boards')
        .update({ canvas_data: { objects: elements } }).eq('id', boardId)
      setSaveStatus(error ? 'error' : 'saved')
      setTimeout(() => setSaveStatus('idle'), 1500)
    }, 2000)
    return () => clearTimeout(t)
  }, [elements, boardId])

  // ── Transformer ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!transformerRef.current) return
    const el = elements.find(e => e.id === selectedId)
    const node = shapeRefs.current[selectedId]
    if (selectedId && node && el?.type !== 'arrow' && el?.type !== 'line') {
      transformerRef.current.nodes([node])
      transformerRef.current.getLayer().batchDraw()
    } else {
      transformerRef.current.nodes([])
    }
  }, [selectedId, elements])

  // ── Link sync ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (selectedId) {
      const el = elements.find(e => e.id === selectedId)
      setLinkValue(el?.link ?? '')
    } else setShowLinkInput(false)
  }, [selectedId, elements])

  // ── History ────────────────────────────────────────────────────────────────
  const pushHistory = useCallback((next) => {
    const sl = history.slice(0, historyStep + 1)
    setHistory([...sl, next]); setHistoryStep(sl.length)
  }, [history, historyStep])

  function undo() {
    if (historyStep === 0) return
    const s = historyStep - 1; setHistoryStep(s); setElements(history[s]); setSelectedId(null)
  }
  function redo() {
    if (historyStep >= history.length - 1) return
    const s = historyStep + 1; setHistoryStep(s); setElements(history[s]); setSelectedId(null)
  }

  function deleteSelected() {
    if (!selectedId) return
    const next = elements.filter(el => {
      if (el.id === selectedId) return false
      if (el.type === 'arrow' && (el.fromId === selectedId || el.toId === selectedId)) return false
      return true
    })
    setElements(next); pushHistory(next); setSelectedId(null)
  }

  function aplicarLink() {
    if (!selectedId) return
    const next = elements.map(el => el.id === selectedId ? { ...el, link: linkValue.trim() || null } : el)
    setElements(next); pushHistory(next); setShowLinkInput(false)
  }

  // ── Coordenadas ────────────────────────────────────────────────────────────
  function screenToWorld(sx, sy) {
    return { x: (sx - stagePos.x) / stageScale, y: (sy - stagePos.y) / stageScale }
  }
  function worldToScreen(wx, wy) {
    return { x: wx * stageScale + stagePos.x, y: wy * stageScale + stagePos.y }
  }
  function getWorldPointer() {
    const stage = stageRef.current; if (!stage) return { x: 0, y: 0 }
    const p = stage.getPointerPosition(); if (!p) return { x: 0, y: 0 }
    return screenToWorld(p.x, p.y)
  }

  // ── Zoom (⌘+Scroll) ────────────────────────────────────────────────────────
  function handleWheel(e) {
    e.evt.preventDefault()
    const stage = stageRef.current; if (!stage) return
    const ptr = stage.getPointerPosition(); if (!ptr) return

    if (e.evt.metaKey || e.evt.ctrlKey) {
      const old = stageScale
      const dir = e.evt.deltaY < 0 ? 1 : -1
      const nxt = Math.min(MAX_SCALE, Math.max(MIN_SCALE, old * (dir > 0 ? SCALE_FACTOR : 1 / SCALE_FACTOR)))
      const wx = (ptr.x - stagePos.x) / old
      const wy = (ptr.y - stagePos.y) / old
      setStageScale(nxt)
      setStagePos({ x: ptr.x - wx * nxt, y: ptr.y - wy * nxt })
    } else {
      setStagePos(p => ({ x: p.x - e.evt.deltaX, y: p.y - e.evt.deltaY }))
    }
  }

  // ── Espaço = pan ───────────────────────────────────────────────────────────
  useEffect(() => {
    function kd(e) {
      if (e.code !== 'Space') return
      if (editingText) return
      const tag = document.activeElement?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      e.preventDefault(); setSpaceHeld(true)
    }
    function ku(e) {
      if (e.code !== 'Space') return
      setSpaceHeld(false); panRef.current = null
    }
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup',   ku)
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku) }
  }, [editingText])

  // ── Imagem ─────────────────────────────────────────────────────────────────
  async function uploadImagem(file) {
    if (!file?.type.startsWith('image/')) return
    const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${file.name}`
    const { error } = await supabase.storage.from('board-images').upload(path, file, { upsert: false })
    if (error) { alert('Erro ao subir imagem: ' + error.message); return }
    const { data } = supabase.storage.from('board-images').getPublicUrl(path)
    const c = screenToWorld(size.w / 2, size.h / 2)
    inserirImagem(data.publicUrl, c.x - 120, c.y - 90)
  }

  function inserirImagem(url, x, y, w = 240, h = 180) {
    const id = genId(); const novo = { id, type: 'image', x, y, w, h, src: url }
    const next = [...elements, novo]; setElements(next); pushHistory(next)
    setSelectedId(id); setTool('select')
  }

  // ── Paste ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    async function onPaste(e) {
      if (editingText) return
      const items = e.clipboardData?.items; if (!items) return
      for (const it of items) {
        if (it.type.startsWith('image/')) { e.preventDefault(); await uploadImagem(it.getAsFile()); return }
      }
      const txt = e.clipboardData.getData('text')
      if (txt && /^https?:\/\/.+\.(png|jpg|jpeg|gif|webp|svg)(\?.*)?$/i.test(txt)) {
        e.preventDefault()
        const c = screenToWorld(size.w / 2, size.h / 2)
        inserirImagem(txt, c.x - 120, c.y - 90)
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [editingText, elements, stagePos, stageScale, size])

  // ── Atalhos de teclado ─────────────────────────────────────────────────────
  useEffect(() => {
    function onKey(e) {
      if (editingText) return
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (e.code === 'Space') return

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) { e.preventDefault(); deleteSelected(); return }
      if (e.key === 'Escape') { setSelectedId(null); setEditingText(null); setShowLinkInput(false); setDrawingArrow(null); return }
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) { e.preventDefault(); undo(); return }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) { e.preventDefault(); redo(); return }

      // Tool shortcuts
      const k = e.key.toLowerCase()
      if (k === 'v') setTool('select')
      if (k === 'a') setTool('arrow')
      if (k === 'p') setTool('pencil')
      if (k === 'r') setTool('rectangle')
      if (k === 'c') setTool('circle')
      if (k === 't') setTool('text')
      if (k === 's') setTool('sticky')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedId, elements, editingText, history, historyStep])

  // ── Mouse handlers ─────────────────────────────────────────────────────────

  function handleMouseDown(e) {
    const pos = getWorldPointer()
    const onEmpty = e.target === stageRef.current

    // Pan com espaço
    if (spaceHeld) {
      const sp = stageRef.current?.getPointerPosition()
      if (sp) panRef.current = { mx: sp.x, my: sp.y, px: stagePos.x, py: stagePos.y }
      return
    }

    // Seta: início apenas via anchor (handleAnchorDown)
    if (tool === 'arrow') return

    if (tool === 'select') { if (onEmpty) setSelectedId(null); return }
    if (tool === 'image' && onEmpty) { fileInputRef.current?.click(); return }

    if (tool === 'text' && onEmpty) {
      const id = genId()
      const novo = { id, type: 'text', x: pos.x, y: pos.y, text: 'Digite...', fontSize: 18, fill: cor,
        fontFamily: font.fontFamily, fontStyle: font.fontStyle }
      const next = [...elements, novo]; setElements(next); pushHistory(next)
      setEditingText({ id, x: pos.x, y: pos.y, value: 'Digite...' })
      return
    }

    if (tool === 'sticky' && onEmpty) {
      const id = genId()
      const fc = CORES_STICKY[elements.filter(e => e.type === 'sticky').length % CORES_STICKY.length]
      const novo = { id, type: 'sticky', x: pos.x, y: pos.y, w: 160, h: 120, fill: fc, text: 'Nota...',
        fontFamily: font.fontFamily, fontStyle: font.fontStyle }
      const next = [...elements, novo]; setElements(next); pushHistory(next)
      return
    }

    setIsDrawing(true)
    const id = genId()
    if (tool === 'pencil') {
      setElements([...elements, { id, type: 'line', points: [pos.x, pos.y], stroke: cor, strokeWidth: 2.5 }])
    } else if (tool === 'rectangle') {
      setElements([...elements, { id, type: 'rect', x: pos.x, y: pos.y, w: 0, h: 0, stroke: cor, strokeWidth: 2, fill: `${cor}18` }])
    } else if (tool === 'circle') {
      setElements([...elements, { id, type: 'circle', x: pos.x, y: pos.y, r: 0, stroke: cor, strokeWidth: 2, fill: `${cor}18` }])
    }
  }

  function handleMouseMove(e) {
    const pos = getWorldPointer()

    // Pan
    if (spaceHeld && panRef.current) {
      const sp = stageRef.current?.getPointerPosition()
      if (!sp) return
      setStagePos({ x: panRef.current.px + sp.x - panRef.current.mx, y: panRef.current.py + sp.y - panRef.current.my })
      return
    }

    // Seta em progresso
    if (drawingArrow) {
      setDrawingArrow(p => p ? { ...p, toX: pos.x, toY: pos.y } : null)
      return
    }

    if (!isDrawing) return
    const last = elements[elements.length - 1]; if (!last) return
    const upd = [...elements]; const item = { ...last }
    if (item.type === 'line') item.points = [...item.points, pos.x, pos.y]
    else if (item.type === 'rect') { item.w = pos.x - item.x; item.h = pos.y - item.y }
    else if (item.type === 'circle') { const dx = pos.x - item.x, dy = pos.y - item.y; item.r = Math.sqrt(dx*dx+dy*dy) }
    upd[upd.length - 1] = item; setElements(upd)
  }

  function handleMouseUp() {
    // Finalizar seta
    if (drawingArrow) {
      const pos = getWorldPointer()
      let snap = null
      for (const el of elements) {
        if (el.id === drawingArrow.fromId) continue
        const a = nearestAnchor(el, pos.x, pos.y, stageScale)
        if (a) { snap = { id: el.id, a: a.a, x: a.x, y: a.y }; break }
      }
      const fromEl = elements.find(e => e.id === drawingArrow.fromId)
      const fromPt = fromEl ? getAnchorPt(fromEl, drawingArrow.fromA) : { x: drawingArrow.toX, y: drawingArrow.toY }
      const toX = snap?.x ?? pos.x, toY = snap?.y ?? pos.y
      if (Math.abs(toX - fromPt.x) > 8 || Math.abs(toY - fromPt.y) > 8) {
        const id = genId()
        const arEl = {
          id, type: 'arrow',
          fromId: drawingArrow.fromId, fromA: drawingArrow.fromA,
          toId: snap?.id ?? null, toA: snap?.a ?? null,
          fromX: fromPt.x, fromY: fromPt.y,
          toX, toY,
          stroke: cor, strokeWidth: 2,
        }
        const next = [...elements, arEl]; setElements(next); pushHistory(next)
      }
      setDrawingArrow(null); return
    }

    if (panRef.current) { panRef.current = null; return }
    if (!isDrawing) return
    setIsDrawing(false); pushHistory(elements)
  }

  // Anchor mouseDown (chamado pelos handles de anchor visíveis na seta tool)
  function handleAnchorDown(e, el, a) {
    e.cancelBubble = true
    const pt = getAnchorPt(el, a)
    setDrawingArrow({ fromId: el.id, fromA: a, toX: pt.x, toY: pt.y })
  }

  // ── Shape event handlers ────────────────────────────────────────────────────

  function handleDragEnd(id, e) {
    const next = elements.map(el => el.id === id ? { ...el, x: e.target.x(), y: e.target.y() } : el)
    setElements(next); pushHistory(next)
  }

  function handleTransformEnd(id, e) {
    const node = e.target; const sx = node.scaleX(), sy = node.scaleY()
    node.scaleX(1); node.scaleY(1)
    const next = elements.map(el => {
      if (el.id !== id) return el
      const u = { x: node.x(), y: node.y(), rotation: node.rotation() }
      if (el.type === 'rect' || el.type === 'sticky' || el.type === 'image') {
        u.w = Math.max(20, el.w * sx); u.h = Math.max(20, el.h * sy)
      } else if (el.type === 'circle') {
        u.r = Math.max(10, el.r * ((sx + sy) / 2))
      } else if (el.type === 'text') {
        u.fontSize = Math.max(8, (el.fontSize ?? 18) * sy)
      }
      return { ...el, ...u }
    })
    setElements(next); pushHistory(next)
  }

  function handleElClick(el) {
    if (spaceHeld) return
    if (tool !== 'select') return
    if (selectedId === el.id && el.link) { window.open(el.link, '_blank', 'noopener,noreferrer'); return }
    setSelectedId(el.id)
  }

  function commitTextEdit() {
    if (!editingText) return
    const next = elements.map(el => el.id === editingText.id ? { ...el, text: editingText.value || 'Texto' } : el)
    setElements(next); pushHistory(next); setEditingText(null)
  }

  function editStickyText(id, value) {
    setElements(elements.map(el => el.id === id ? { ...el, text: value } : el))
  }

  // ── Arrow points ───────────────────────────────────────────────────────────
  function getArrowPts(ar) {
    const fe = elements.find(e => e.id === ar.fromId)
    const te = elements.find(e => e.id === ar.toId)
    const fp = fe && ar.fromA ? getAnchorPt(fe, ar.fromA) : { x: ar.fromX, y: ar.fromY }
    const tp = te && ar.toA   ? getAnchorPt(te, ar.toA)   : { x: ar.toX,   y: ar.toY   }
    return [fp.x, fp.y, tp.x, tp.y]
  }

  // ── Helpers ────────────────────────────────────────────────────────────────
  function resetZoom() { setStageScale(1); setStagePos({ x: 0, y: 0 }) }
  function clearAll() { if (!confirm('Limpar todo o canvas?')) return; setElements([]); pushHistory([]); setSelectedId(null) }
  function exportPNG() {
    if (!stageRef.current) return
    const uri = stageRef.current.toDataURL({ pixelRatio: 2 })
    const a = document.createElement('a')
    a.download = `celeridade-board-${(boardId || 'export').slice(0, 8)}.png`
    a.href = uri; document.body.appendChild(a); a.click(); document.body.removeChild(a)
  }

  // ── Cursor ────────────────────────────────────────────────────────────────
  const cursor = spaceHeld
    ? (panRef.current ? 'grabbing' : 'grab')
    : tool === 'select' ? 'default' : 'crosshair'

  const selectedEl = elements.find(e => e.id === selectedId)
  const hoveredEl  = elements.find(e => e.id === hoveredId)

  // ── Grid dots (CSS, syncs with pan/zoom) ──────────────────────────────────
  const gridSize = 22 * stageScale
  const gridStyle = {
    backgroundColor: '#F8FAFC',
    backgroundImage: 'radial-gradient(circle, #CBD5E1 1.2px, transparent 1.2px)',
    backgroundSize:     `${gridSize}px ${gridSize}px`,
    backgroundPosition: `${stagePos.x % gridSize}px ${stagePos.y % gridSize}px`,
  }

  return (
    <div className="card overflow-hidden" style={{ background: '#F8FAFC' }}>

      {/* ── Toolbar ────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-1 px-3 py-2 border-b border-border flex-wrap bg-surface">
        {TOOLS.map((t) => (
          <button key={t.key} title={t.label}
            onClick={() => { setTool(t.key); if (t.key !== 'select') setSelectedId(null) }}
            className={[
              'w-8 h-8 rounded-input flex items-center justify-center text-[14px] transition-colors border',
              tool === t.key
                ? 'bg-blue text-white border-blue'
                : 'border-border text-gray hover:text-white hover:border-blue/40',
            ].join(' ')}
          >{t.icon}</button>
        ))}

        <div className="w-px h-6 bg-border mx-1" />

        {/* Cores */}
        {CORES.map(c => (
          <button key={c} onClick={() => setCor(c)}
            className="w-5 h-5 rounded-full border-2 flex-shrink-0 transition-transform"
            style={{ background: c, borderColor: cor === c ? '#0F172A' : 'transparent', transform: cor === c ? 'scale(1.25)' : 'none' }}
          />
        ))}

        {/* Fontes (só texto/sticky) */}
        {(tool === 'text' || tool === 'sticky') && (
          <>
            <div className="w-px h-6 bg-border mx-1" />
            {FONT_OPTIONS.map(f => (
              <button key={f.key} title={f.title}
                onClick={() => setFontKey(f.key)}
                className={[
                  'px-2 h-7 rounded-input border text-[13px] transition-colors',
                  fontKey === f.key
                    ? 'bg-blue/10 text-blue border-blue/40'
                    : 'border-border text-gray hover:text-white',
                ].join(' ')}
                style={{ fontFamily: f.fontFamily, fontWeight: f.fontWeight }}
              >{f.label}</button>
            ))}
          </>
        )}

        <div className="w-px h-6 bg-border mx-1" />

        {/* Undo/Redo */}
        <button onClick={undo} disabled={historyStep === 0} title="Desfazer (⌘Z)"
          className="text-[13px] px-2 py-1 rounded-input border border-border text-gray hover:text-white disabled:opacity-25">↶</button>
        <button onClick={redo} disabled={historyStep >= history.length - 1} title="Refazer"
          className="text-[13px] px-2 py-1 rounded-input border border-border text-gray hover:text-white disabled:opacity-25">↷</button>

        <div className="w-px h-6 bg-border mx-1" />

        {/* Zoom */}
        <button onClick={() => setStageScale(s => Math.min(MAX_SCALE, s * SCALE_FACTOR))}
          className="text-[13px] px-1.5 h-7 rounded-input border border-border text-gray hover:text-white" title="Zoom +">＋</button>
        <button onClick={resetZoom}
          className="text-[11px] px-2 h-7 rounded-input border border-border text-gray hover:text-white min-w-[46px] text-center" title="Resetar zoom">
          {Math.round(stageScale * 100)}%
        </button>
        <button onClick={() => setStageScale(s => Math.max(MIN_SCALE, s / SCALE_FACTOR))}
          className="text-[13px] px-1.5 h-7 rounded-input border border-border text-gray hover:text-white" title="Zoom -">－</button>

        <div className="w-px h-6 bg-border mx-1" />

        <button onClick={clearAll}
          className="text-[11px] px-2 h-7 rounded-input border border-border text-gray hover:text-red" title="Limpar canvas">🗑</button>

        <div className="flex-1" />

        <span className={[
          'text-[10px] uppercase tracking-wider mr-2',
          saveStatus === 'saving' ? 'text-gray' : saveStatus === 'saved' ? 'text-green' : saveStatus === 'error' ? 'text-red' : 'opacity-0',
        ].join(' ')}>
          {saveStatus === 'saving' ? 'Salvando…' : saveStatus === 'saved' ? '✓ Salvo' : saveStatus === 'error' ? 'Erro' : '—'}
        </span>

        <button onClick={exportPNG}
          className="text-[12px] px-3 h-7 rounded-input border border-blue text-blue hover:bg-blue/10 font-semibold">⬇ PNG</button>
      </div>

      {/* ── Painel contextual ──────────────────────────────────────────── */}
      {selectedEl && (
        <div className="flex items-center gap-2 px-3 py-2 border-b border-border bg-blue/5 flex-wrap">
          <span className="text-[11px] font-bold text-blue uppercase tracking-wider">{selectedEl.type}</span>
          <div className="w-px h-4 bg-border mx-1" />

          <button onClick={deleteSelected}
            className="text-[11px] px-3 py-1 rounded-input border border-red/40 text-red hover:bg-red/10 font-semibold">
            🗑 Deletar
          </button>

          {selectedEl.type !== 'arrow' && selectedEl.type !== 'line' && (
            <button onClick={() => setShowLinkInput(v => !v)}
              className={`text-[11px] px-3 py-1 rounded-input border font-semibold ${
                selectedEl.link ? 'border-green/50 text-green bg-green/10' : 'border-border text-gray hover:text-white'
              }`}>
              🔗 {selectedEl.link ? 'Editar link' : 'Adicionar link'}
            </button>
          )}

          {showLinkInput && (
            <>
              <input autoFocus placeholder="https://…" value={linkValue}
                onChange={e => setLinkValue(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && aplicarLink()}
                className="input flex-1 max-w-sm text-[12px] py-1" style={{ minWidth: 160 }} />
              <button onClick={aplicarLink} className="btn-primary text-[11px] py-1 px-3">Aplicar</button>
              {selectedEl.link && (
                <button onClick={() => { setLinkValue(''); aplicarLink() }}
                  className="text-[11px] px-2 text-gray hover:text-red">Remover</button>
              )}
            </>
          )}

          <span className="text-[10px] text-gray ml-auto italic hidden md:block">
            ⌘+Scroll zoom · ⎵+Drag pan · Arraste cantos p/ redimensionar
          </span>
        </div>
      )}

      {/* Hint bar quando space ativo */}
      {spaceHeld && (
        <div className="px-3 py-1 bg-blue/10 border-b border-blue/20 text-[11px] text-blue">
          ⎵ Pan ativo — arraste para mover o canvas
        </div>
      )}

      {/* ── Input file oculto ──────────────────────────────────────────── */}
      <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }}
        onChange={e => { const f = e.target.files?.[0]; if (f) uploadImagem(f); e.target.value = '' }} />

      {/* ── Canvas ────────────────────────────────────────────────────── */}
      <div ref={containerRef} className="relative overflow-hidden select-none"
        style={{ minHeight: 500, cursor, ...gridStyle }}>

        <Stage
          ref={stageRef}
          width={size.w} height={size.h}
          x={stagePos.x} y={stagePos.y}
          scaleX={stageScale} scaleY={stageScale}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onWheel={handleWheel}
          style={{ background: 'transparent' }}
        >
          <Layer>

            {/* ── Elementos ────────────────────────────────────────── */}
            {elements.map(el => {
              const draggable = tool === 'select' && !spaceHeld
                && el.type !== 'line' && el.type !== 'arrow'
              const setRef = node => {
                if (node) shapeRefs.current[el.id] = node
                else delete shapeRefs.current[el.id]
              }
              const commonProps = {
                ref: setRef, draggable, rotation: el.rotation ?? 0,
                onClick:  () => handleElClick(el),
                onTap:    () => handleElClick(el),
                onDragEnd: e => handleDragEnd(el.id, e),
                onTransformEnd: e => handleTransformEnd(el.id, e),
                onMouseEnter: () => { if (tool === 'arrow') setHoveredId(el.id) },
                onMouseLeave: () => { if (tool === 'arrow') setHoveredId(h => h === el.id ? null : h) },
              }

              // ── Seta conectora ──
              if (el.type === 'arrow') {
                return (
                  <KonvaArrow key={el.id}
                    points={getArrowPts(el)}
                    stroke={el.stroke ?? '#0F172A'} strokeWidth={el.strokeWidth ?? 2}
                    fill={el.stroke ?? '#0F172A'}
                    pointerLength={12} pointerWidth={8}
                    onClick={() => setSelectedId(el.id)}
                    onTap={() => setSelectedId(el.id)}
                    hitStrokeWidth={12}
                  />
                )
              }

              // ── Traço livre ──
              if (el.type === 'line') {
                return <Line key={el.id} points={el.points} stroke={el.stroke}
                  strokeWidth={el.strokeWidth} tension={0.5} lineCap="round" lineJoin="round" />
              }

              // ── Retângulo ──
              if (el.type === 'rect') {
                return <Rect key={el.id} x={el.x} y={el.y} width={el.w} height={el.h}
                  stroke={el.stroke} strokeWidth={el.strokeWidth} fill={el.fill} cornerRadius={4} {...commonProps} />
              }

              // ── Círculo ──
              if (el.type === 'circle') {
                return <Circle key={el.id} x={el.x} y={el.y} radius={el.r}
                  stroke={el.stroke} strokeWidth={el.strokeWidth} fill={el.fill} {...commonProps} />
              }

              // ── Texto ──
              if (el.type === 'text') {
                return (
                  <Text key={el.id} x={el.x} y={el.y} text={el.text}
                    fontSize={el.fontSize ?? 18} fill={el.fill}
                    fontFamily={el.fontFamily ?? 'Inter, sans-serif'}
                    fontStyle={el.fontStyle ?? 'normal'}
                    {...commonProps}
                    onDblClick={() => setEditingText({ id: el.id, x: el.x, y: el.y, value: el.text })}
                    onDblTap={() => setEditingText({ id: el.id, x: el.x, y: el.y, value: el.text })}
                  />
                )
              }

              // ── Sticky ──
              if (el.type === 'sticky') {
                return (
                  <Group key={el.id} x={el.x} y={el.y} {...commonProps}>
                    <Rect width={el.w} height={el.h} fill={el.fill}
                      stroke={selectedId === el.id ? '#0F172A' : 'rgba(0,0,0,0.07)'}
                      strokeWidth={selectedId === el.id ? 2 : 1}
                      cornerRadius={4}
                      shadowColor="black" shadowBlur={8} shadowOpacity={0.12} shadowOffsetY={2} />
                    <Text text={el.text} x={10} y={10} width={el.w - 20} height={el.h - 20}
                      fontSize={13} fill="#0F172A" wrap="word"
                      fontFamily={el.fontFamily ?? 'Inter, sans-serif'}
                      fontStyle={el.fontStyle ?? 'normal'}
                      onDblClick={e => { e.cancelBubble = true; setEditingText({ id: el.id, x: el.x, y: el.y, value: el.text, sticky: true, w: el.w, h: el.h }) }}
                    />
                  </Group>
                )
              }

              // ── Imagem ──
              if (el.type === 'image') {
                return <URLImage key={el.id} src={el.src} x={el.x} y={el.y}
                  width={el.w} height={el.h} {...commonProps} />
              }

              return null
            })}

            {/* ── Handles de anchor (arrow tool) ────────────────── */}
            {tool === 'arrow' && hoveredEl && !drawingArrow && (
              getAnchors(hoveredEl).map(({ a, x, y }) => (
                <Circle key={`ah-${hoveredEl.id}-${a}`}
                  x={x} y={y}
                  radius={6 / stageScale}
                  fill="#3B82F6" stroke="#fff" strokeWidth={1.5 / stageScale}
                  onMouseDown={e => handleAnchorDown(e, hoveredEl, a)}
                  onMouseEnter={() => setHoveredId(hoveredEl.id)}
                  hitStrokeWidth={12 / stageScale}
                />
              ))
            )}

            {/* ── Preview da seta sendo desenhada ───────────────── */}
            {drawingArrow && (() => {
              const fe = elements.find(e => e.id === drawingArrow.fromId)
              const fp = fe ? getAnchorPt(fe, drawingArrow.fromA) : { x: drawingArrow.toX, y: drawingArrow.toY }
              return (
                <KonvaArrow
                  points={[fp.x, fp.y, drawingArrow.toX, drawingArrow.toY]}
                  stroke={cor} fill={cor} strokeWidth={2}
                  pointerLength={12} pointerWidth={8}
                  dash={[6 / stageScale, 4 / stageScale]} listening={false} opacity={0.7}
                />
              )
            })()}

            {/* ── Transformer ───────────────────────────────────── */}
            <Transformer ref={transformerRef}
              boundBoxFunc={(o, n) => (n.width < 20 || n.height < 20 ? o : n)}
              rotateEnabled
              enabledAnchors={['top-left','top-right','bottom-left','bottom-right','middle-left','middle-right','top-center','bottom-center']}
              anchorStroke="#3B82F6" anchorFill="#FFFFFF" borderStroke="#3B82F6"
              anchorSize={8}
            />

          </Layer>
        </Stage>

        {/* ── Badges de link (HTML overlay) ─────────────────────── */}
        {elements.filter(e => e.link).map(el => {
          let wx = el.x, wy = el.y
          if (el.type === 'circle') { wx = el.x - 10; wy = el.y - el.r - 2 }
          else wy = wy - 2
          const sc = worldToScreen(wx, wy)
          return (
            <a key={`lnk-${el.id}`} href={el.link} target="_blank" rel="noopener noreferrer"
              style={{
                position: 'absolute', left: sc.x, top: sc.y,
                transform: 'translateY(-100%)',
                fontSize: 11, background: '#00C875', color: '#fff',
                borderRadius: 100, padding: '1px 8px',
                textDecoration: 'none', fontWeight: 600, lineHeight: 1.8,
                pointerEvents: tool === 'select' ? 'auto' : 'none',
                whiteSpace: 'nowrap', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis',
              }}
            >🔗 {el.link.replace(/^https?:\/\//, '').slice(0, 24)}</a>
          )
        })}

        {/* ── Overlay de edição de texto ─────────────────────────── */}
        {editingText && (() => {
          const sc = worldToScreen(editingText.x, editingText.y)
          const el = elements.find(e => e.id === editingText.id)
          const ff = el?.fontFamily ?? font.fontFamily
          const fs = el?.fontStyle ?? font.fontStyle
          return (
            <div style={{ position: 'absolute', left: sc.x, top: sc.y, zIndex: 20 }}>
              <textarea autoFocus value={editingText.value}
                onChange={e => {
                  setEditingText({ ...editingText, value: e.target.value })
                  if (editingText.sticky) editStickyText(editingText.id, e.target.value)
                }}
                onBlur={commitTextEdit}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commitTextEdit() } }}
                style={{
                  width:    editingText.sticky ? (editingText.w - 20) * stageScale : 200 * stageScale,
                  height:   editingText.sticky ? (editingText.h - 20) * stageScale : 36 * stageScale,
                  fontSize: (editingText.sticky ? 13 : 18) * stageScale,
                  padding:  4, border: '2px solid #3B82F6', borderRadius: 4, outline: 'none',
                  background: '#fff', color: '#0F172A', resize: 'none',
                  fontFamily: ff, fontStyle: fs === 'bold' ? 'normal' : fs,
                  fontWeight: fs === 'bold' ? 700 : 400,
                }}
              />
            </div>
          )
        })()}

        {/* ── Empty state ────────────────────────────────────────── */}
        {elements.length === 0 && !spaceHeld && (
          <div style={{
            position: 'absolute', top: '50%', left: '50%',
            transform: 'translate(-50%, -50%)',
            color: '#94A3B8', fontSize: 13, textAlign: 'center', pointerEvents: 'none',
          }}>
            <div style={{ fontSize: 38, marginBottom: 8 }}>🎨</div>
            <div style={{ fontWeight: 600 }}>Selecione uma ferramenta para começar</div>
            <div style={{ fontSize: 11, marginTop: 6, lineHeight: 1.8 }}>
              ⌘+Scroll = zoom &nbsp;·&nbsp; ⎵+Drag = pan &nbsp;·&nbsp; Ctrl+V = colar imagem<br/>
              Ferramenta ↗ = setas entre formas &nbsp;·&nbsp; Delete = remover selecionado
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
