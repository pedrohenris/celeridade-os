/**
 * MiroBoardCanvas.jsx — Canvas Celeridade Board v2
 *
 * Recursos v1 (preservados):
 * - Canvas infinito: ⌘+Scroll = zoom · Espaço+Drag = pan · scroll normal = pan
 * - Ferramentas: select, conector/seta, pencil, rect, circulo, texto, sticky, imagem
 * - Setas ancoradas: arraste do handle azul (N/S/L/O) de qualquer forma para conectar
 * - Fontes: Normal (Inter) · Negrito (Inter Bold) · Chalk (Caveat)
 * - Resize via Transformer, link clicavel, paste de imagem, undo/redo, auto-save, export PNG
 *
 * Recursos v2 (novos):
 * - Multi-select: Shift+Click ou rubber-band (lasso)
 * - Copiar/Colar (⌘C / ⌘V) — elementos do board
 * - Duplicar (⌘D)
 * - Menu de contexto (botao direito)
 * - Camadas: trazer frente, enviar tras, avancar, recuar
 * - Agrupar/Desagrupar (⌘G / ⌘⇧G)
 * - Alinhar: esquerda, centro, direita, topo, meio, base
 * - Tamanho de fonte + alinhamento de texto
 * - Tela cheia (F11)
 * - Bloquear/Desbloquear elementos
 * - Ctrl+A selecionar tudo
 */
