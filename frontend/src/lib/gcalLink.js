/**
 * gcalLink.js
 * Gera um deep-link "Adicionar ao Google Calendar" (sem API/OAuth).
 * Abre o Google Agenda com o evento pré-preenchido — o usuário só clica em Salvar.
 *
 * Docs do formato: https://calendar.google.com/calendar/render?action=TEMPLATE
 */

const pad = (n) => String(n).padStart(2, '0')

// Formata Date → "YYYYMMDDTHHMMSS" (horário local flutuante; ctz define o fuso)
function fmtLocal(dt) {
  return (
    dt.getFullYear() +
    pad(dt.getMonth() + 1) +
    pad(dt.getDate()) +
    'T' +
    pad(dt.getHours()) +
    pad(dt.getMinutes()) +
    '00'
  )
}

/**
 * Monta a URL do Google Agenda para uma tarefa.
 * @param {object} opts
 * @param {string} opts.titulo
 * @param {string} [opts.descricao]
 * @param {string} opts.data  - 'YYYY-MM-DD' (data_vencimento)
 * @param {string} [opts.hora] - 'HH:MM' ou 'HH:MM:SS' (hora_vencimento) — opcional
 * @param {number} [opts.duracaoMin=60] - duração em minutos quando há hora
 * @returns {string|null} URL ou null se sem data
 */
export function gcalTaskUrl({ titulo, descricao, data, hora, duracaoMin = 60 }) {
  if (!data) return null

  const params = new URLSearchParams()
  params.set('action', 'TEMPLATE')
  params.set('text', titulo?.trim() || 'Tarefa')
  if (descricao?.trim()) params.set('details', descricao.trim())

  const ymd = data.replace(/-/g, '')

  if (hora) {
    const hhmm = hora.slice(0, 5) // 'HH:MM'
    const start = new Date(`${data}T${hhmm}:00`)
    const end = new Date(start.getTime() + duracaoMin * 60 * 1000)
    params.set('dates', `${fmtLocal(start)}/${fmtLocal(end)}`)
    params.set('ctz', 'America/Sao_Paulo')
  } else {
    // Evento de dia inteiro — no Google a data final é exclusiva (+1 dia)
    const d = new Date(`${data}T00:00:00`)
    const next = new Date(d)
    next.setDate(next.getDate() + 1)
    const ymdNext =
      next.getFullYear() + pad(next.getMonth() + 1) + pad(next.getDate())
    params.set('dates', `${ymd}/${ymdNext}`)
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`
}
