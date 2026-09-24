// blog-cover — gera a capa de marca de um post do blog (AI Start) a partir do slug.
// Devolve PNG (funciona no site e em previews de WhatsApp/LinkedIn). Se a rasterização
// falhar por qualquer motivo, cai para SVG (o site ainda mostra a capa).
// Público (verify_jwt=false): é uma imagem carregada por <img> e por scrapers sociais.

import { Resvg, initWasm } from 'https://esm.sh/@resvg/resvg-wasm@2.6.2'

const WASM_URL = 'https://unpkg.com/@resvg/resvg-wasm@2.6.2/index_bg.wasm'
const FONT_BOLD = 'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/poppins/Poppins-Bold.ttf'
const FONT_MED  = 'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/poppins/Poppins-Medium.ttf'

let wasmReady: Promise<unknown> | null = null
let fontBold: Uint8Array | null = null
let fontMed: Uint8Array | null = null

async function ensureReady() {
  if (!wasmReady) wasmReady = initWasm(fetch(WASM_URL))
  await wasmReady
  if (!fontBold) fontBold = new Uint8Array(await (await fetch(FONT_BOLD)).arrayBuffer())
  if (!fontMed)  fontMed  = new Uint8Array(await (await fetch(FONT_MED)).arrayBuffer())
}

const CATS: Record<string, { label: string; accent: string }> = {
  'e46e47a7-d3d1-4cf0-a7f1-4a75e6aadd18': { label: 'Inteligência Artificial', accent: '#8B93FF' },
  'dfd41e0c-9e5c-4596-9261-8a037739a215': { label: 'Automação & Processos',   accent: '#5B8CFF' },
  '24a669d2-efd9-4bfd-a8ed-dfa3d55d48c8': { label: 'Negócios',                accent: '#34D399' },
  '3368808e-c951-44c0-8409-41887675fa2c': { label: 'Produtividade',           accent: '#2DD4BF' },
  'fdde7532-f1b7-4083-944c-412740865e9d': { label: 'Metodologia AI Start',    accent: '#A78BFA' },
  '4d4e853d-284f-4c17-976d-4c94c64fa65e': { label: 'Notícias & Lançamentos',  accent: '#FB923C' },
}
const DEFAULT_CAT = { label: 'AI Start', accent: '#6B78FF' }

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

// Quebra o título em até maxLines linhas de ~maxChars, com reticências se sobrar.
function wrapTitle(title: string, maxChars: number, maxLines: number): string[] {
  const words = title.trim().split(/\s+/)
  const lines: string[] = []
  let cur = ''
  let i = 0
  for (; i < words.length; i++) {
    const cand = cur ? cur + ' ' + words[i] : words[i]
    if (cand.length <= maxChars) { cur = cand }
    else {
      if (cur) lines.push(cur)
      cur = words[i]
      if (lines.length === maxLines) break
    }
  }
  if (cur && lines.length < maxLines) { lines.push(cur); i = words.length }
  if (i < words.length && lines.length) {
    let last = lines[lines.length - 1].replace(/[.,;:—-]$/, '')
    if (last.length > maxChars - 1) last = last.slice(0, maxChars - 1)
    lines[lines.length - 1] = last + '…'
  }
  return lines
}

function buildSvg(title: string, catLabel: string, accent: string): string {
  const W = 1200, H = 630
  const PAD = 150 // zona segura: os cards do blog cortam as laterais (object-cover), então mantemos tudo bem para dentro
  const len = title.length
  const fs = len <= 42 ? 62 : len <= 74 ? 54 : len <= 116 ? 46 : 40
  const maxChars = Math.max(14, Math.floor((W - PAD * 2) / (fs * 0.52)))
  const lines = wrapTitle(title, maxChars, 4)
  const lh = Math.round(fs * 1.16)
  const blockH = lines.length * lh
  const firstBaseline = Math.round(H / 2 - blockH / 2 + fs * 0.78) + 12
  const tspans = lines
    .map((ln, idx) => `<tspan x="${PAD}" y="${firstBaseline + idx * lh}">${esc(ln)}</tspan>`)
    .join('')

  const pillW = Math.round(catLabel.length * 13.2 + 52)

  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#14162E"/>
      <stop offset="1" stop-color="#090A14"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.82" cy="0.12" r="0.7">
      <stop offset="0" stop-color="${accent}" stop-opacity="0.34"/>
      <stop offset="1" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
    <pattern id="dots" width="34" height="34" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1.5" fill="#ffffff" fill-opacity="0.045"/>
    </pattern>
  </defs>

  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <rect width="${W}" height="${H}" fill="url(#dots)"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  <rect x="0" y="0" width="12" height="${H}" fill="${accent}"/>

  <rect x="${PAD}" y="98" width="${pillW}" height="46" rx="23" fill="${accent}" fill-opacity="0.16" stroke="${accent}" stroke-opacity="0.5" stroke-width="1.5"/>
  <circle cx="${PAD + 26}" cy="121" r="5" fill="${accent}"/>
  <text x="${PAD + 42}" y="128" font-family="Poppins" font-weight="500" font-size="20" fill="${accent}" letter-spacing="0.5">${esc(catLabel)}</text>

  <text x="${W - PAD}" y="128" text-anchor="end" font-family="Poppins" font-weight="700" font-size="22" fill="#EEF0FA" letter-spacing="2">AI START<tspan fill="${accent}">.</tspan></text>

  <text font-family="Poppins" font-weight="700" font-size="${fs}" fill="#FFFFFF" letter-spacing="-0.5">${tspans}</text>

  <text x="${PAD}" y="${H - 58}" font-family="Poppins" font-weight="500" font-size="21" fill="#9AA0C0">aistart.com.br<tspan fill="#565B84" dx="14">•</tspan><tspan fill="#9AA0C0" dx="14">Método Growth Tech</tspan></text>
</svg>`
}

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type' }
const CACHE = { 'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800' }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })

  const url = new URL(req.url)
  const slug = url.searchParams.get('slug') ?? ''
  let title = url.searchParams.get('title') ?? ''
  let cat = CATS[url.searchParams.get('cat') ?? ''] ?? null

  if (!title && slug) {
    try {
      const base = Deno.env.get('SUPABASE_URL')!
      const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
      const r = await fetch(`${base}/rest/v1/blog_posts?slug=eq.${encodeURIComponent(slug)}&select=title,category_id&limit=1`, {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
      })
      const rows = await r.json()
      if (Array.isArray(rows) && rows[0]) {
        title = rows[0].title ?? ''
        cat = CATS[rows[0].category_id] ?? cat
      }
    } catch { /* usa fallback abaixo */ }
  }

  if (!title) title = slug ? slug.replace(/-/g, ' ') : 'AI Start'
  const c = cat ?? DEFAULT_CAT
  const svg = buildSvg(title, c.label, c.accent)

  try {
    await ensureReady()
    const resvg = new Resvg(svg, {
      fitTo: { mode: 'original' },
      font: { fontBuffers: [fontBold!, fontMed!], defaultFontFamily: 'Poppins', loadSystemFonts: false },
    })
    const png = resvg.render().asPng()
    return new Response(png, { headers: { 'Content-Type': 'image/png', ...CACHE, ...CORS } })
  } catch (e) {
    return new Response(svg, { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', ...CACHE, ...CORS, 'X-Fallback': 'svg' } })
  }
})
