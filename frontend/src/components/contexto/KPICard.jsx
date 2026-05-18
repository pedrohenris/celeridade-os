/**
 * KPICard.jsx — Card de indicador com histórico e mini gráfico
 * Props: kpi, historico[], onUpdate(kpi), onDelete(id)
 */
import { useState, useEffect, useRef } from 'react'

const TENDENCIA = {
  subindo:  { icon: '↑', color: '#00C875', label: 'Subindo'   },
  caindo:   { icon: '↓', color: '#E2445C', label: 'Caindo'    },
  estavel:  { icon: '→', color: '#FDAB3D', label: 'Estável'   },
}

function MiniLineChart({ historico = [] }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || historico.length < 2) return
    const ctx = canvas.getContext('2d')
    const w = canvas.width, h = canvas.height
    const values = historico.map((h) => Number(h.valor))
    const min = Math.min(...values), max = Math.max(...values)
    const range = max - min || 1

    ctx.clearRect(0, 0, w, h)
    ctx.strokeStyle = '#3B82F6'
    ctx.lineWidth = 2
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.beginPath()

    values.forEach((v, i) => {
      const x = (i / (values.length - 1)) * (w - 4) + 2
      const y = h - 4 - ((v - min) / range) * (h - 8)
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.stroke()

    // Gradient fill
    const grad = ctx.createLinearGradient(0, 0, 0, h)
    grad.addColorStop(0, 'rgba(59,130,246,0.15)')
    grad.addColorStop(1, 'rgba(59,130,246,0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    values.forEach((v, i) => {
      const x = (i / (values.length - 1)) * (w - 4) + 2
      const y = h - 4 - ((v - min) / range) * (h - 8)
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.lineTo((w - 4) + 2, h)
    ctx.lineTo(2, h)
    ctx.closePath()
    ctx.fill()
  }, [historico])

  if (historico.length < 2) return null

  return (
    <canvas
      ref={canvasRef}
      width={100}
      height={36}
      style={{ display: 'block', width: '100%', height: 36 }}
    />
  )
}

