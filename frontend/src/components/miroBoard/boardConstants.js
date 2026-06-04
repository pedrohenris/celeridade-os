/**
 * boardConstants.js — Constantes e utilidades do Celeridade Board
 */

// ── Tools ────────────────────────────────────────────────────────────────────
export const TOOLS = [
  { key: 'select',    icon: '↖',  label: 'Selecionar (V)'       },
  { key: 'arrow',     icon: '↗',  label: 'Conector / Seta (A)'  },
  { key: 'pencil',    icon: '✏️', label: 'Desenhar (P)'         },
  { key: 'rectangle', icon: '▭',  label: 'Retângulo (R)'        },
  { key: 'circle',    icon: '○',  label: 'Círculo (C)'          },
  { key: 'text',      icon: 'T',  label: 'Texto (T)'            },
  { key: 'sticky',    icon: '🟨', label: 'Sticky (S)'           },
  { key: 'image',     icon: '🖼️', label: 'Imagem (I)'           },
]

export const CORES = ['#11121A', '#2222FF', '#7C3CFF', '#19C37D', '#FFD000', '#FF4D6D', '#14B8A6', '#FFFFFF']
export const CORES_STICKY = ['#FEF08A', '#BAE6FD', '#BBF7D0', '#FBCFE8', '#DDD6FE', '#FED7AA']

export const FONT_OPTIONS = [
  { key: 'normal', fontFamily: 'Inter, sans-serif', fontStyle: 'normal', fontWeight: 400, label: 'Aa', title: 'Normal'       },
  { key: 'bold',   fontFamily: 'Inter, sans-serif', fontStyle: 'bold',   fontWeight: 700, label: 'Aa', title: 'Negrito'      },
  { key: 'chalk',  fontFamily: 'Caveat, cursive',   fontStyle: 'normal', fontWeight: 400, label: 'Aa', title: 'Chalk / Lápis'},
]

export const FONT_SIZES = [8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 42, 48, 56, 64, 72, 96]
export const TEXT_ALIGNS = ['left', 'center', 'right']

export const MIN_SCALE    = 0.08
export const MAX_SCALE    = 6
export const SCALE_FACTOR = 1.09
export const ANCHOR_HIT_PX = 22

// ── ID generator ─────────────────────────────────────────────────────────────
let elementCounter = 0
export const genId = () => `el-${Date.now()}-${++elementCounter}`

// ── Geometry ─────────────────────────────────────────────────────────────────

export function getAnchors(el) {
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

export function getAnchorPt(el, a) {
  const all = getAnchors(el)
  return all.find(p => p.a === a) ?? all[0] ?? { x: el.x ?? 0, y: el.y ?? 0 }
}

export function nearestAnchor(el, wx, wy, scale) {
  const list = getAnchors(el)
  let best = null, bestD = Infinity
  for (const p of list) {
    const dx = (p.x - wx) * scale, dy = (p.y - wy) * scale
    const d = Math.sqrt(dx * dx + dy * dy)
    if (d < bestD) { bestD = d; best = p }
  }
  return bestD <= ANCHOR_HIT_PX ? best : null
}

// ── Bounding box ─────────────────────────────────────────────────────────────

export function getBBox(el) {
  if (!el) return { x: 0, y: 0, w: 0, h: 0 }
  if (el.type === 'circle') {
    return { x: el.x - el.r, y: el.y - el.r, w: el.r * 2, h: el.r * 2 }
  }
  if (el.type === 'text') {
    const fs = el.fontSize ?? 18
    const lines = (el.text ?? '').split('\n').length
    return { x: el.x ?? 0, y: el.y ?? 0, w: (el.text?.length ?? 5) * fs * 0.55, h: fs * lines * 1.3 }
  }
  if (el.type === 'line') {
    const pts = el.points ?? []
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    for (let i = 0; i < pts.length; i += 2) {
      if (pts[i]   < minX) minX = pts[i]
      if (pts[i]   > maxX) maxX = pts[i]
      if (pts[i+1] < minY) minY = pts[i+1]
      if (pts[i+1] > maxY) maxY = pts[i+1]
    }
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
  }
  return { x: el.x ?? 0, y: el.y ?? 0, w: el.w ?? 120, h: el.h ?? 80 }
}

export function bboxIntersects(a, b) {
  return !(a.x + a.w < b.x || b.x + b.w < a.x || a.y + a.h < b.y || b.y + b.h < a.y)
}

// ── Selection bounding box ───────────────────────────────────────────────────

export function getSelectionBounds(elements, ids) {
  const selected = elements.filter(e => ids.includes(e.id))
  if (!selected.length) return null
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const el of selected) {
    const bb = getBBox(el)
    if (bb.x < minX) minX = bb.x
    if (bb.y < minY) minY = bb.y
    if (bb.x + bb.w > maxX) maxX = bb.x + bb.w
    if (bb.y + bb.h > maxY) maxY = bb.y + bb.h
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
}
