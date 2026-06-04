/**
 * OKRCard.jsx — Card de um OKR com seus Key Results
 * Props: okr, keyResults[], onUpdateOKR(okr), onAddKR(okr_id, dados), onUpdateKR(kr), onDeleteKR(id)
 */
import { useState } from 'react'

function ProgressBar({ valor, meta, cor = '#2222FF' }) {
  const pct = meta > 0 ? Math.min(Math.round((valor / meta) * 100), 100) : 0
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ flex: 1, height: 6, borderRadius: 100, background: '#F1F5F9', overflow: 'hidden' }}>
        <div
          style={{
            height: '100%', borderRadius: 100,
            width: `${pct}%`,
            background: pct >= 100 ? '#19C37D' : pct >= 60 ? '#2222FF' : pct >= 30 ? '#FFD000' : '#FF4D6D',
            transition: 'width 0.4s ease',
          }}
        />
      </div>
      <span style={{ fontSize: 11, fontWeight: 700, color: '#72758A', minWidth: 30, textAlign: 'right' }}>
        {pct}%
      </span>
    </div>
  )
}

export default function OKRCard({ okr, keyResults = [], onUpdateOKR, onAddKR, onUpdateKR, onDeleteKR }) {
  const [editandoObj, setEditandoObj]   = useState(false)
  const [objetivo, setObjetivo]         = useState(okr.objetivo)
  const [novoKR, setNovoKR]             = useState({ descricao: '', meta: '', unidade: '' })
  const [addingKR, setAddingKR]         = useState(false)
  const [editandoKR, setEditandoKR]     = useState(null)

  const totalPct = keyResults.length === 0 ? 0 :
    Math.round(keyResults.reduce((sum, kr) => {
      if (!kr.meta) return sum
      return sum + Math.min((kr.valor_atual / kr.meta) * 100, 100)
    }, 0) / keyResults.filter((kr) => kr.meta > 0).length || 0)

  function saveObjetivo() {
    const t = objetivo.trim()
    if (t && t !== okr.objetivo) onUpdateOKR?.({ ...okr, objetivo: t })
    setEditandoObj(false)
  }

  function saveKR(kr) {
    onUpdateKR?.({ ...kr, ...editandoKR })
    setEditandoKR(null)
  }

  async function handleAddKR() {
    if (!novoKR.descricao.trim()) return
    await onAddKR?.(okr.id, {
      descricao: novoKR.descricao.trim(),
      meta: novoKR.meta !== '' ? Number(novoKR.meta) : null,
      unidade: novoKR.unidade.trim() || null,
      valor_atual: 0,
      ordem: keyResults.length + 1,
    })
    setNovoKR({ descricao: '', meta: '', unidade: '' })
    setAddingKR(false)
  }

  return (
    <div className="card" style={{ padding: '16px 20px' }}>
      {/* Cabeçalho OKR */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 12 }}>
        <div style={{
          width: 40, height: 40, borderRadius: 10, flexShrink: 0,
          background: 'linear-gradient(135deg,#EFF6FF,#F5F3FF)',
          border: '2px solid #E8E9F2',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 18,
        }}>🎯</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 10, fontWeight: 600, color: '#2222FF', letterSpacing: '0.07em', textTransform: 'uppercase', marginBottom: 3 }}>
            {okr.periodo} · v{okr.versao}
          </div>
          {editandoObj ? (
            <textarea
              autoFocus
              value={objetivo}
              onChange={(e) => setObjetivo(e.target.value)}
              onBlur={saveObjetivo}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); saveObjetivo() } }}
              rows={2}
              style={{
                width: '100%', fontSize: 14, fontWeight: 600, color: '#11121A',
                border: '2px solid #2222FF', borderRadius: 8, padding: '6px 10px',
                resize: 'none', outline: 'none', fontFamily: 'Inter, sans-serif',
              }}
            />
          ) : (
            <div
              onClick={() => setEditandoObj(true)}
              style={{ fontSize: 14, fontWeight: 600, color: '#11121A', cursor: 'pointer', lineHeight: 1.4 }}
              title="Clique para editar"
            >
              {okr.objetivo}
            </div>
          )}
        </div>
        <div style={{
          flexShrink: 0, padding: '4px 12px', borderRadius: 100, fontSize: 12, fontWeight: 700,
          background: totalPct >= 100 ? '#DCFCE7' : totalPct >= 60 ? '#EFF6FF' : '#FFFBEB',
          color: totalPct >= 100 ? '#19C37D' : totalPct >= 60 ? '#2222FF' : '#FFD000',
        }}>
          {isNaN(totalPct) ? '—' : `${totalPct}%`}
        </div>
      </div>

      {/* Key Results */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {keyResults.map((kr) => (
          <div key={kr.id} style={{ padding: '10px 12px', borderRadius: 8, background: '#F6F7FB', border: '1px solid #E8E9F2' }}>
            {editandoKR?.id === kr.id ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <input
                  value={editandoKR.descricao}
                  onChange={(e) => setEditandoKR((v) => ({ ...v, descricao: e.target.value }))}
                  style={{ fontSize: 12, padding: '4px 8px', border: '1.5px solid #2222FF', borderRadius: 6, color: '#11121A', outline: 'none' }}
                />
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    type="number"
                    placeholder="Atual"
                    value={editandoKR.valor_atual}
                    onChange={(e) => setEditandoKR((v) => ({ ...v, valor_atual: e.target.value }))}
                    style={{ width: 80, fontSize: 12, padding: '4px 8px', border: '1.5px solid #E8E9F2', borderRadius: 6, color: '#11121A', outline: 'none' }}
                  />
                  <input
                    type="number"
                    placeholder="Meta"
                    value={editandoKR.meta ?? ''}
                    onChange={(e) => setEditandoKR((v) => ({ ...v, meta: e.target.value }))}
                    style={{ width: 80, fontSize: 12, padding: '4px 8px', border: '1.5px solid #E8E9F2', borderRadius: 6, color: '#11121A', outline: 'none' }}
                  />
                  <input
                    placeholder="Unidade"
                    value={editandoKR.unidade ?? ''}
                    onChange={(e) => setEditandoKR((v) => ({ ...v, unidade: e.target.value }))}
                    style={{ flex: 1, fontSize: 12, padding: '4px 8px', border: '1.5px solid #E8E9F2', borderRadius: 6, color: '#11121A', outline: 'none' }}
                  />
                  <button onClick={() => saveKR(kr)} style={{ background: '#2222FF', color: '#fff', border: 'none', borderRadius: 6, padding: '4px 12px', fontSize: 12, cursor: 'pointer', fontWeight: 600 }}>✓</button>
                  <button onClick={() => setEditandoKR(null)} style={{ background: '#F1F5F9', color: '#72758A', border: 'none', borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: 'pointer' }}>✕</button>
                </div>
              </div>
            ) : (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontSize: 12, color: '#334155', fontWeight: 500, flex: 1 }}>{kr.descricao}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {kr.meta ? (
                      <span style={{ fontSize: 11, color: '#72758A', fontWeight: 600 }}>
                        {kr.valor_atual ?? 0}{kr.unidade ? ` ${kr.unidade}` : ''} / {kr.meta}{kr.unidade ? ` ${kr.unidade}` : ''}
                      </span>
                    ) : (
                      <span style={{ fontSize: 11, color: '#94A3B8' }}>sem meta</span>
                    )}
                    <button
                      onClick={() => setEditandoKR({ ...kr })}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8', fontSize: 13, padding: '0 2px' }}
                      title="Editar"
                    >✎</button>
                    <button
                      onClick={() => onDeleteKR?.(kr.id)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8', fontSize: 14, padding: '0 2px' }}
                      title="Remover"
                    >×</button>
                  </div>
                </div>
                {kr.meta > 0 && <ProgressBar valor={kr.valor_atual ?? 0} meta={kr.meta} />}
              </div>
            )}
          </div>
        ))}

        {/* Adicionar KR */}
        {addingKR ? (
          <div style={{ padding: '10px 12px', borderRadius: 8, background: '#EFF6FF', border: '2px dashed #2222FF' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <input
                autoFocus
                placeholder="Descreva o Key Result…"
                value={novoKR.descricao}
                onChange={(e) => setNovoKR((v) => ({ ...v, descricao: e.target.value }))}
                style={{ fontSize: 12, padding: '6px 10px', border: '1.5px solid #2222FF', borderRadius: 6, color: '#11121A', outline: 'none' }}
              />
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="number"
                  placeholder="Meta numérica"
                  value={novoKR.meta}
                  onChange={(e) => setNovoKR((v) => ({ ...v, meta: e.target.value }))}
                  style={{ width: 120, fontSize: 12, padding: '4px 8px', border: '1.5px solid #E8E9F2', borderRadius: 6, color: '#11121A', outline: 'none' }}
                />
                <input
                  placeholder="Unidade (ex: R$, leads, %)"
                  value={novoKR.unidade}
                  onChange={(e) => setNovoKR((v) => ({ ...v, unidade: e.target.value }))}
                  style={{ flex: 1, fontSize: 12, padding: '4px 8px', border: '1.5px solid #E8E9F2', borderRadius: 6, color: '#11121A', outline: 'none' }}
                />
                <button onClick={handleAddKR} style={{ background: '#2222FF', color: '#fff', border: 'none', borderRadius: 6, padding: '4px 14px', fontSize: 12, cursor: 'pointer', fontWeight: 600 }}>
                  Adicionar
                </button>
                <button onClick={() => setAddingKR(false)} style={{ background: '#F1F5F9', color: '#72758A', border: 'none', borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: 'pointer' }}>
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setAddingKR(true)}
            style={{
              background: 'none', border: '2px dashed #E8E9F2', borderRadius: 8,
              padding: '8px', fontSize: 12, color: '#72758A', cursor: 'pointer',
              textAlign: 'left', transition: 'all 0.15s',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#2222FF'; e.currentTarget.style.color = '#2222FF' }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#E8E9F2'; e.currentTarget.style.color = '#72758A' }}
          >
            + Adicionar Key Result
          </button>
        )}
      </div>
    </div>
  )
}
