/**
 * MiroBoardCanvas.jsx — Canvas Celeridade Board
 * Ferramentas: select, pencil, rect, círculo, texto, sticky, imagem
 * Recursos: resize via Transformer, link clicável, paste de imagem (Ctrl+V),
 *           upload de imagem, delete, undo/redo, auto-save, export PNG
 */
import { useEffect, useRef, useState, useCallback } from 'react'
import { Stage, Layer, Rect, Circle, Text, Line, Group, Image as KonvaImage, Transformer } from 'react-konva'
import { supabase } from '../../lib/supabase'

const TOOLS = [
  { key: 'select',    icon: '↖',  label: 'Selecionar' },
  { key: 'pencil',    icon: '✏️', label: 'Desenhar'   },
  { key: 'rectangle', icon: '▭',  label: 'Retângulo'  },
  { key: 'circle',    icon: '○',  label: 'Círculo'    },
  { key: 'text',      icon: 'T',  label: 'Texto'      },
  { key: 'sticky',    icon: '🟨', label: 'Sticky'     },
  { key: 'image',     icon: '🖼️', label: 'Imagem'     },
]

const CORES = ['#0F172A', '#3B82F6', '#7C3AED', '#00C875', '#FDAB3D', '#E2445C', '#14B8A6']
const CORES_STICKY = ['#FEF08A', '#BAE6FD', '#BBF7D0', '#FBCFE8', '#DDD6FE', '#FED7AA']

let elementCounter = 0
const genId = () => `el-${Date.now()}-${++elementCounter}`

// Componente Image que carrega de URL
function URLImage({ src, ...props }) {
  const [img, setImg] = useState(null)
  useEffect(() => {
    if (!src) return
    const image = new window.Image()
    image.crossOrigin = 'anonymous'
    image.src = src
    image.onload = () => setImg(image)
    image.onerror = () => setImg(null)
  }, [src])
  if (!img) return null
  return <KonvaImage image={img} {...props} />
}