export default function KPICard({ kpi, historico = [], onUpdate, onDelete }) {
  const [editando, setEditando] = useState(false)
  const [form, setForm]         = useState({ ...kpi })
  const [saving, setSaving]     = useState(false)

  const pct = kpi.meta > 0 ? Math.min(Math.round((Number(kpi.valor_atual) / kpi.meta) * 100), 100) : null
  const tend = TENDENCIA[kpi.tendencia] ?? TENDENCIA.estavel

  async function salvar() {
    setSaving(true)
    await onUpdate?.({
      ...form,
      meta: form.meta !== '' ? Number(form.meta) : null,
      valor_atual: form.valor_atual !== '' ? Number(form.valor_atual) : null,
    })
    setSaving(false)
    setEditando(false)
  }

  if (editando) {
    return (
      <div className="card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: '#3B82F6', letterSpacing: '0.07em', textTransform: 'uppercase' }}>
          Editar KPI
        </div>
        <input
          autoFocus
          placeholder="Nome do KPI"
          value={form.nome}
          onChange={(e) => setForm((v) => ({ ...v, nome: e.target.value }))}
          style={{ fontSize: 13, padding: '6px 10px', border: '1.5px solid #3B82F6', borderRadius: 7, color: '#0F172A', outline: 'none', fontFamily: 'Inter, sans-serif' }}
        />
        <input
          placeholder="Descrição"
          value={form.descricao ?? ''}
          onChange={(e) => setForm((v) => ({ ...v, descricao: e.target.value }))}
          style={{ fontSize: 12, padding: '6px 10px', border: '1.5px solid #E2E8F0', borderRadius: 7, color: '#0F172A', outline: 'none', fontFamily: 'Inter, sans-serif' }}
        />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
          <div>
            <label style={{ fontSize: 10, color: '#94A3B8', fontWeight: 600 }}>Valor atual</label>
            <input type="number" value={form.valor_atual ?? ''} onChange={(e) => setForm((v) => ({ ...v, valor_atual: e.target.value }))}
              style={{ width: '100%', fontSize: 12, padding: '5px 8px', border: '1.5px solid #E2E8F0', borderRadius: 7, color: '#0F172A', outline: 'none', marginTop: 2 }} />
          </div>
          <div>
            <label style={{ fontSize: 10, color: '#94A3B8', fontWeight: 600 }}>Meta</label>
            <input type="number" value={form.meta ?? ''} onChange={(e) => setForm((v) => ({ ...v, meta: e.target.value }))}
              style={{ width: '100%', fontSize: 12, padding: '5px 8px', border: '1.5px solid #E2E8F0', borderRadius: 7, color: '#0F172A', outline: 'none', marginTop: 2 }} />
          </div>
          <div>
            <label style={{ fontSize: 10, color: '#94A3B8', fontWeight: 600 }}>Unidade</label>
            <input value={form.unidade ?? ''} onChange={(e) => setForm((v) => ({ ...v, unidade: e.target.value }))}
              style={{ width: '100%', fontSize: 12, padding: '5px 8px', border: '1.5px solid #E2E8F0', borderRadius: 7, color: '#0F172A', outline: 'none', marginTop: 2 }} />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <label style={{ fontSize: 10, color: '#94A3B8', fontWeight: 600, alignSelf: 'center' }}>Tendência</label>
          {['subindo','estavel','caindo'].map((t) => (
            <button key={t} onClick={() => setForm((v) => ({ ...v, tendencia: t }))}
              style={{
                padding: '3px 10px', borderRadius: 100, fontSize: 11, fontWeight: 600, cursor: 'pointer',
                border: form.tendencia === t ? '2px solid currentColor' : '2px solid #E2E8F0',
                background: form.tendencia === t ? TENDENCIA[t].color + '15' : 'transparent',
                color: TENDENCIA[t].color,
              }}>
              {TENDENCIA[t].icon} {TENDENCIA[t].label}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
          <button onClick={() => { if (confirm('Excluir este KPI?')) onDelete?.(kpi.id) }}
            style={{ background: '#FEF2F2', color: '#E2445C', border: 'none', borderRadius: 7, padding: '6px 12px', fontSize: 12, cursor: 'pointer', fontWeight: 600 }}>
            Excluir
          </button>
          <button onClick={() => setEditando(false)} style={{ background: '#F1F5F9', color: '#64748B', border: 'none', borderRadius: 7, padding: '6px 12px', fontSize: 12, cursor: 'pointer', fontWeight: 600 }}>
            Cancelar
          </button>
          <button onClick={salvar} disabled={saving} style={{ background: '#3B82F6', color: '#fff', border: 'none', borderRadius: 7, padding: '6px 14px', fontSize: 12, cursor: 'pointer', fontWeight: 600 }}>
            {saving ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div
      className="card"
      style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10, cursor: 'default' }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#0F172A', marginBottom: 2 }}>{kpi.nome}</div>
          {kpi.descricao && <div style={{ fontSize: 11, color: '#94A3B8', lineHeight: 1.4 }}>{kpi.descricao}</div>}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 15, color: tend.color, fontWeight: 700, lineHeight: 1 }}>{tend.icon}</span>
          <button
            onClick={() => { setForm({ ...kpi }); setEditando(true) }}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8', fontSize: 13, padding: '2px 4px' }}
            title="Editar"
          >✎</button>
        </div>
      </div>

      {/* Valor e meta */}
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <span style={{ fontSize: 22, fontWeight: 800, color: '#0F172A', lineHeight: 1 }}>
          {kpi.valor_atual ?? '—'}
        </span>
        {kpi.unidade && <span style={{ fontSize: 13, color: '#64748B', fontWeight: 500 }}>{kpi.unidade}</span>}
        {kpi.meta && (
          <span style={{ fontSize: 12, color: '#94A3B8', marginLeft: 4 }}>/ {kpi.meta}{kpi.unidade ? ` ${kpi.unidade}` : ''}</span>
        )}
        {pct !== null && (
          <span style={{
            marginLeft: 'auto', fontSize: 12, fontWeight: 700,
            color: pct >= 100 ? '#00C875' : pct >= 70 ? '#3B82F6' : pct >= 40 ? '#FDAB3D' : '#E2445C',
          }}>
            {pct}%
          </span>
        )}
      </div>

      {/* Barra de progresso */}
      {pct !== null && (
        <div style={{ height: 5, borderRadius: 100, background: '#F1F5F9', overflow: 'hidden' }}>
          <div style={{
            height: '100%', borderRadius: 100,
            width: `${pct}%`,
            background: pct >= 100 ? '#00C875' : pct >= 70 ? '#3B82F6' : pct >= 40 ? '#FDAB3D' : '#E2445C',
            transition: 'width 0.5s ease',
          }} />
        </div>
      )}

      {/* Mini gráfico */}
      <MiniLineChart historico={historico} />
    </div>
  )
}
