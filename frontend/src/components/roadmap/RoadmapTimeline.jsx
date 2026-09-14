/**
 * RoadmapTimeline.jsx — Timeline visual de roadmap por projeto
 *
 * Layout estilo Gantt profissional:
 * - Eixo X = tempo (meses/dias)
 * - Eixo Y = fases (swimlanes) com altura dinâmica
 * - Barras horizontais = marcos com duração (stacking automático)
 * - Linha "Hoje" vermelha
 * - Exportar PDF via window.print()
 * - CRUD completo de fases e marcos
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { toast } from '../../lib/toast'
import RoadmapMarcoModal from './RoadmapMarcoModal.jsx'
import RoadmapFaseModal from './RoadmapFaseModal.jsx'

// ── Constantes ──────────────────────────────────────────────────────────────

const STATUS_CONFIG = {
  planejado:     { label: 'Planejado',     dot: '#94A3B8' },
  em_andamento:  { label: 'Em andamento',  dot: '#2222FF' },
  concluido:     { label: 'Concluido',     dot: '#19C37D' },
  atrasado:      { label: 'Atrasado',      dot: '#FF4D6D' },
  bloqueado:     { label: 'Bloqueado',     dot: '#FFD000' },
}

const HEADER_H = 48
const LABEL_W = 220
const DAY_PX_DEFAULT = 38
const BAR_H = 32
const BAR_GAP = 4
const SWIMLANE_PAD_Y = 10
const MIN_BAR_W = 28

// ── Helpers de data ─────────────────────────────────────────────────────────

function parseDate(d) { return new Date(`${d}T00:00:00`) }

function addDays(d, n) {
  const r = new Date(d)
  r.setDate(r.getDate() + n)
  return r
}

function diffDays(a, b) {
  return Math.round((b - a) / (1000 * 60 * 60 * 24))
}

function formatMonth(d) {
  return d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' })
}

function formatDay(d) {
  return d.getDate().toString()
}

function isWeekend(d) {
  const day = d.getDay()
  return day === 0 || day === 6
}

function toISO(d) { return d.toISOString().slice(0, 10) }

// ── Row stacking — aloca marcos em linhas sem sobreposição ──────────────────

function allocateRows(items, timeStart, dayPx) {
  const sorted = [...items].sort((a, b) => {
    const da = parseDate(a.data_inicio).getTime()
    const db = parseDate(b.data_inicio).getTime()
    if (da !== db) return da - db
    const ea = parseDate(a.data_fim).getTime()
    const eb = parseDate(b.data_fim).getTime()
    return (eb - db) - (ea - da) // longer first
  })

  const rows = [] // array of "end pixel" per row
  const result = []

  for (const marco of sorted) {
    const start = parseDate(marco.data_inicio)
    const end = parseDate(marco.data_fim)
    const offsetDays = diffDays(timeStart, start)
    const duration = diffDays(start, end) + 1
    const leftPx = offsetDays * dayPx
    const widthPx = Math.max(MIN_BAR_W, duration * dayPx - 2)
    const rightPx = leftPx + widthPx

    // Find first row where this bar fits (no overlap)
    let row = -1
    for (let r = 0; r < rows.length; r++) {
      if (leftPx >= rows[r] + 4) { // 4px gap between bars
        row = r
        break
      }
    }
    if (row === -1) {
      row = rows.length
      rows.push(0)
    }
    rows[row] = rightPx

    result.push({ marco, row, leftPx, widthPx })
  }

  return { items: result, rowCount: rows.length || 1 }
}

// ── Componente principal ────────────────────────────────────────────────────

export default function RoadmapTimeline({ projetoId, projetoNome, projetoCliente }) {
  const scrollRef = useRef(null)
  const printRef = useRef(null)

  const [fases, setFases] = useState([])
  const [marcos, setMarcos] = useState([])
  const [loading, setLoading] = useState(true)

  const [marcoModal, setMarcoModal] = useState({ open: false, marco: null, faseId: null })
  const [faseModal, setFaseModal] = useState({ open: false, fase: null })

  const [dayPx, setDayPx] = useState(DAY_PX_DEFAULT)
  const [tooltip, setTooltip] = useState(null)

  // ── Load ────────────────────────────────────────────────────────────────
  const load = useCallback(async () => {
    setLoading(true)
    const [fQ, mQ] = await Promise.all([
      supabase.from('roadmap_fases').select('*').eq('projeto_id', projetoId).order('ordem'),
      supabase.from('roadmap_marcos').select('*').eq('projeto_id', projetoId).order('ordem'),
    ])
    setFases(fQ.data ?? [])
    setMarcos(mQ.data ?? [])
    setLoading(false)
  }, [projetoId])

  useEffect(() => { load() }, [load])

  // ── Time range ─────────────────────────────────────────────────────────
  const { timeStart, timeEnd, totalDays, months, today, todayOffset } = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    if (!marcos.length) {
      const ts = new Date(today.getFullYear(), today.getMonth(), 1)
      const te = new Date(today.getFullYear(), today.getMonth() + 3, 0)
      const td = diffDays(ts, te)
      const months = []
      let cursor = new Date(ts)
      while (cursor <= te) {
        const mEnd = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0)
        months.push({ date: new Date(cursor), days: diffDays(cursor, mEnd > te ? te : mEnd) + 1 })
        cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)
      }
      return { timeStart: ts, timeEnd: te, totalDays: td, months, today, todayOffset: diffDays(ts, today) }
    }

    let minD = Infinity, maxD = -Infinity
    for (const m of marcos) {
      const s = parseDate(m.data_inicio).getTime()
      const e = parseDate(m.data_fim).getTime()
      if (s < minD) minD = s
      if (e > maxD) maxD = e
    }
    const ts = new Date(minD)
    ts.setDate(ts.getDate() - 7)
    ts.setDate(1)
    const te = new Date(maxD)
    te.setDate(te.getDate() + 14)
    te.setDate(new Date(te.getFullYear(), te.getMonth() + 1, 0).getDate())

    const td = diffDays(ts, te)
    const months = []
    let cursor = new Date(ts)
    while (cursor <= te) {
      const mEnd = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0)
      const actualEnd = mEnd > te ? te : mEnd
      months.push({ date: new Date(cursor), days: diffDays(cursor, actualEnd) + 1 })
      cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)
    }

    return { timeStart: ts, timeEnd: te, totalDays: td, months, today, todayOffset: diffDays(ts, today) }
  }, [marcos])

  // ── Computed layout per fase ───────────────────────────────────────────
  const faseLayouts = useMemo(() => {
    return fases.map((fase) => {
      const faseMarcos = marcos.filter(m => m.fase_id === fase.id)
      const { items, rowCount } = allocateRows(faseMarcos, timeStart, dayPx)
      const height = SWIMLANE_PAD_Y * 2 + rowCount * (BAR_H + BAR_GAP) - BAR_GAP
      return { fase, items, rowCount, height: Math.max(height, 52) }
    })
  }, [fases, marcos, timeStart, dayPx])

  // ── Scroll to today ────────────────────────────────────────────────────
  useEffect(() => {
    if (scrollRef.current && todayOffset > 0) {
      const scrollTo = todayOffset * dayPx - scrollRef.current.clientWidth / 3
      scrollRef.current.scrollLeft = Math.max(0, scrollTo)
    }
  }, [loading, todayOffset, dayPx])

  // ── CRUD handlers ───────────────────────────────────────────────────────
  async function handleMarcoSaved() {
    await load()
    setMarcoModal({ open: false, marco: null, faseId: null })
  }

  async function handleMarcoDeleted(id) {
    await supabase.from('roadmap_marcos').delete().eq('id', id)
    await load()
    setMarcoModal({ open: false, marco: null, faseId: null })
  }

  async function handleFaseSaved() {
    await load()
    setFaseModal({ open: false, fase: null })
  }

  async function handleFaseDeleted(id) {
    await supabase.from('roadmap_fases').delete().eq('id', id)
    await load()
    setFaseModal({ open: false, fase: null })
  }

  function exportPDF() { window.print() }

  // ── Render ─────────────────────────────────────────────────────────────

  const totalWidth = totalDays * dayPx
  const totalBodyH = faseLayouts.reduce((sum, fl) => sum + fl.height, 0)

  if (loading) {
    return (
      <div className="card p-10 text-center">
        <div className="animate-pulse space-y-3">
          <div className="h-6 w-48 rounded mx-auto" style={{ background: '#F4F6FA' }} />
          <div className="h-40 rounded" style={{ background: '#F4F6FA' }} />
        </div>
      </div>
    )
  }

  if (!fases.length) {
    return (
      <>
        <div className="card p-10 text-center space-y-4">
          <div className="text-5xl">🗺️</div>
          <h3 className="font-display font-bold text-lg">Nenhum roadmap criado</h3>
          <p className="text-sm text-gray max-w-md mx-auto">
            Crie fases (ex: Discovery, Design, Desenvolvimento) e adicione marcos com datas
            para visualizar a timeline do projeto.
          </p>
          <button
            onClick={() => setFaseModal({ open: true, fase: null })}
            className="btn-primary inline-flex items-center gap-1.5"
          >
            + Criar primeira fase
          </button>
        </div>
        <RoadmapFaseModal
          open={faseModal.open}
          fase={faseModal.fase}
          projetoId={projetoId}
          onClose={() => setFaseModal({ open: false, fase: null })}
          onSaved={handleFaseSaved}
          onDeleted={handleFaseDeleted}
        />
      </>
    )
  }

  return (
    <div ref={printRef} className="roadmap-print-container">
      {/* ── Toolbar ──────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-3 mb-4 print:hidden">
        <div className="flex items-center gap-3">
          <h3 className="font-display font-bold text-lg">Roadmap</h3>
          <div className="glass-chip flex items-center gap-0.5 px-1 h-8">
            <button
              onClick={() => setDayPx(p => Math.max(12, p - 6))}
              className="w-6 h-6 rounded-full flex items-center justify-center text-gray hover:bg-surface hover:shadow-sm text-[11px] transition-all"
            >−</button>
            <span className="text-[10px] text-gray min-w-[36px] text-center font-mono select-none">
              {Math.round(dayPx / DAY_PX_DEFAULT * 100)}%
            </span>
            <button
              onClick={() => setDayPx(p => Math.min(80, p + 6))}
              className="w-6 h-6 rounded-full flex items-center justify-center text-gray hover:bg-surface hover:shadow-sm text-[11px] transition-all"
            >+</button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden lg:flex items-center gap-3 mr-2">
            {Object.entries(STATUS_CONFIG).map(([k, v]) => (
              <span key={k} className="flex items-center gap-1.5 text-[10px] text-gray">
                <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: v.dot }} />
                {v.label}
              </span>
            ))}
          </div>
          <button
            onClick={() => setFaseModal({ open: true, fase: null })}
            className="btn-secondary text-[12px] py-1.5"
          >+ Fase</button>
          <button
            onClick={exportPDF}
            className="btn-primary text-[12px] py-1.5"
          >📄 Exportar PDF</button>
        </div>
      </div>

      {/* ── Print header ─────────────────────────────────────── */}
      <div className="hidden print:block mb-6">
        <div className="flex items-center justify-between border-b-2 border-blue pb-3">
          <div>
            <h1 className="text-2xl font-bold" style={{ color: '#11121A' }}>
              {projetoNome || 'Roadmap do Projeto'}
            </h1>
            {projetoCliente && (
              <p className="text-sm mt-1" style={{ color: '#72758A' }}>Cliente: {projetoCliente}</p>
            )}
          </div>
          <div className="text-right text-sm" style={{ color: '#72758A' }}>
            <div className="font-semibold" style={{ color: '#2222FF' }}>Celeridade OS</div>
            <div>by AI Start</div>
            <div className="text-xs mt-1">Gerado em {new Date().toLocaleDateString('pt-BR')}</div>
          </div>
        </div>
      </div>

      {/* ── Timeline ──────────────────────────────────────────── */}
      <div className="card overflow-hidden">
        <div className="flex">
          {/* ── Labels column ───────────────────────────────────── */}
          <div className="flex-shrink-0 border-r z-10" style={{ width: LABEL_W, borderColor: '#E3E9F3', background: '#F4F6FA' }}>
            <div
              className="border-b px-4 flex items-center"
              style={{ height: HEADER_H, borderColor: '#E3E9F3', background: '#F4F6FA' }}
            >
              <span className="label-uppercase text-[10px] text-gray">Fases</span>
            </div>

            {faseLayouts.map(({ fase, items, height }) => (
              <div
                key={fase.id}
                className="border-b px-3 flex items-start gap-2.5 group cursor-pointer hover:bg-blue/[0.06] transition-colors pt-3"
                style={{ height, borderColor: '#E3E9F3' }}
                onClick={() => setFaseModal({ open: true, fase })}
              >
                <div
                  className="w-1 rounded-pill flex-shrink-0"
                  style={{ background: fase.cor, height: height - 24 }}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-semibold truncate" style={{ color: '#11121A' }}>
                    {fase.nome}
                  </div>
                  <div className="text-[10px] text-gray mt-0.5">
                    {items.length} {items.length === 1 ? 'item' : 'itens'}
                  </div>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    setMarcoModal({ open: true, marco: null, faseId: fase.id })
                  }}
                  className="opacity-0 group-hover:opacity-100 transition-opacity w-6 h-6 rounded-md flex items-center justify-center bg-blue/10 text-blue text-[11px] hover:bg-blue/20 flex-shrink-0 mt-0.5"
                  title="Adicionar marco"
                >+</button>
              </div>
            ))}
          </div>

          {/* ── Scrollable timeline area ────────────────────────── */}
          <div ref={scrollRef} className="flex-1 overflow-x-auto overflow-y-hidden">
            <div style={{ width: totalWidth, minHeight: HEADER_H + totalBodyH }}>

              {/* ── Month/day header ─────────────────────────────── */}
              <div className="flex border-b sticky top-0 z-10" style={{ height: HEADER_H, borderColor: '#E3E9F3', background: '#F4F6FA', backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)' }}>
                {months.map((m, i) => (
                  <div
                    key={i}
                    className="border-r flex flex-col"
                    style={{ width: m.days * dayPx, borderColor: '#E3E9F3' }}
                  >
                    <div className="px-2 py-1.5 text-[10px] font-bold uppercase tracking-widest text-gray border-b flex-shrink-0" style={{ borderColor: '#E3E9F3', background: '#F4F6FA' }}>
                      {formatMonth(m.date)}
                    </div>
                    <div className="flex flex-1">
                      {Array.from({ length: m.days }, (_, d) => {
                        const date = addDays(m.date, d)
                        const isWe = isWeekend(date)
                        const isToday = toISO(date) === toISO(today)
                        return (
                          <div
                            key={d}
                            className="flex-shrink-0 text-center text-[9px] flex items-center justify-center"
                            style={{
                              width: dayPx,
                              borderRight: '1px solid #E3E9F3',
                              background: isToday ? 'rgba(226,68,92,0.08)' : isWe ? 'rgba(100,116,139,0.04)' : 'transparent',
                              color: isToday ? '#FF4D6D' : isWe ? '#CBD5E1' : '#94A3B8',
                              fontWeight: isToday ? 700 : 400,
                            }}
                          >
                            {dayPx >= 20 ? formatDay(date) : (date.getDate() % 5 === 1 ? formatDay(date) : '')}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* ── Swimlanes ────────────────────────────────────── */}
              <div className="relative">
                {faseLayouts.map(({ fase, items, height }, faseIdx) => {
                  const yOffset = faseLayouts.slice(0, faseIdx).reduce((s, fl) => s + fl.height, 0)

                  return (
                    <div
                      key={fase.id}
                      className="border-b relative"
                      style={{
                        height,
                        borderColor: '#E3E9F3',
                        background: faseIdx % 2 === 0 ? '#F4F6FA' : '#FFFFFF',
                      }}
                    >
                      {/* Day grid lines */}
                      <div className="absolute inset-0 flex pointer-events-none">
                        {Array.from({ length: totalDays }, (_, d) => {
                          const date = addDays(timeStart, d)
                          const isWe = isWeekend(date)
                          return (
                            <div
                              key={d}
                              className="flex-shrink-0"
                              style={{
                                width: dayPx,
                                borderRight: '1px solid #E3E9F3',
                                background: isWe ? 'rgba(100,116,139,0.025)' : 'transparent',
                              }}
                            />
                          )
                        })}
                      </div>

                      {/* Marco bars — stacked by row */}
                      {items.map(({ marco, row, leftPx, widthPx }) => {
                        const st = STATUS_CONFIG[marco.status] ?? STATUS_CONFIG.planejado
                        const barColor = marco.cor || fase.cor || '#2222FF'
                        const topPx = SWIMLANE_PAD_Y + row * (BAR_H + BAR_GAP)

                        return (
                          <div
                            key={marco.id}
                            className="absolute cursor-pointer group/bar"
                            style={{ left: leftPx, top: topPx, width: widthPx, height: BAR_H }}
                            onClick={() => setMarcoModal({ open: true, marco, faseId: fase.id })}
                            onMouseEnter={(e) => {
                              const rect = e.currentTarget.getBoundingClientRect()
                              setTooltip({
                                marco, fase,
                                x: rect.left + rect.width / 2,
                                y: rect.top - 4,
                              })
                            }}
                            onMouseLeave={() => setTooltip(null)}
                          >
                            <div
                              className="h-full w-full rounded-md flex items-center gap-1.5 overflow-hidden transition-all group-hover/bar:shadow-md group-hover/bar:brightness-95"
                              style={{
                                background: `linear-gradient(140deg, ${barColor}33, rgba(255,255,255,0.22) 62%)`,
                                border: '1px solid #E3E9F3',
                                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.85)',
                                paddingLeft: 8,
                                paddingRight: 8,
                              }}
                            >
                              {/* Status dot */}
                              <span
                                className="w-2 h-2 rounded-full flex-shrink-0"
                                style={{ background: st.dot }}
                              />
                              {/* Title */}
                              <span
                                className="text-[11px] font-semibold truncate leading-tight"
                                style={{ color: '#1E293B' }}
                              >
                                {marco.titulo}
                              </span>
                              {/* Responsavel — only if bar is wide enough */}
                              {marco.responsavel && widthPx > 220 && (
                                <span className="text-[9px] text-gray/70 truncate ml-auto flex-shrink-0 italic">
                                  {marco.responsavel}
                                </span>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )
                })}

                {/* ── Today line ──────────────────────────────────── */}
                {todayOffset >= 0 && todayOffset <= totalDays && (
                  <div
                    className="absolute top-0 z-20 pointer-events-none"
                    style={{
                      left: todayOffset * dayPx + dayPx / 2,
                      height: totalBodyH,
                    }}
                  >
                    <div className="w-0.5 h-full" style={{ background: '#FF4D6D' }} />
                    <div
                      className="absolute -translate-x-1/2 text-white text-[8px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap"
                      style={{ background: '#FF4D6D', top: -4 }}
                    >
                      HOJE
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Tooltip ──────────────────────────────────────────── */}
      {tooltip && (
        <div
          className="fixed z-50 pointer-events-none print:hidden"
          style={{
            left: tooltip.x,
            top: tooltip.y,
            transform: 'translate(-50%, -100%)',
          }}
        >
          <div
            className="glass-strong rounded-lg shadow-lg p-3"
            style={{ maxWidth: 300, minWidth: 200 }}
          >
            <div className="text-[12px] font-bold mb-1" style={{ color: '#11121A' }}>
              {tooltip.marco.titulo}
            </div>
            {tooltip.marco.descricao && (
              <div className="text-[10px] mb-2 line-clamp-2" style={{ color: '#72758A' }}>
                {tooltip.marco.descricao}
              </div>
            )}
            <div className="flex items-center gap-2 text-[10px]" style={{ color: '#72758A' }}>
              <span>
                {parseDate(tooltip.marco.data_inicio).toLocaleDateString('pt-BR')}
                {' → '}
                {parseDate(tooltip.marco.data_fim).toLocaleDateString('pt-BR')}
              </span>
              <span
                className="px-1.5 py-0.5 rounded-full text-[9px] font-medium"
                style={{
                  background: `${(STATUS_CONFIG[tooltip.marco.status] ?? STATUS_CONFIG.planejado).dot}18`,
                  color: (STATUS_CONFIG[tooltip.marco.status] ?? STATUS_CONFIG.planejado).dot,
                }}
              >
                {(STATUS_CONFIG[tooltip.marco.status] ?? STATUS_CONFIG.planejado).label}
              </span>
            </div>
            {tooltip.marco.responsavel && (
              <div className="text-[10px] mt-1.5" style={{ color: '#72758A' }}>
                👤 {tooltip.marco.responsavel}
              </div>
            )}
            {tooltip.marco.tags?.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1.5">
                {tooltip.marco.tags.map((t, i) => (
                  <span
                    key={i}
                    className="text-[9px] px-1.5 py-0.5 rounded-full font-medium"
                    style={{ background: '#F4F6FA', color: '#72758A' }}
                  >
                    {t}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Modais ────────────────────────────────────────────── */}
      <RoadmapMarcoModal
        open={marcoModal.open}
        marco={marcoModal.marco}
        faseId={marcoModal.faseId}
        fases={fases}
        projetoId={projetoId}
        onClose={() => setMarcoModal({ open: false, marco: null, faseId: null })}
        onSaved={handleMarcoSaved}
        onDeleted={handleMarcoDeleted}
      />
      <RoadmapFaseModal
        open={faseModal.open}
        fase={faseModal.fase}
        projetoId={projetoId}
        onClose={() => setFaseModal({ open: false, fase: null })}
        onSaved={handleFaseSaved}
        onDeleted={handleFaseDeleted}
      />
    </div>
  )
}
