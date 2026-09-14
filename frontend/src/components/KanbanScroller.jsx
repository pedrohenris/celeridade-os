/**
 * KanbanScroller.jsx — scroll horizontal com uma barra de rolagem ESPELHADA no topo.
 * Resolve o problema de ter que rolar até o fim da página pra alcançar a barra de baixo
 * (relatório de usabilidade ITEM-14/15/16). Sincroniza topo ↔ conteúdo nos dois sentidos.
 *
 * Uso: <KanbanScroller className="pb-2"><div className="flex gap-4 min-w-max">…colunas…</div></KanbanScroller>
 */
import { useRef, useEffect, useState, useCallback } from 'react'

export default function KanbanScroller({ children, className = '' }) {
  const topRef = useRef(null)
  const bodyRef = useRef(null)
  const [largura, setLargura] = useState(0)

  useEffect(() => {
    const el = bodyRef.current
    if (!el) return
    const update = () => setLargura(el.scrollWidth)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    for (const c of el.children) ro.observe(c)
    return () => ro.disconnect()
  }, [children])

  const syncFromTop = useCallback(() => {
    if (topRef.current && bodyRef.current) bodyRef.current.scrollLeft = topRef.current.scrollLeft
  }, [])
  const syncFromBody = useCallback(() => {
    if (topRef.current && bodyRef.current) topRef.current.scrollLeft = bodyRef.current.scrollLeft
  }, [])

  return (
    <>
      {/* Barra de rolagem espelhada no topo (só aparece quando há overflow) */}
      <div
        ref={topRef}
        onScroll={syncFromTop}
        aria-hidden="true"
        className="overflow-x-auto overflow-y-hidden"
        style={{ height: 12 }}
      >
        <div style={{ width: largura, height: 1 }} />
      </div>
      <div ref={bodyRef} onScroll={syncFromBody} className={`overflow-x-auto ${className}`}>
        {children}
      </div>
    </>
  )
}