import React, { useEffect, useRef, useState, useCallback } from 'react'
import {
  Stage, Layer, Rect, Circle, Text, Line,
  Arrow as KonvaArrow, Group, Image as KonvaImage, Transformer,
} from 'react-konva'
import { supabase } from '../../lib/supabase'
import { tenantPath } from '../../lib/tenant'
import { toast } from '../../lib/toast'
import ContextMenu from './ContextMenu.jsx'
import {
  TOOLS, CORES, CORES_STICKY, FONT_OPTIONS, FONT_SIZES, TEXT_ALIGNS,
  MIN_SCALE, MAX_SCALE, SCALE_FACTOR,
  genId, getAnchors, getAnchorPt, nearestAnchor, getBBox, bboxIntersects, getSelectionBounds,
} from './boardConstants.js'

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
  const panRef         = useRef(null)

  // Viewport
  const [stagePos,   setStagePos]   = useState({ x: 0, y: 0 })
  const [stageScale, setStageScale] = useState(1)
  const [spaceHeld,  setSpaceHeld]  = useState(false)

  // Ferramentas / estilo
  const [tool,    setTool]    = useState('select')
  const [cor,     setCor]     = useState('#2222FF')
  const [fontKey, setFontKey] = useState('normal')
  const [fontSize, setFontSize] = useState(18)
  const [textAlign, setTextAlign] = useState('left')

  // Canvas
  const [elements,     setElements]     = useState([])
  const [isDrawing,    setIsDrawing]    = useState(false)
  const [selectedIds,  setSelectedIds]  = useState([])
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
  const [drawingArrow, setDrawingArrow] = useState(null)

  // v2: Novas funcionalidades
  const [clipboard,      setClipboard]      = useState([])
  // Bug #9: ref para evitar closure stale no handler de paste
  const clipboardRef = useRef([])
  const [contextMenu,    setContextMenu]    = useState(null)
  const [isFullscreen,   setIsFullscreen]   = useState(false)
  const [selectionRect,  setSelectionRect]  = useState(null)
  const [isDraggingMulti, setIsDraggingMulti] = useState(false)
  const [dragStartPositions, setDragStartPositions] = useState(null)

  // Bug #10: refs para evitar stale closure no handler de contextmenu
  const selectedIdsRef = useRef(selectedIds)
  const elementsRef    = useRef(elements)
  selectedIdsRef.current = selectedIds
  elementsRef.current    = elements

  const font = FONT_OPTIONS.find(f => f.key === fontKey) ?? FONT_OPTIONS[0]
  const selectedId = selectedIds.length === 1 ? selectedIds[0] : null
  const selectedEl = selectedId ? elements.find(e => e.id === selectedId) : null
  const hoveredEl  = elements.find(e => e.id === hoveredId)
  const multiSelect = selectedIds.length > 1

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
  }, [fullHeight, isFullscreen])

  // ── Fullscreen listener ────────────────────────────────────────────────────
  useEffect(() => {
    function onChange() {
      setIsFullscreen(!!document.fullscreenElement)
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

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

  // ── Transformer (single select only) ───────────────────────────────────────
  useEffect(() => {
    if (!transformerRef.current) return
    if (selectedIds.length === 1) {
      const el = elements.find(e => e.id === selectedIds[0])
      const node = shapeRefs.current[selectedIds[0]]
      // Bug #8: Não mostrar transformer enquanto estiver editando texto (evita ghost box branco)
      const isBeingEdited = editingText?.id === el?.id
      if (node && el?.type !== 'arrow' && el?.type !== 'line' && !el?.locked && !isBeingEdited) {
        transformerRef.current.nodes([node])
        transformerRef.current.getLayer()?.batchDraw()
        return
      }
    }
    transformerRef.current.nodes([])
  }, [selectedIds, elements, editingText])

  // ── Link sync ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (selectedId) {
      const el = elements.find(e => e.id === selectedId)
      setLinkValue(el?.link ?? '')
      if (el) {
        setFontSize(el.fontSize ?? 18)
        setTextAlign(el.textAlign ?? 'left')
      }
    } else setShowLinkInput(false)
  }, [selectedId, elements])

  // ── History ────────────────────────────────────────────────────────────────
  const pushHistory = useCallback((next) => {
    const sl = history.slice(0, historyStep + 1)
    setHistory([...sl, next]); setHistoryStep(sl.length)
  }, [history, historyStep])

  function undo() {
    if (historyStep === 0) return
    const s = historyStep - 1; setHistoryStep(s); setElements(history[s]); setSelectedIds([])
  }
  function redo() {
    if (historyStep >= history.length - 1) return
    const s = historyStep + 1; setHistoryStep(s); setElements(history[s]); setSelectedIds([])
  }

  // ── Delete selected ────────────────────────────────────────────────────────
  function deleteSelected() {
    if (!selectedIds.length) return
    const ids = new Set(selectedIds)
    const next = elements.filter(el => {
      if (ids.has(el.id)) return false
      if (el.type === 'arrow' && (ids.has(el.fromId) || ids.has(el.toId))) return false
      return true
    })
    setElements(next); pushHistory(next); setSelectedIds([])
  }

  // ── Link ───────────────────────────────────────────────────────────────────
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

  // ── Zoom ───────────────────────────────────────────────────────────────────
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

  // ── Space = pan ────────────────────────────────────────────────────────────
  useEffect(() => {
    function kd(e) {
      if (e.code !== 'Space') return
      if (editingText) return
      const tag = document.activeElement?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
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
    const path = tenantPath(`${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${file.name}`)
    const { error } = await supabase.storage.from('board-images').upload(path, file, { upsert: false })
    if (error) { toast.error('Erro ao subir imagem: ' + error.message); return }
    const { data } = supabase.storage.from('board-images').getPublicUrl(path)
    const c = screenToWorld(size.w / 2, size.h / 2)
    inserirImagem(data.publicUrl, c.x - 120, c.y - 90)
  }

  function inserirImagem(url, x, y, w = 240, h = 180) {
    const id = genId(); const novo = { id, type: 'image', x, y, w, h, src: url }
    const next = [...elements, novo]; setElements(next); pushHistory(next)
    setSelectedIds([id]); setTool('select')
  }

  // ══════════════════════════════════════════════════════════════════════════
  //  v2: COPY / PASTE / DUPLICATE
  // ══════════════════════════════════════════════════════════════════════════

  function copyElements() {
    if (!selectedIds.length) return
    const toCopy = elements.filter(e => selectedIds.includes(e.id))
    const copied = JSON.parse(JSON.stringify(toCopy))
    clipboardRef.current = copied   // Bug #9: atualiza ref imediatamente (evita stale closure)
    setClipboard(copied)
    toast.info(`${toCopy.length} elemento(s) copiado(s)`)
  }

  function pasteElements() {
    const cb = clipboardRef.current  // Bug #9: usa ref (sempre atualizado)
    if (!cb.length) return
    const offset = 30
    const newEls = cb.map(el => {
      const newId = genId()
      const clone = { ...el, id: newId }
      if (clone.x != null) clone.x += offset
      if (clone.y != null) clone.y += offset
      if (clone.points) {
        clone.points = clone.points.map((v, i) => v + offset)
      }
      // Limpar referencias de grupo e seta
      delete clone.groupId
      clone.fromId = null
      clone.toId = null
      return clone
    })
    const next = [...elements, ...newEls]
    setElements(next); pushHistory(next)
    setSelectedIds(newEls.map(e => e.id))
    toast.info(`${newEls.length} elemento(s) colado(s)`)
  }

  function duplicateElements() {
    if (!selectedIds.length) return
    const toDup = elements.filter(e => selectedIds.includes(e.id))
    const offset = 20
    const idMap = {}
    const newEls = toDup.map(el => {
      const newId = genId()
      idMap[el.id] = newId
      const clone = { ...el, id: newId }
      if (clone.x != null) clone.x += offset
      if (clone.y != null) clone.y += offset
      if (clone.points) {
        clone.points = clone.points.map(v => v + offset)
      }
      return clone
    })
    // Re-link arrows within the duplicated set
    for (const el of newEls) {
      if (el.type === 'arrow') {
        if (el.fromId && idMap[el.fromId]) el.fromId = idMap[el.fromId]
        else { el.fromX = (el.fromX ?? 0) + offset; el.fromId = null }
        if (el.toId && idMap[el.toId]) el.toId = idMap[el.toId]
        else { el.toX = (el.toX ?? 0) + offset; el.toId = null }
      }
    }
    const next = [...elements, ...newEls]
    setElements(next); pushHistory(next)
    setSelectedIds(newEls.map(e => e.id))
  }

  // ══════════════════════════════════════════════════════════════════════════
  //  v2: LAYER MANAGEMENT
  // ══════════════════════════════════════════════════════════════════════════

  function bringToFront() {
    if (!selectedIds.length) return
    const ids = new Set(selectedIds)
    const others = elements.filter(e => !ids.has(e.id))
    const selected = elements.filter(e => ids.has(e.id))
    const next = [...others, ...selected]
    setElements(next); pushHistory(next)
  }

  function sendToBack() {
    if (!selectedIds.length) return
    const ids = new Set(selectedIds)
    const others = elements.filter(e => !ids.has(e.id))
    const selected = elements.filter(e => ids.has(e.id))
    const next = [...selected, ...others]
    setElements(next); pushHistory(next)
  }

  function bringForward() {
    if (!selectedIds.length) return
    const next = [...elements]
    for (const id of selectedIds) {
      const idx = next.findIndex(e => e.id === id)
      if (idx < next.length - 1) {
        ;[next[idx], next[idx + 1]] = [next[idx + 1], next[idx]]
      }
    }
    setElements(next); pushHistory(next)
  }

  function sendBackward() {
    if (!selectedIds.length) return
    const next = [...elements]
    for (const id of [...selectedIds].reverse()) {
      const idx = next.findIndex(e => e.id === id)
      if (idx > 0) {
        ;[next[idx], next[idx - 1]] = [next[idx - 1], next[idx]]
      }
    }
    setElements(next); pushHistory(next)
  }

  // ══════════════════════════════════════════════════════════════════════════
  //  v2: GROUP / UNGROUP
  // ══════════════════════════════════════════════════════════════════════════

  function groupElements() {
    if (selectedIds.length < 2) return
    const gid = `grp-${Date.now()}`
    const next = elements.map(el =>
      selectedIds.includes(el.id) ? { ...el, groupId: gid } : el
    )
    setElements(next); pushHistory(next)
    toast.info(`${selectedIds.length} elementos agrupados`)
  }

  function ungroupElements() {
    if (!selectedIds.length) return
    const groupIds = new Set()
    for (const el of elements) {
      if (selectedIds.includes(el.id) && el.groupId) groupIds.add(el.groupId)
    }
    if (!groupIds.size) return
    const next = elements.map(el =>
      groupIds.has(el.groupId) ? { ...el, groupId: undefined } : el
    )
    setElements(next); pushHistory(next)
    toast.info('Elementos desagrupados')
  }

  // Expande selecao para incluir todos do mesmo grupo
  function expandSelectionToGroup(ids) {
    const groupIds = new Set()
    for (const el of elements) {
      if (ids.includes(el.id) && el.groupId) groupIds.add(el.groupId)
    }
    if (!groupIds.size) return ids
    const expanded = new Set(ids)
    for (const el of elements) {
      if (el.groupId && groupIds.has(el.groupId)) expanded.add(el.id)
    }
    return [...expanded]
  }

  // ══════════════════════════════════════════════════════════════════════════
  //  v2: ALIGNMENT
  // ══════════════════════════════════════════════════════════════════════════

  function alignElements(direction) {
    if (selectedIds.length < 2) return
    const bounds = getSelectionBounds(elements, selectedIds)
    if (!bounds) return
    const next = elements.map(el => {
      if (!selectedIds.includes(el.id)) return el
      const bb = getBBox(el)
      const u = { ...el }
      switch (direction) {
        case 'left':    u.x = bounds.x; break
        case 'right':   u.x = bounds.x + bounds.w - bb.w; break
        case 'centerH': u.x = bounds.x + (bounds.w - bb.w) / 2; break
        case 'top':     u.y = bounds.y; break
        case 'bottom':  u.y = bounds.y + bounds.h - bb.h; break
        case 'centerV': u.y = bounds.y + (bounds.h - bb.h) / 2; break
      }
      return u
    })
    setElements(next); pushHistory(next)
  }

  // ══════════════════════════════════════════════════════════════════════════
  //  v2: LOCK / UNLOCK
  // ══════════════════════════════════════════════════════════════════════════

  function toggleLock() {
    if (!selectedIds.length) return
    const isLocked = elements.some(e => selectedIds.includes(e.id) && e.locked)
    const next = elements.map(el =>
      selectedIds.includes(el.id) ? { ...el, locked: !isLocked } : el
    )
    setElements(next); pushHistory(next)
    toast.info(isLocked ? 'Elementos desbloqueados' : 'Elementos bloqueados')
  }

  // ══════════════════════════════════════════════════════════════════════════
  //  v2: FONT SIZE / TEXT ALIGN CHANGES
  // ══════════════════════════════════════════════════════════════════════════

  function applyFontSize(newSize) {
    if (!selectedIds.length) return
    setFontSize(newSize)
    const next = elements.map(el => {
      if (!selectedIds.includes(el.id)) return el
      if (el.type === 'text') return { ...el, fontSize: newSize }
      return el
    })
    setElements(next); pushHistory(next)
  }

  function applyTextAlign(align) {
    if (!selectedIds.length) return
    setTextAlign(align)
    const next = elements.map(el => {
      if (!selectedIds.includes(el.id)) return el
      if (el.type === 'text' || el.type === 'sticky') return { ...el, textAlign: align }
      return el
    })
    setElements(next); pushHistory(next)
  }

  // ══════════════════════════════════════════════════════════════════════════
  //  v2: FULLSCREEN
  // ══════════════════════════════════════════════════════════════════════════

  function toggleFullscreen() {
    const el = containerRef.current?.parentElement
    if (!el) return
    if (!document.fullscreenElement) {
      el.requestFullscreen().catch(() => {})
    } else {
      document.exitFullscreen().catch(() => {})
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  //  v2: CONTEXT MENU HANDLER
  // ══════════════════════════════════════════════════════════════════════════

  function handleContextMenuAction(action) {
    switch (action) {
      case 'copy':       copyElements(); break
      case 'paste':      pasteElements(); break
      case 'duplicate':  duplicateElements(); break
      case 'delete':     deleteSelected(); break
      case 'front':      bringToFront(); break
      case 'forward':    bringForward(); break
      case 'backward':   sendBackward(); break
      case 'back':       sendToBack(); break
      case 'group':      groupElements(); break
      case 'ungroup':    ungroupElements(); break
      case 'lock':       toggleLock(); break
      case 'alignLeft':    alignElements('left'); break
      case 'alignCenterH': alignElements('centerH'); break
      case 'alignRight':   alignElements('right'); break
      case 'alignTop':     alignElements('top'); break
      case 'alignCenterV': alignElements('centerV'); break
      case 'alignBottom':  alignElements('bottom'); break
      case 'selectAll':
        setSelectedIds(elements.filter(e => e.type !== 'arrow' && e.type !== 'line').map(e => e.id))
        break
    }
  }

  // ── Paste handler (images + elements) ──────────────────────────────────────
  useEffect(() => {
    async function onPaste(e) {
      if (editingText) return
      const tag = document.activeElement?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return

      const items = e.clipboardData?.items; if (!items) return
      for (const it of items) {
        if (it.type.startsWith('image/')) { e.preventDefault(); await uploadImagem(it.getAsFile()); return }
      }
      const txt = e.clipboardData.getData('text')
      if (txt && /^https?:\/\/.+\.(png|jpg|jpeg|gif|webp|svg)(\?.*)?$/i.test(txt)) {
        e.preventDefault()
        const c = screenToWorld(size.w / 2, size.h / 2)
        inserirImagem(txt, c.x - 120, c.y - 90)
        return
      }
      // Se nao e imagem, cola elementos do clipboard interno (Bug #9: usa ref)
      if (clipboardRef.current.length > 0) {
        e.preventDefault()
        pasteElements()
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
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.code === 'Space') return

      const cmd = e.ctrlKey || e.metaKey

      // Delete / Backspace
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length) {
        e.preventDefault(); deleteSelected(); return
      }
      // Escape
      if (e.key === 'Escape') {
        setSelectedIds([]); setEditingText(null); setShowLinkInput(false)
        setDrawingArrow(null); setContextMenu(null); return
      }
      // Undo
      if (cmd && e.key === 'z' && !e.shiftKey) { e.preventDefault(); undo(); return }
      // Redo
      if (cmd && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) { e.preventDefault(); redo(); return }
      // Copy
      if (cmd && e.key === 'c' && !e.shiftKey) { e.preventDefault(); copyElements(); return }
      // Paste (handled in paste event too, but also here for shortcut)
      if (cmd && e.key === 'v') { /* let paste event handle it */ return }
      // Duplicate
      if (cmd && e.key === 'd') { e.preventDefault(); duplicateElements(); return }
      // Select All
      if (cmd && e.key === 'a') {
        e.preventDefault()
        setSelectedIds(elements.filter(el => el.type !== 'arrow' && el.type !== 'line').map(el => el.id))
        return
      }
      // Group
      if (cmd && e.key === 'g' && !e.shiftKey) { e.preventDefault(); groupElements(); return }
      // Ungroup
      if (cmd && e.key === 'g' && e.shiftKey) { e.preventDefault(); ungroupElements(); return }
      // Bring to front
      if (cmd && e.key === ']') { e.preventDefault(); bringToFront(); return }
      // Send to back
      if (cmd && e.key === '[') { e.preventDefault(); sendToBack(); return }
      // Fullscreen
      if (e.key === 'F11' || (cmd && e.shiftKey && e.key === 'f')) { e.preventDefault(); toggleFullscreen(); return }

      // Tool shortcuts
      const k = e.key.toLowerCase()
      if (k === 'v') setTool('select')
      if (k === 'a' && !cmd) setTool('arrow')
      if (k === 'p') setTool('pencil')
      if (k === 'r') setTool('rectangle')
      if (k === 'c' && !cmd) setTool('circle')
      if (k === 't') setTool('text')
      if (k === 's' && !cmd) setTool('sticky')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedIds, elements, editingText, history, historyStep, clipboard])

  // ── Mouse handlers ─────────────────────────────────────────────────────────

  function handleMouseDown(e) {
    // Fechar context menu ao clicar
    if (contextMenu) { setContextMenu(null); return }

    const pos = getWorldPointer()
    const onEmpty = e.target === stageRef.current

    // Pan com espaco
    if (spaceHeld) {
      const sp = stageRef.current?.getPointerPosition()
      if (sp) panRef.current = { mx: sp.x, my: sp.y, px: stagePos.x, py: stagePos.y }
      return
    }

    // Seta: inicio apenas via anchor (handleAnchorDown)
    if (tool === 'arrow') return

    if (tool === 'select') {
      if (onEmpty) {
        // Iniciar rubber band selection
        if (!e.evt.shiftKey) setSelectedIds([])
        setSelectionRect({ x1: pos.x, y1: pos.y, x2: pos.x, y2: pos.y })
      }
      return
    }
    if (tool === 'image' && onEmpty) { fileInputRef.current?.click(); return }

    if (tool === 'text' && onEmpty) {
      const id = genId()
      const novo = {
        id, type: 'text', x: pos.x, y: pos.y, text: 'Digite...', fontSize, fill: cor,
        fontFamily: font.fontFamily, fontStyle: font.fontStyle, textAlign,
      }
      const next = [...elements, novo]; setElements(next); pushHistory(next)
      setEditingText({ id, x: pos.x, y: pos.y, value: 'Digite...' })
      return
    }

    if (tool === 'sticky' && onEmpty) {
      const id = genId()
      const fc = CORES_STICKY[elements.filter(e => e.type === 'sticky').length % CORES_STICKY.length]
      const novo = {
        id, type: 'sticky', x: pos.x, y: pos.y, w: 160, h: 120, fill: fc, text: 'Nota...',
        fontFamily: font.fontFamily, fontStyle: font.fontStyle, textAlign,
      }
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

    // Rubber band selection
    if (selectionRect && tool === 'select') {
      setSelectionRect(r => r ? { ...r, x2: pos.x, y2: pos.y } : null)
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
    // Rubber band selection finaliza
    if (selectionRect && tool === 'select') {
      const r = selectionRect
      const rx = Math.min(r.x1, r.x2), ry = Math.min(r.y1, r.y2)
      const rw = Math.abs(r.x2 - r.x1), rh = Math.abs(r.y2 - r.y1)
      if (rw > 5 || rh > 5) {
        const selRect = { x: rx, y: ry, w: rw, h: rh }
        const hitIds = elements
          .filter(el => el.type !== 'arrow' && el.type !== 'line')
          .filter(el => bboxIntersects(getBBox(el), selRect))
          .map(el => el.id)
        const expanded = expandSelectionToGroup(hitIds)
        setSelectedIds(expanded)
      }
      setSelectionRect(null)
      return
    }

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
          fromX: fromPt.x, fromY: fromPt.y, toX, toY,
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

  // Anchor mouseDown
  function handleAnchorDown(e, el, a) {
    e.cancelBubble = true
    const pt = getAnchorPt(el, a)
    setDrawingArrow({ fromId: el.id, fromA: a, toX: pt.x, toY: pt.y })
  }

  // ── Context menu (botao direito) ───────────────────────────────────────────
  useEffect(() => {
    function onCtx(e) {
      if (!containerRef.current?.contains(e.target)) return
      e.preventDefault()

      // Bug #10: Auto-seleciona o elemento sob o cursor ao abrir menu de contexto
      // Evita que itens apareçam desabilitados quando o usuário clica direto num elemento
      if (stageRef.current) {
        const stageBox = containerRef.current.getBoundingClientRect()
        const localX = e.clientX - stageBox.left
        const localY = e.clientY - stageBox.top
        const hit = stageRef.current.getIntersection({ x: localX, y: localY })
        if (hit) {
          // Encontra qual elemento pertence ao nó Konva clicado
          const hitId = Object.entries(shapeRefs.current).find(([, node]) => {
            let n = hit
            while (n) {
              if (n === node) return true
              n = n.getParent?.()
            }
            return false
          })?.[0]
          if (hitId && !selectedIdsRef.current.includes(hitId)) {
            setSelectedIds([hitId])
          }
        }
      }

      setContextMenu({ x: e.clientX, y: e.clientY })
    }
    window.addEventListener('contextmenu', onCtx)
    return () => window.removeEventListener('contextmenu', onCtx)
  }, [])

  // ── Shape event handlers ────────────────────────────────────────────────────

  function handleDragStart(id) {
    // Se arrastar um elemento selecionado, arrastar todos juntos
    if (selectedIds.includes(id) && selectedIds.length > 1) {
      setIsDraggingMulti(true)
      const positions = {}
      for (const sid of selectedIds) {
        const el = elements.find(e => e.id === sid)
        if (el) positions[sid] = { x: el.x ?? 0, y: el.y ?? 0 }
      }
      setDragStartPositions(positions)
    }
  }

  function handleDragEnd(id, evt) {
    if (isDraggingMulti && dragStartPositions) {
      const dx = evt.target.x() - (dragStartPositions[id]?.x ?? 0)
      const dy = evt.target.y() - (dragStartPositions[id]?.y ?? 0)
      const next = elements.map(item => {
        if (item.id === id) return { ...item, x: evt.target.x(), y: evt.target.y() }
        if (selectedIds.includes(item.id) && dragStartPositions[item.id]) {
          return { ...item, x: dragStartPositions[item.id].x + dx, y: dragStartPositions[item.id].y + dy }
        }
        return item
      })
      setElements(next); pushHistory(next)
      setIsDraggingMulti(false); setDragStartPositions(null)
    } else {
      const next = elements.map(item => item.id === id ? { ...item, x: evt.target.x(), y: evt.target.y() } : item)
      setElements(next); pushHistory(next)
    }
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

  function handleElClick(el, e) {
    if (spaceHeld) return
    if (tool !== 'select') return
    const shift = e?.evt?.shiftKey

    if (shift) {
      // Shift+click = toggle na selecao
      const expanded = expandSelectionToGroup([el.id])
      setSelectedIds(prev => {
        const isSelected = prev.includes(el.id)
        if (isSelected) return prev.filter(id => !expanded.includes(id))
        return [...new Set([...prev, ...expanded])]
      })
    } else {
      // Click normal
      if (selectedIds.length === 1 && selectedIds[0] === el.id && el.link) {
        window.open(el.link, '_blank', 'noopener,noreferrer'); return
      }
      const expanded = expandSelectionToGroup([el.id])
      setSelectedIds(expanded)
    }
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
  function clearAll() { if (!confirm('Limpar todo o canvas?')) return; setElements([]); pushHistory([]); setSelectedIds([]) }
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

  // ── Grid ──────────────────────────────────────────────────────────────────
  const gridSize = 22 * stageScale
  const gridStyle = {
    backgroundColor: '#F6F7FB',
    backgroundImage: 'radial-gradient(circle, #CBD5E1 1.2px, transparent 1.2px)',
    backgroundSize:     `${gridSize}px ${gridSize}px`,
    backgroundPosition: `${stagePos.x % gridSize}px ${stagePos.y % gridSize}px`,
  }

  // ── Estado para context menu ──────────────────────────────────────────────
  const someSelected = selectedIds.length > 0
  const anyLocked = elements.some(e => selectedIds.includes(e.id) && e.locked)
  const anyGrouped = elements.some(e => selectedIds.includes(e.id) && e.groupId)
  const isTextSelected = selectedEl?.type === 'text' || selectedEl?.type === 'sticky'

  return (
    <div className={`card overflow-hidden ${isFullscreen ? 'fixed inset-0 z-[100] rounded-none' : ''}`}
      style={{ background: '#F6F7FB' }}>

      {/* ── Toolbar ────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-1 px-3 py-2 border-b border-border overflow-x-auto lg:flex-wrap lg:overflow-visible bg-surface">
        {/* Tools */}
        {TOOLS.map((t) => (
          <button key={t.key} title={t.label}
            onClick={() => { setTool(t.key); if (t.key !== 'select') setSelectedIds([]) }}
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
            style={{
              background: c,
              borderColor: cor === c ? '#11121A' : c === '#FFFFFF' ? '#CBD5E1' : 'transparent',
              transform: cor === c ? 'scale(1.25)' : 'none',
            }}
          />
        ))}

        {/* Fontes (texto/sticky) */}
        {(tool === 'text' || tool === 'sticky' || isTextSelected) && (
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

            {/* Font size */}
            <div className="w-px h-6 bg-border mx-1" />
            <select
              value={fontSize}
              onChange={e => applyFontSize(Number(e.target.value))}
              className="h-7 px-1 rounded-input border border-border bg-surface text-[12px] text-gray"
              title="Tamanho da fonte"
            >
              {FONT_SIZES.map(s => <option key={s} value={s}>{s}px</option>)}
            </select>

            {/* Text align */}
            <div className="flex gap-0.5 ml-1">
              {TEXT_ALIGNS.map(a => (
                <button key={a} title={`Alinhar ${a}`}
                  onClick={() => applyTextAlign(a)}
                  className={[
                    'w-7 h-7 rounded-input flex items-center justify-center text-[12px] border transition-colors',
                    textAlign === a ? 'bg-blue/10 text-blue border-blue/40' : 'border-border text-gray hover:text-white',
                  ].join(' ')}
                >
                  {a === 'left' ? '⫷' : a === 'center' ? '☰' : '⫸'}
                </button>
              ))}
            </div>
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

        {/* Fullscreen */}
        <button onClick={toggleFullscreen} title={isFullscreen ? 'Sair tela cheia (F11)' : 'Tela cheia (F11)'}
          className="text-[13px] px-1.5 h-7 rounded-input border border-border text-gray hover:text-white">
          {isFullscreen ? '⊡' : '⛶'}
        </button>

        <button onClick={clearAll}
          className="text-[11px] px-2 h-7 rounded-input border border-border text-gray hover:text-red" title="Limpar canvas">🗑</button>

        <div className="flex-1" />

        <span className={[
          'text-[10px] uppercase tracking-wider mr-2',
          saveStatus === 'saving' ? 'text-gray' : saveStatus === 'saved' ? 'text-green' : saveStatus === 'error' ? 'text-red' : 'opacity-0',
        ].join(' ')}>
          {saveStatus === 'saving' ? 'Salvando...' : saveStatus === 'saved' ? '✓ Salvo' : saveStatus === 'error' ? 'Erro' : '-'}
        </span>

        <button onClick={exportPNG}
          className="text-[12px] px-3 h-7 rounded-input border border-blue text-blue hover:bg-blue/10 font-semibold">⬇ PNG</button>
      </div>

      {/* ── Painel contextual ──────────────────────────────────────────── */}
      {someSelected && (
        <div className="flex items-center gap-2 px-3 py-2 border-b border-border bg-blue/5 overflow-x-auto lg:flex-wrap lg:overflow-visible">
          <span className="text-[11px] font-bold text-blue uppercase tracking-wider">
            {selectedIds.length > 1 ? `${selectedIds.length} selecionados` : selectedEl?.type ?? ''}
          </span>
          <div className="w-px h-4 bg-border mx-1" />

          <button onClick={deleteSelected}
            className="text-[11px] px-3 py-1 rounded-input border border-red/40 text-red hover:bg-red/10 font-semibold">
            🗑 Deletar
          </button>

          <button onClick={duplicateElements}
            className="text-[11px] px-3 py-1 rounded-input border border-border text-gray hover:text-white font-semibold">
            ⧉ Duplicar
          </button>

          <button onClick={copyElements}
            className="text-[11px] px-3 py-1 rounded-input border border-border text-gray hover:text-white font-semibold">
            📋 Copiar
          </button>

          {/* Layer controls */}
          <div className="w-px h-4 bg-border mx-1" />
          <button onClick={bringToFront} title="Trazer frente (⌘])"
            className="text-[11px] px-2 py-1 rounded-input border border-border text-gray hover:text-white">⬆</button>
          <button onClick={bringForward} title="Avancar camada"
            className="text-[11px] px-2 py-1 rounded-input border border-border text-gray hover:text-white">↑</button>
          <button onClick={sendBackward} title="Recuar camada"
            className="text-[11px] px-2 py-1 rounded-input border border-border text-gray hover:text-white">↓</button>
          <button onClick={sendToBack} title="Enviar tras (⌘[)"
            className="text-[11px] px-2 py-1 rounded-input border border-border text-gray hover:text-white">⬇</button>

          {/* Alignment (multi-select only) */}
          {multiSelect && (
            <>
              <div className="w-px h-4 bg-border mx-1" />
              <span className="text-[10px] text-gray uppercase tracking-wider">Alinhar:</span>
              <button onClick={() => alignElements('left')} title="Esquerda"
                className="text-[11px] px-1.5 py-1 rounded-input border border-border text-gray hover:text-white">⫷</button>
              <button onClick={() => alignElements('centerH')} title="Centro H"
                className="text-[11px] px-1.5 py-1 rounded-input border border-border text-gray hover:text-white">⫿</button>
              <button onClick={() => alignElements('right')} title="Direita"
                className="text-[11px] px-1.5 py-1 rounded-input border border-border text-gray hover:text-white">⫸</button>
              <button onClick={() => alignElements('top')} title="Topo"
                className="text-[11px] px-1.5 py-1 rounded-input border border-border text-gray hover:text-white">⤒</button>
              <button onClick={() => alignElements('centerV')} title="Centro V"
                className="text-[11px] px-1.5 py-1 rounded-input border border-border text-gray hover:text-white">⊞</button>
              <button onClick={() => alignElements('bottom')} title="Base"
                className="text-[11px] px-1.5 py-1 rounded-input border border-border text-gray hover:text-white">⤓</button>
            </>
          )}

          {/* Group/Ungroup */}
          {multiSelect && (
            <>
              <div className="w-px h-4 bg-border mx-1" />
              <button onClick={groupElements} title="Agrupar (⌘G)"
                className="text-[11px] px-3 py-1 rounded-input border border-border text-gray hover:text-white font-semibold">⊞ Agrupar</button>
            </>
          )}
          {anyGrouped && (
            <button onClick={ungroupElements} title="Desagrupar (⌘⇧G)"
              className="text-[11px] px-3 py-1 rounded-input border border-border text-gray hover:text-white font-semibold">⊟ Desagrupar</button>
          )}

          {/* Lock */}
          <div className="w-px h-4 bg-border mx-1" />
          <button onClick={toggleLock}
            className="text-[11px] px-3 py-1 rounded-input border border-border text-gray hover:text-white font-semibold">
            {anyLocked ? '🔓 Desbloquear' : '🔒 Bloquear'}
          </button>

          {/* Link (single select) */}
          {selectedId && selectedEl?.type !== 'arrow' && selectedEl?.type !== 'line' && (
            <>
              <div className="w-px h-4 bg-border mx-1" />
              <button onClick={() => setShowLinkInput(v => !v)}
                className={`text-[11px] px-3 py-1 rounded-input border font-semibold ${
                  selectedEl?.link ? 'border-green/50 text-green bg-green/10' : 'border-border text-gray hover:text-white'
                }`}>
                🔗 {selectedEl?.link ? 'Editar link' : 'Link'}
              </button>
            </>
          )}

          {showLinkInput && (
            <>
              <input autoFocus placeholder="https://..." value={linkValue}
                onChange={e => setLinkValue(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && aplicarLink()}
                className="input flex-1 max-w-sm text-[12px] py-1" style={{ minWidth: 160 }} />
              <button onClick={aplicarLink} className="btn-primary text-[11px] py-1 px-3">Aplicar</button>
              {selectedEl?.link && (
                <button onClick={() => { setLinkValue(''); aplicarLink() }}
                  className="text-[11px] px-2 text-gray hover:text-red">Remover</button>
              )}
            </>
          )}

          <span className="text-[10px] text-gray ml-auto italic hidden lg:block">
            ⌘C copiar · ⌘D duplicar · ⌘G agrupar · ⌘] frente · Shift+Click multi-select
          </span>
        </div>
      )}

      {/* Hint bar (space pan) */}
      {spaceHeld && (
        <div className="px-3 py-1 bg-blue/10 border-b border-blue/20 text-[11px] text-blue">
          Pan ativo - arraste para mover o canvas
        </div>
      )}

      {/* ── Input file oculto ──────────────────────────────────────────── */}
      <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }}
        onChange={e => { const f = e.target.files?.[0]; if (f) uploadImagem(f); e.target.value = '' }} />

      {/* ── Canvas ────────────────────────────────────────────────────── */}
      <div ref={containerRef} className="relative overflow-hidden select-none"
        style={{ minHeight: isFullscreen ? '100vh' : 500, cursor, ...gridStyle }}>

        <Stage
          ref={stageRef}
          width={size.w} height={isFullscreen ? window.innerHeight - 50 : size.h}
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
              const isSelected = selectedIds.includes(el.id)
              const draggable = tool === 'select' && !spaceHeld && !el.locked
                && el.type !== 'line' && el.type !== 'arrow'
              const setRef = node => {
                if (node) shapeRefs.current[el.id] = node
                else delete shapeRefs.current[el.id]
              }
              const commonProps = {
                ref: setRef, draggable, rotation: el.rotation ?? 0,
                onClick:  (e) => handleElClick(el, e),
                onTap:    (e) => handleElClick(el, e),
                onDragStart: () => handleDragStart(el.id),
                onDragEnd: e => handleDragEnd(el.id, e),
                onTransformEnd: e => handleTransformEnd(el.id, e),
                onMouseEnter: () => { if (tool === 'arrow') setHoveredId(el.id) },
                onMouseLeave: () => { if (tool === 'arrow') setHoveredId(h => h === el.id ? null : h) },
                opacity: el.locked ? 0.6 : 1,
              }

              // Lock indicator
              const lockBadge = el.locked && isSelected ? (
                <Text text="🔒" x={(el.x ?? 0) - 5} y={(el.y ?? 0) - 20}
                  fontSize={14 / stageScale} listening={false} />
              ) : null

              // ── Seta conectora ──
              if (el.type === 'arrow') {
                return (
                  <KonvaArrow key={el.id}
                    points={getArrowPts(el)}
                    stroke={el.stroke ?? '#11121A'} strokeWidth={el.strokeWidth ?? 2}
                    fill={el.stroke ?? '#11121A'}
                    pointerLength={12} pointerWidth={8}
                    onClick={(e) => { setSelectedIds([el.id]) }}
                    onTap={() => setSelectedIds([el.id])}
                    hitStrokeWidth={12}
                  />
                )
              }

              // ── Traco livre ──
              if (el.type === 'line') {
                return <Line key={el.id} points={el.points} stroke={el.stroke}
                  strokeWidth={el.strokeWidth} tension={0.5} lineCap="round" lineJoin="round" />
              }

              // ── Retangulo ──
              if (el.type === 'rect') {
                return (
                  <React.Fragment key={el.id}>
                    <Rect x={el.x} y={el.y} width={el.w} height={el.h}
                      stroke={isSelected ? '#2222FF' : el.stroke}
                      strokeWidth={isSelected ? 2.5 : el.strokeWidth}
                      fill={el.fill} cornerRadius={4} {...commonProps} />
                    {lockBadge}
                  </React.Fragment>
                )
              }

              // ── Circulo ──
              if (el.type === 'circle') {
                return (
                  <React.Fragment key={el.id}>
                    <Circle x={el.x} y={el.y} radius={el.r}
                      stroke={isSelected ? '#2222FF' : el.stroke}
                      strokeWidth={isSelected ? 2.5 : el.strokeWidth}
                      fill={el.fill} {...commonProps} />
                    {lockBadge}
                  </React.Fragment>
                )
              }

              // ── Texto ──
              if (el.type === 'text') {
                return (
                  <React.Fragment key={el.id}>
                    <Text x={el.x} y={el.y} text={el.text}
                      fontSize={el.fontSize ?? 18} fill={el.fill}
                      fontFamily={el.fontFamily ?? 'Inter, sans-serif'}
                      fontStyle={el.fontStyle ?? 'normal'}
                      align={el.textAlign ?? 'left'}
                      {...commonProps}
                      onDblClick={() => setEditingText({ id: el.id, x: el.x, y: el.y, value: el.text })}
                      onDblTap={() => setEditingText({ id: el.id, x: el.x, y: el.y, value: el.text })}
                    />
                    {lockBadge}
                  </React.Fragment>
                )
              }

              // ── Sticky ──
              if (el.type === 'sticky') {
                return (
                  <React.Fragment key={el.id}>
                    <Group x={el.x} y={el.y} {...commonProps}>
                      <Rect width={el.w} height={el.h} fill={el.fill}
                        stroke={isSelected ? '#2222FF' : 'rgba(0,0,0,0.07)'}
                        strokeWidth={isSelected ? 2.5 : 1}
                        cornerRadius={4}
                        shadowColor="black" shadowBlur={8} shadowOpacity={0.12} shadowOffsetY={2} />
                      <Text text={el.text} x={10} y={10} width={el.w - 20} height={el.h - 20}
                        fontSize={13} fill="#11121A" wrap="word"
                        fontFamily={el.fontFamily ?? 'Inter, sans-serif'}
                        fontStyle={el.fontStyle ?? 'normal'}
                        align={el.textAlign ?? 'left'}
                        onDblClick={e => { e.cancelBubble = true; setEditingText({ id: el.id, x: el.x, y: el.y, value: el.text, sticky: true, w: el.w, h: el.h }) }}
                      />
                    </Group>
                    {lockBadge}
                  </React.Fragment>
                )
              }

              // ── Imagem ──
              if (el.type === 'image') {
                return (
                  <React.Fragment key={el.id}>
                    <URLImage src={el.src} x={el.x} y={el.y}
                      width={el.w} height={el.h} {...commonProps} />
                    {lockBadge}
                  </React.Fragment>
                )
              }

              return null
            })}

            {/* ── Handles de anchor (arrow tool) ────────────────── */}
            {tool === 'arrow' && hoveredEl && !drawingArrow && (
              getAnchors(hoveredEl).map(({ a, x, y }) => (
                <Circle key={`ah-${hoveredEl.id}-${a}`}
                  x={x} y={y}
                  radius={6 / stageScale}
                  fill="#2222FF" stroke="#fff" strokeWidth={1.5 / stageScale}
                  onMouseDown={e => handleAnchorDown(e, hoveredEl, a)}
                  onMouseEnter={() => setHoveredId(hoveredEl.id)}
                  hitStrokeWidth={12 / stageScale}
                />
              ))
            )}

            {/* ── Preview seta sendo desenhada ───────────────── */}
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

            {/* ── Rubber band selection rect ──────────────────── */}
            {selectionRect && (() => {
              const x = Math.min(selectionRect.x1, selectionRect.x2)
              const y = Math.min(selectionRect.y1, selectionRect.y2)
              const w = Math.abs(selectionRect.x2 - selectionRect.x1)
              const h = Math.abs(selectionRect.y2 - selectionRect.y1)
              if (w < 3 && h < 3) return null
              return (
                <Rect x={x} y={y} width={w} height={h}
                  stroke="#2222FF" strokeWidth={1 / stageScale}
                  fill="rgba(34,34,255,0.08)" dash={[4 / stageScale, 3 / stageScale]}
                  listening={false} />
              )
            })()}

            {/* ── Transformer ───────────────────────────────────── */}
            <Transformer ref={transformerRef}
              boundBoxFunc={(o, n) => (n.width < 20 || n.height < 20 ? o : n)}
              rotateEnabled
              enabledAnchors={['top-left','top-right','bottom-left','bottom-right','middle-left','middle-right','top-center','bottom-center']}
              anchorStroke="#2222FF" anchorFill="#FFFFFF" borderStroke="#2222FF"
              anchorSize={8}
            />

            {/* ── Bug #11: Handles de resize nos endpoints da seta selecionada ── */}
            {selectedEl?.type === 'arrow' && (() => {
              const pts = getArrowPts(selectedEl)
              const [fx, fy, tx, ty] = pts
              const r = 6 / stageScale
              const sw = 2 / stageScale
              return (
                <>
                  {/* Handle do ponto de origem */}
                  <Circle
                    x={fx} y={fy}
                    radius={r}
                    fill="#2222FF" stroke="#FFFFFF" strokeWidth={sw}
                    draggable
                    hitStrokeWidth={14 / stageScale}
                    onMouseEnter={() => { if (stageRef.current) stageRef.current.container().style.cursor = 'crosshair' }}
                    onMouseLeave={() => { if (stageRef.current) stageRef.current.container().style.cursor = cursor }}
                    onDragMove={e => {
                      const nx = e.target.x(), ny = e.target.y()
                      setElements(prev => prev.map(el =>
                        el.id === selectedId
                          ? { ...el, fromX: nx, fromY: ny, fromId: null, fromA: null }
                          : el
                      ))
                    }}
                    onDragEnd={e => {
                      const nx = e.target.x(), ny = e.target.y()
                      setElements(prev => {
                        const next = prev.map(el =>
                          el.id === selectedId
                            ? { ...el, fromX: nx, fromY: ny, fromId: null, fromA: null }
                            : el
                        )
                        return next
                      })
                      pushHistory(elementsRef.current)
                    }}
                  />
                  {/* Handle do ponto de destino */}
                  <Circle
                    x={tx} y={ty}
                    radius={r}
                    fill="#2222FF" stroke="#FFFFFF" strokeWidth={sw}
                    draggable
                    hitStrokeWidth={14 / stageScale}
                    onMouseEnter={() => { if (stageRef.current) stageRef.current.container().style.cursor = 'crosshair' }}
                    onMouseLeave={() => { if (stageRef.current) stageRef.current.container().style.cursor = cursor }}
                    onDragMove={e => {
                      const nx = e.target.x(), ny = e.target.y()
                      setElements(prev => prev.map(el =>
                        el.id === selectedId
                          ? { ...el, toX: nx, toY: ny, toId: null, toA: null }
                          : el
                      ))
                    }}
                    onDragEnd={e => {
                      const nx = e.target.x(), ny = e.target.y()
                      setElements(prev => {
                        const next = prev.map(el =>
                          el.id === selectedId
                            ? { ...el, toX: nx, toY: ny, toId: null, toA: null }
                            : el
                        )
                        return next
                      })
                      pushHistory(elementsRef.current)
                    }}
                  />
                </>
              )
            })()}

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
                fontSize: 11, background: '#19C37D', color: '#fff',
                borderRadius: 100, padding: '1px 8px',
                textDecoration: 'none', fontWeight: 600, lineHeight: 1.8,
                pointerEvents: tool === 'select' ? 'auto' : 'none',
                whiteSpace: 'nowrap', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis',
              }}
            >🔗 {el.link.replace(/^https?:\/\//, '').slice(0, 24)}</a>
          )
        })}

        {/* ── Overlay de edicao de texto ─────────────────────────── */}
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
                  fontSize: (editingText.sticky ? 13 : (el?.fontSize ?? 18)) * stageScale,
                  padding:  4, border: '2px solid #2222FF', borderRadius: 4, outline: 'none',
                  background: '#fff', color: '#11121A', resize: 'none',
                  fontFamily: ff, fontStyle: fs === 'bold' ? 'normal' : fs,
                  fontWeight: fs === 'bold' ? 700 : 400,
                  textAlign: el?.textAlign ?? 'left',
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
            <div style={{ fontWeight: 600 }}>Selecione uma ferramenta para comecar</div>
            <div style={{ fontSize: 11, marginTop: 6, lineHeight: 1.8 }}>
              ⌘+Scroll = zoom · ⎵+Drag = pan · Ctrl+V = colar imagem<br/>
              ⌘C/D = copiar/duplicar · Shift+Click = multi-select · Botao direito = menu<br/>
              F11 = tela cheia · ⌘G = agrupar · ⌘] = frente
            </div>
          </div>
        )}
      </div>

      {/* ── Context Menu ──────────────────────────────────────────────── */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          onAction={handleContextMenuAction}
          onClose={() => setContextMenu(null)}
          state={{
            hasSelection: someSelected,
            multiSelect,
            hasClipboard: clipboard.length > 0,
            isLocked: anyLocked,
            isGrouped: anyGrouped,
            hasGroup: anyGrouped,
          }}
        />
      )}
    </div>
  )
}
