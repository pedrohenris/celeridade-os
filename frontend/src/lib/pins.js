/**
 * pins.js — Páginas fixadas e projetos visitados recentemente.
 *
 * Fixadas: preferência do usuário → vive no banco (profiles.paginas_fixadas),
 *          para acompanhar a pessoa em qualquer dispositivo.
 * Recentes: histórico de navegação → localStorage, como no navegador
 *          (é por dispositivo de propósito, e evita escrever no banco a cada clique).
 */
import { supabase } from './supabase'

/* ─── Catálogo de páginas fixáveis ──────────────────────────────────────── */
export const PAGINAS = [
  { path: '/tarefas',      label: 'Tarefas' },
  { path: '/calendario',   label: 'Calendário' },
  { path: '/metas',        label: 'Metas & KPIs' },
  { path: '/crm',          label: 'CRM / Vendas' },
  { path: '/whatsapp',     label: 'WhatsApp' },
  { path: '/prospeccao',   label: 'Prospecção' },
  { path: '/onboarding',   label: 'Onboarding' },
  { path: '/ranking',      label: 'Ranking' },
  { path: '/projetos',     label: 'Projetos' },
  { path: '/servicos',     label: 'Serviços' },
  { path: '/financeiro',   label: 'Financeiro' },
  { path: '/rh',           label: 'RH / Pessoas' },
  { path: '/marketing',    label: 'Marketing' },
  { path: '/memoria',      label: 'Memória' },
  { path: '/celeridade-boards', label: 'Celeridade Boards' },
]

/** Rótulo legível de uma rota (inclui sub-rotas, ex: /projetos/<id>). */
export function rotuloDaRota(pathname) {
  const exata = PAGINAS.find((p) => p.path === pathname)
  if (exata) return exata.label
  const pai = PAGINAS.filter((p) => pathname.startsWith(p.path + '/'))
    .sort((a, b) => b.path.length - a.path.length)[0]
  return pai ? pai.label : null
}

/** Só faz sentido fixar o que está no catálogo (evita fixar /login, /dashboard…). */
export function podeFixar(pathname) {
  return !!rotuloDaRota(pathname)
}

/* ─── Páginas fixadas (banco) ───────────────────────────────────────────── */
export async function lerFixadas(userId) {
  if (!userId) return []
  const { data } = await supabase.from('profiles').select('paginas_fixadas').eq('id', userId).maybeSingle()
  return Array.isArray(data?.paginas_fixadas) ? data.paginas_fixadas : []
}

export async function salvarFixadas(userId, lista) {
  if (!userId) return
  await supabase.from('profiles').update({ paginas_fixadas: lista }).eq('id', userId)
}

/** Alterna o pin da rota e devolve a lista nova (otimista: o chamador já tem o estado). */
export function alternarPin(lista, pathname, label) {
  const jaTem = lista.some((p) => p.path === pathname)
  if (jaTem) return lista.filter((p) => p.path !== pathname)
  return [...lista, { path: pathname, label: label ?? rotuloDaRota(pathname) ?? pathname }]
}

/* ─── Projetos recentes (localStorage) ──────────────────────────────────── */
const CHAVE_RECENTES = 'projetos_recentes'
const MAX_RECENTES = 6

export function registrarProjetoVisitado(projeto) {
  if (!projeto?.id) return
  try {
    const atual = lerProjetosRecentes()
    const novo = [
      { id: projeto.id, nome: projeto.nome, cliente: projeto.cliente ?? null, em: Date.now() },
      ...atual.filter((p) => p.id !== projeto.id),
    ].slice(0, MAX_RECENTES)
    localStorage.setItem(CHAVE_RECENTES, JSON.stringify(novo))
  } catch { /* storage cheio ou bloqueado — recência é acessório */ }
}

export function lerProjetosRecentes() {
  try {
    const cru = JSON.parse(localStorage.getItem(CHAVE_RECENTES) ?? '[]')
    return Array.isArray(cru) ? cru : []
  } catch { return [] }
}
