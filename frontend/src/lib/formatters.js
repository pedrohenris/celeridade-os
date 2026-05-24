// ─── Formatadores centralizados ──────────────────────────
// Substituem as 20+ definições duplicadas de fmtBRL/fmtData pelo codebase.

/** Formata valor numérico como moeda BRL: R$ 1.234,56 */
export const fmtBRL = (v) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v || 0))

/** Formata ISO date → "20 mai. 26" */
export const fmtData = (iso) =>
  iso
    ? new Date(`${iso}`.includes('T') ? iso : `${iso}T00:00:00`).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'short',
        year: '2-digit',
      })
    : '—'

/** Formata ISO date → "20/05/2026" */
export const fmtDataCurta = (iso) =>
  iso
    ? new Date(`${iso}`.includes('T') ? iso : `${iso}T00:00:00`).toLocaleDateString('pt-BR')
    : '—'

/** Formata ISO datetime → "20/05/2026 14:30" */
export const fmtDataHora = (iso) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return `${d.toLocaleDateString('pt-BR')} ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
}

/** Formata número com separador de milhar: 1.234 */
export const fmtNum = (v) =>
  Number(v || 0).toLocaleString('pt-BR')

/** Data ISO do início/fim do mês atual (yyyy-mm-dd) */
export function monthRange() {
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10)
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString().slice(0, 10)
  return { start, end }
}
