/**
 * SwotQuadrante.jsx — Um quadrante editável da Matriz SWOT
 * Props: titulo, cor, bgCor, items[], onAdd, onUpdate(item), onDelete(id)
 */
import { useState } from 'react'

export default function SwotQuadrante({ titulo, cor, bgCor, items = [], onAdd, onUpdate, onDelete }) {
  const [novo, setNovo] = useState('')
  const [editandoId, setEditandoId] = useState(null)
  const [editTexto, setEditTexto] = useState('')

  function handleAdd() {
    const t = novo.trim()
    if (!t) return
    onAdd?.(t)
    setNovo('')
  }

  function startEdit(item) {
    setEditandoId(item.id)
    setEditTexto(item.texto)
  }

  function saveEdit(item) {
    const t = editTexto.trim()
    if (t && t !== item.texto) onUpdate?.({ ...item, texto: t })
    setEditandoId(null)
  }

  return (
    <div
      style={{
        border: `2px solid ${cor}30`,
        borderTop: `3px solid ${cor}`,
        borderRadius: 12,
        backgroundColor: bgCor,
        padding: '12px 14px 14px',
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        minHeight: 180,
      }}
    >
      <div style={{ fontSize: 11, fontWeight: 700, color: cor, letterSpacing: '0.07em', textTransform: 'uppercase', marginBottom: 4 }}>
        {titulo}
      </div>

      {items.map((item) =>
        editandoId === item.id ? (
          <div key={item.id} style={{ display: 'flex', gap: 6 }}>
            <textarea
              autoFocus
              value={editTexto}
              onChange={(e) => setEditTexto(e.target.value)}
              onBlur={() => saveEdit(item)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); saveEdit(item) } if (e.key === 'Escape') setEditandoId(null) }}
              style={{
                flex: 1, resize: 'none', fontSize: 12, color: '#0F172A',
                border: `2px solid ${cor}`, borderRadius: 6, padding: '4px 8px',
                background: '#fff', outline: 'none', lineHeight: 1.4,
              }}
              rows={2}
            />
          </div>
        ) : (
          <div
            key={item.id}
            style={{
              display: 'flex', alignItems: 'flex-start', gap: 6,
              padding: '5px 8px', borderRadius: 6,
              background: 'rgba(255,255,255,0.7)',
              border: '1px solid rgba(0,0,0,0.05)',
              cursor: 'pointer',
            }}
            onClick={() => startEdit(item)}
            title="Clique para editar"
          >
            <span style={{ flex: 1, fontSize: 12, color: '#334155', lineHeight: 1.45 }}>{item.texto}</span>
            <button
              onClick={(e) => { e.stopPropagation(); onDelete?.(item.id) }}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8', fontSize: 14, lineHeight: 1, padding: 0, flexShrink: 0, marginTop: 1 }}
              title="Remover"
            >×</button>
          </div>
        )
      )}

      {/* Input para novo item */}
      <div style={{ display: 'flex', gap: 5, marginTop: 4 }}>
        <input
          value={novo}
          onChange={(e) => setNovo(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          placeholder="+ Adicionar item…"
          style={{
            flex: 1, fontSize: 12, padding: '5px 8px', borderRadius: 6,
            border: `1px dashed ${cor}50`, background: 'rgba(255,255,255,0.6)',
            outline: 'none', color: '#64748B',
          }}
          onFocus={(e) => { e.target.style.borderColor = cor; e.target.style.borderStyle = 'solid' }}
          onBlur={(e) => { e.target.style.borderColor = `${cor}50`; e.target.style.borderStyle = 'dashed' }}
        />
        {novo.trim() && (
          <button
            onClick={handleAdd}
            style={{ background: cor, color: '#fff', border: 'none', borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: 'pointer', fontWeight: 600 }}
          >+</button>
        )}
      </div>
    </div>
  )
}