export default function MiroBoardCanvas({ projetoId, boardId: boardIdProp, fullHeight = false }) {
  const stageRef         = useRef(null)
  const containerRef     = useRef(null)
  const transformerRef   = useRef(null)
  const shapeRefs        = useRef({})
  const fileInputRef     = useRef(null)

  const [tool, setTool]               = useState('select')
  const [cor, setCor]                 = useState('#3B82F6')
  const [elements, setElements]       = useState([])
  const [isDrawing, setIsDrawing]     = useState(false)
  const [selectedId, setSelectedId]   = useState(null)
  const [history, setHistory]         = useState([[]])
  const [historyStep, setHistoryStep] = useState(0)
  const [boardId, setBoardId]         = useState(boardIdProp ?? null)
  const [saveStatus, setSaveStatus]   = useState('idle')
  const [size, setSize]               = useState({ w: 800, h: 600 })
  const [editingText, setEditingText] = useState(null)
  const [showLinkInput, setShowLinkInput] = useState(false)
  const [linkValue, setLinkValue]     = useState('')

  // Sincroniza tamanho com container
  useEffect(() => {
    function updateSize() {
      if (containerRef.current) {
        setSize({
          w: containerRef.current.clientWidth,
          h: fullHeight ? window.innerHeight - 180 : Math.max(500, window.innerHeight - 280),
        })
      }
    }
    updateSize()
    window.addEventListener('resize', updateSize)
    return () => window.removeEventListener('resize', updateSize)
  }, [fullHeight])

  // Load board
  useEffect(() => {
    if (boardIdProp) {
      ;(async () => {
        const { data } = await supabase.from('miro_boards').select('*').eq('id', boardIdProp).maybeSingle()
        if (data) {
          setBoardId(data.id)
          const objs = data.canvas_data?.objects ?? []
          setElements(objs); setHistory([objs])
        }
      })()
      return
    }
    if (!projetoId) return
    ;(async () => {
      const { data } = await supabase.from('miro_boards').select('*').eq('projeto_id', projetoId).order('created_at').limit(1).maybeSingle()
      if (data) {
        setBoardId(data.id)
        const objs = data.canvas_data?.objects ?? []
        setElements(objs); setHistory([objs])
      } else {
        const { data: novo } = await supabase
          .from('miro_boards')
          .insert({ projeto_id: projetoId, titulo: 'Quadro do projeto', canvas_data: { objects: [], background: '#ffffff' } })
          .select().single()
        if (novo) setBoardId(novo.id)
      }
    })()
  }, [projetoId, boardIdProp])

  // Auto-save (debounce 2s)
  useEffect(() => {
    if (!boardId) return
    setSaveStatus('idle')
    const t = setTimeout(async () => {
      setSaveStatus('saving')
      const { error } = await supabase
        .from('miro_boards')
        .update({ canvas_data: { objects: elements, background: '#ffffff' } })
        .eq('id', boardId)
      setSaveStatus(error ? 'error' : 'saved')
      setTimeout(() => setSaveStatus('idle'), 1500)
    }, 2000)
    return () => clearTimeout(t)
  }, [elements, boardId])

  // Vincula transformer ao elemento selecionado
  useEffect(() => {
    if (!transformerRef.current) return
    if (selectedId && shapeRefs.current[selectedId]) {
      transformerRef.current.nodes([shapeRefs.current[selectedId]])
      transformerRef.current.getLayer().batchDraw()
    } else {
      transformerRef.current.nodes([])
    }
  }, [selectedId, elements])

  // Sincroniza link input com elemento selecionado
  useEffect(() => {
    if (selectedId) {
      const el = elements.find((e) => e.id === selectedId)
      setLinkValue(el?.link ?? '')
    } else {
      setShowLinkInput(false)
    }
  }, [selectedId, elements])

  const pushHistory = useCallback((next) => {
    const sliced = history.slice(0, historyStep + 1)
    setHistory([...sliced, next])
    setHistoryStep(sliced.length)
  }, [history, historyStep])

  function undo() {
    if (historyStep === 0) return
    const newStep = historyStep - 1
    setHistoryStep(newStep); setElements(history[newStep]); setSelectedId(null)
  }
  function redo() {
    if (historyStep >= history.length - 1) return
    const newStep = historyStep + 1
    setHistoryStep(newStep); setElements(history[newStep]); setSelectedId(null)
  }

  function deleteSelected() {
    if (!selectedId) return
    const next = elements.filter((el) => el.id !== selectedId)
    setElements(next); pushHistory(next); setSelectedId(null)
  }

  // Aplicar link ao selecionado
  function aplicarLink() {
    if (!selectedId) return
    const next = elements.map((el) =>
      el.id === selectedId ? { ...el, link: linkValue.trim() || null } : el
    )
    setElements(next); pushHistory(next)
    setShowLinkInput(false)
  }

  // Upload de imagem (arquivo local)
  async function uploadImagem(file) {
    if (!file || !file.type.startsWith('image/')) return
    const path = `${Date.now()}-${Math.random().toString(36).slice(2,8)}-${file.name}`
    const { error } = await supabase.storage.from('board-images').upload(path, file, { upsert: false })
    if (error) { alert('Erro ao subir imagem: ' + error.message); return }
    const { data } = supabase.storage.from('board-images').getPublicUrl(path)
    inserirImagem(data.publicUrl, 100, 100)
  }

  function inserirImagem(url, x = 100, y = 100, w = 240, h = 180) {
    const id = genId()
    const novo = { id, type: 'image', x, y, w, h, src: url }
    const next = [...elements, novo]
    setElements(next); pushHistory(next)
    setSelectedId(id); setTool('select')
  }

  // Paste de imagem (Ctrl+V)
  useEffect(() => {
    async function onPaste(e) {
      if (editingText) return
      const items = e.clipboardData?.items
      if (!items) return
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          e.preventDefault()
          const blob = item.getAsFile()
          if (blob) await uploadImagem(blob)
          return
        }
      }
      // Paste de URL de imagem
      const text = e.clipboardData.getData('text')
      if (text && /^https?:\/\/.+\.(png|jpg|jpeg|gif|webp|svg)(\?.*)?$/i.test(text)) {
        e.preventDefault()
        inserirImagem(text)
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [editingText, elements])

  // Eventos de mouse no Stage
  function handleMouseDown(e) {
    const pos = e.target.getStage().getPointerPosition()
    const clickOnEmpty = e.target === e.target.getStage()

    if (tool === 'select') {
      if (clickOnEmpty) setSelectedId(null)
      return
    }

    if (tool === 'image' && clickOnEmpty) {
      fileInputRef.current?.click()
      return
    }

    if (tool === 'text' && clickOnEmpty) {
      const id = genId()
      const novo = { id, type: 'text', x: pos.x, y: pos.y, text: 'Digite...', fontSize: 18, fill: cor }
      const next = [...elements, novo]
      setElements(next); pushHistory(next)
      setEditingText({ id, x: pos.x, y: pos.y, value: 'Digite...' })
      return
    }

    if (tool === 'sticky' && clickOnEmpty) {
      const id = genId()
      const corSticky = CORES_STICKY[elements.filter((e) => e.type === 'sticky').length % CORES_STICKY.length]
      const novo = { id, type: 'sticky', x: pos.x, y: pos.y, w: 160, h: 120, fill: corSticky, text: 'Nota...' }
      const next = [...elements, novo]
      setElements(next); pushHistory(next)
      return
    }

    setIsDrawing(true)
    const id = genId()
    if (tool === 'pencil') {
      setElements([...elements, { id, type: 'line', points: [pos.x, pos.y], stroke: cor, strokeWidth: 2.5 }])
    } else if (tool === 'rectangle') {
      setElements([...elements, { id, type: 'rect', x: pos.x, y: pos.y, w: 0, h: 0, stroke: cor, strokeWidth: 2, fill: `${cor}15` }])
    } else if (tool === 'circle') {
      setElements([...elements, { id, type: 'circle', x: pos.x, y: pos.y, r: 0, stroke: cor, strokeWidth: 2, fill: `${cor}15` }])
    }
  }

  function handleMouseMove(e) {
    if (!isDrawing) return
    const pos = e.target.getStage().getPointerPosition()
    const last = elements[elements.length - 1]
    if (!last) return
    const updated = [...elements]
    const item = { ...last }
    if (item.type === 'line') {
      item.points = [...item.points, pos.x, pos.y]
    } else if (item.type === 'rect') {
      item.w = pos.x - item.x
      item.h = pos.y - item.y
    } else if (item.type === 'circle') {
      const dx = pos.x - item.x, dy = pos.y - item.y
      item.r = Math.sqrt(dx * dx + dy * dy)
    }
    updated[updated.length - 1] = item
    setElements(updated)
  }

  function handleMouseUp() {
    if (!isDrawing) return
    setIsDrawing(false)
    pushHistory(elements)
  }

  function handleDragEnd(id, e) {
    const next = elements.map((el) =>
      el.id === id ? { ...el, x: e.target.x(), y: e.target.y() } : el
    )
    setElements(next); pushHistory(next)
  }

  // Transform end — capturar nova dimensão
  function handleTransformEnd(id, e) {
    const node = e.target
    const scaleX = node.scaleX(), scaleY = node.scaleY()
    node.scaleX(1); node.scaleY(1)
    const next = elements.map((el) => {
      if (el.id !== id) return el
      const updates = { x: node.x(), y: node.y(), rotation: node.rotation() }
      if (el.type === 'rect' || el.type === 'sticky' || el.type === 'image') {
        updates.w = Math.max(20, el.w * scaleX)
        updates.h = Math.max(20, el.h * scaleY)
      } else if (el.type === 'circle') {
        updates.r = Math.max(10, el.r * ((scaleX + scaleY) / 2))
      } else if (el.type === 'text') {
        updates.fontSize = Math.max(8, (el.fontSize ?? 18) * scaleY)
      }
      return { ...el, ...updates }
    })
    setElements(next); pushHistory(next)
  }

  // Click em elemento (select e/ou abrir link)
  function handleElementClick(el) {
    if (tool !== 'select') return
    if (selectedId === el.id && el.link) {
      window.open(el.link, '_blank', 'noopener,noreferrer')
      return
    }
    setSelectedId(el.id)
  }

  // Atalhos de teclado
  useEffect(() => {
    function onKey(e) {
      if (editingText) return
      const target = e.target
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault(); deleteSelected()
      }
      if (e.key === 'Escape') { setSelectedId(null); setEditingText(null); setShowLinkInput(false) }
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) { e.preventDefault(); undo() }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) { e.preventDefault(); redo() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedId, elements, editingText, history, historyStep])

  function clearAll() {
    if (!confirm('Limpar todo o canvas?')) return
    setElements([]); pushHistory([]); setSelectedId(null)
  }

  function exportPNG() {
    if (!stageRef.current) return
    const uri = stageRef.current.toDataURL({ pixelRatio: 2 })
    const link = document.createElement('a')
    link.download = `celeridade-board-${(boardId || 'export').slice(0, 8)}.png`
    link.href = uri
    document.body.appendChild(link); link.click(); document.body.removeChild(link)
  }

  function commitTextEdit() {
    if (!editingText) return
    const next = elements.map((el) =>
      el.id === editingText.id ? { ...el, text: editingText.value || 'Texto' } : el
    )
    setElements(next); pushHistory(next); setEditingText(null)
  }

  function editStickyText(id, value) {
    const next = elements.map((el) => el.id === id ? { ...el, text: value } : el)
    setElements(next)
  }

  const selectedEl = elements.find((e) => e.id === selectedId)

  return (
    <div className="card overflow-hidden" style={{ background: '#FFFFFF' }}>
      {/* Toolbar */}
      <div className="flex items-center gap-1.5 px-3 py-2 border-b border-border flex-wrap">
        {TOOLS.map((t) => (
          <button
            key={t.key}
            onClick={() => { setTool(t.key); if (t.key !== 'select') setSelectedId(null) }}
            className={[
              'w-8 h-8 rounded-input flex items-center justify-center text-[14px] transition-colors border',
              tool === t.key ? 'bg-blue text-surface border-blue' : 'border-border text-gray hover:text-white hover:border-blue/40',
            ].join(' ')}
            title={t.label}
          >
            {t.icon}
          </button>
        ))}

        <div className="w-px h-6 bg-border mx-1" />

        <div className="flex gap-1">
          {CORES.map((c) => (
            <button
              key={c}
              onClick={() => setCor(c)}
              className="w-6 h-6 rounded-full border-2 transition-transform"
              style={{
                background: c,
                borderColor: cor === c ? '#0F172A' : 'transparent',
                transform: cor === c ? 'scale(1.15)' : 'none',
              }}
              title={c}
            />
          ))}
        </div>

        <div className="w-px h-6 bg-border mx-1" />

        <button onClick={undo} disabled={historyStep === 0}
          className="text-[12px] px-2 py-1 rounded-input border border-border text-gray hover:text-white disabled:opacity-30"
          title="Desfazer (Ctrl+Z)">↶ Undo</button>
        <button onClick={redo} disabled={historyStep >= history.length - 1}
          className="text-[12px] px-2 py-1 rounded-input border border-border text-gray hover:text-white disabled:opacity-30"
          title="Refazer">↷ Redo</button>
        <button onClick={clearAll}
          className="text-[12px] px-2 py-1 rounded-input border border-border text-gray hover:text-red">🗑 Limpar</button>

        <div className="flex-1" />

        <span className={[
          'text-[10px] uppercase tracking-wider transition-opacity',
          saveStatus === 'saving' ? 'text-gray' :
          saveStatus === 'saved'  ? 'text-green' :
          saveStatus === 'error'  ? 'text-red' : 'opacity-0',
        ].join(' ')}>
          {saveStatus === 'saving' ? 'Salvando…' : saveStatus === 'saved' ? '✓ Salvo' : saveStatus === 'error' ? 'Erro' : '—'}
        </span>

        <button onClick={exportPNG}
          className="text-[12px] px-3 py-1 rounded-input border border-blue text-blue hover:bg-blue/10 font-semibold">⬇ PNG</button>
      </div>

      {/* Painel contextual para elemento selecionado */}
      {selectedEl && (
        <div className="flex items-center gap-2 px-3 py-2 border-b border-border bg-blue/5 flex-wrap">
          <span className="text-[11px] font-bold text-blue uppercase tracking-wider">{selectedEl.type}</span>
          <span className="text-[11px] text-gray">selecionado</span>
          <div className="w-px h-4 bg-border mx-1" />

          <button
            onClick={deleteSelected}
            className="text-[11px] px-3 py-1 rounded-input border border-red/40 text-red hover:bg-red/10 font-semibold"
          >🗑 Deletar</button>

          <button
            onClick={() => setShowLinkInput((v) => !v)}
            className={`text-[11px] px-3 py-1 rounded-input border font-semibold ${
              selectedEl.link ? 'border-green/50 text-green bg-green/10' : 'border-border text-gray hover:text-white'
            }`}
          >
            🔗 {selectedEl.link ? 'Editar link' : 'Adicionar link'}
          </button>

          {showLinkInput && (
            <>
              <input
                autoFocus
                placeholder="https://..."
                value={linkValue}
                onChange={(e) => setLinkValue(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && aplicarLink()}
                className="input flex-1 max-w-md text-[12px] py-1.5"
                style={{ minWidth: 200 }}
              />
              <button onClick={aplicarLink} className="btn-primary text-[11px] py-1.5 px-3">Aplicar</button>
              {selectedEl.link && (
                <button
                  onClick={() => { setLinkValue(''); aplicarLink() }}
                  className="text-[11px] px-2 py-1 text-gray hover:text-red"
                >Remover</button>
              )}
            </>
          )}

          <span className="text-[10px] text-gray ml-auto italic">
            Arraste cantos para redimensionar · Clique 2x p/ editar texto · Clique no selecionado p/ abrir link
          </span>
        </div>
      )}

      {/* Input file oculto */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadImagem(f); e.target.value = '' }}
      />

      {/* Canvas */}
      <div ref={containerRef} className="relative bg-surface-2" style={{ minHeight: 500 }}>
        <Stage
          ref={stageRef}
          width={size.w}
          height={size.h}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onTouchStart={handleMouseDown}
          onTouchMove={handleMouseMove}
          onTouchEnd={handleMouseUp}
        >
          <Layer>
            {/* Grid */}
            {[...Array(Math.ceil(size.w / 20))].map((_, i) => (
              <Line key={`v-${i}`} points={[i * 20, 0, i * 20, size.h]} stroke="#F1F5F9" strokeWidth={0.5} />
            ))}
            {[...Array(Math.ceil(size.h / 20))].map((_, i) => (
              <Line key={`h-${i}`} points={[0, i * 20, size.w, i * 20]} stroke="#F1F5F9" strokeWidth={0.5} />
            ))}

            {elements.map((el) => {
              const draggable = tool === 'select'
              const setRef = (node) => { if (node) shapeRefs.current[el.id] = node }
              const commonProps = {
                ref: setRef,
                draggable,
                rotation: el.rotation ?? 0,
                onClick: () => handleElementClick(el),
                onTap:   () => handleElementClick(el),
                onDragEnd: (e) => handleDragEnd(el.id, e),
                onTransformEnd: (e) => handleTransformEnd(el.id, e),
              }

              if (el.type === 'line') {
                return (
                  <Line key={el.id} points={el.points} stroke={el.stroke} strokeWidth={el.strokeWidth}
                    tension={0.5} lineCap="round" lineJoin="round" />
                )
              }
              if (el.type === 'rect') {
                return (
                  <Rect key={el.id} x={el.x} y={el.y} width={el.w} height={el.h}
                    stroke={el.stroke} strokeWidth={el.strokeWidth} fill={el.fill} {...commonProps} />
                )
              }
              if (el.type === 'circle') {
                return (
                  <Circle key={el.id} x={el.x} y={el.y} radius={el.r}
                    stroke={el.stroke} strokeWidth={el.strokeWidth} fill={el.fill} {...commonProps} />
                )
              }
              if (el.type === 'text') {
                return (
                  <Text
                    key={el.id} x={el.x} y={el.y} text={el.text}
                    fontSize={el.fontSize} fill={el.fill}
                    fontFamily="Inter, sans-serif"
                    {...commonProps}
                    onDblClick={() => setEditingText({ id: el.id, x: el.x, y: el.y, value: el.text })}
                  />
                )
              }
              if (el.type === 'sticky') {
                return (
                  <Group key={el.id} x={el.x} y={el.y} {...commonProps}>
                    <Rect width={el.w} height={el.h} fill={el.fill}
                      stroke={selectedId === el.id ? '#0F172A' : '#0001'}
                      strokeWidth={selectedId === el.id ? 2.5 : 1}
                      cornerRadius={4} shadowColor="black" shadowBlur={6} shadowOpacity={0.15} shadowOffsetY={2} />
                    <Text text={el.text} x={10} y={10}
                      width={el.w - 20} height={el.h - 20}
                      fontSize={13} fontFamily="Inter, sans-serif" fill="#0F172A"
                      onDblClick={(e) => { e.cancelBubble = true; setEditingText({ id: el.id, x: el.x, y: el.y, value: el.text, sticky: true, w: el.w, h: el.h }) }} />
                  </Group>
                )
              }
              if (el.type === 'image') {
                return (
                  <URLImage
                    key={el.id}
                    src={el.src}
                    x={el.x} y={el.y} width={el.w} height={el.h}
                    {...commonProps}
                  />
                )
              }
              return null
            })}

            {/* Transformer para resize */}
            <Transformer
              ref={transformerRef}
              boundBoxFunc={(oldBox, newBox) => {
                if (newBox.width < 20 || newBox.height < 20) return oldBox
                return newBox
              }}
              rotateEnabled={true}
              enabledAnchors={['top-left','top-right','bottom-left','bottom-right','middle-left','middle-right','top-center','bottom-center']}
              anchorStroke="#3B82F6"
              anchorFill="#FFFFFF"
              borderStroke="#3B82F6"
            />
          </Layer>
        </Stage>

        {/* Badges de link */}
        {elements.filter((e) => e.link).map((el) => {
          let x = el.x, y = el.y
          if (el.type === 'circle') { x = el.x - 10; y = el.y - el.r - 18 }
          else { y = y - 18 }
          return (
            <a
              key={`link-${el.id}`}
              href={el.link}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                position: 'absolute', left: x, top: y, fontSize: 11,
                background: '#00C875', color: '#fff', borderRadius: 100,
                padding: '1px 8px', textDecoration: 'none', fontWeight: 600,
                pointerEvents: tool === 'select' ? 'auto' : 'none',
                whiteSpace: 'nowrap', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis',
              }}
              title={el.link}
            >🔗 {el.link.replace(/^https?:\/\//, '').slice(0, 24)}</a>
          )
        })}

        {/* Overlay edição de texto */}
        {editingText && (
          <div style={{ position: 'absolute', left: editingText.x, top: editingText.y, zIndex: 10 }}>
            <textarea
              autoFocus
              value={editingText.value}
              onChange={(e) => {
                setEditingText({ ...editingText, value: e.target.value })
                if (editingText.sticky) editStickyText(editingText.id, e.target.value)
              }}
              onBlur={commitTextEdit}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commitTextEdit() } }}
              style={{
                width: editingText.sticky ? editingText.w - 20 : 200,
                height: editingText.sticky ? editingText.h - 20 : 30,
                fontSize: editingText.sticky ? 13 : 18, padding: 4,
                border: '2px solid #3B82F6', borderRadius: 4, outline: 'none',
                background: '#fff', color: '#0F172A', fontFamily: 'Inter, sans-serif', resize: 'none',
              }}
            />
          </div>
        )}

        {elements.length === 0 && tool === 'select' && (
          <div style={{
            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
            color: '#94A3B8', fontSize: 13, textAlign: 'center', pointerEvents: 'none',
          }}>
            <div style={{ fontSize: 40, marginBottom: 8 }}>🎨</div>
            <div>Selecione uma ferramenta acima para começar</div>
            <div style={{ fontSize: 11, marginTop: 4 }}>Ctrl+V cola imagens · Ctrl+Z desfaz · Delete remove</div>
          </div>
        )}
      </div>
    </div>
  )
}
