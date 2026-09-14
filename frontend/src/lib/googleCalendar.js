/**
 * googleCalendar.js
 * Utilitários para integração com Google Calendar via REST API.
 * Usa Google Identity Services (GIS) para OAuth — sem backend necessário.
 */

import { hojeISO } from './datas'
const CLIENT_ID   = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''
const CALENDAR_ID = 'primary'
const SCOPE       = 'https://www.googleapis.com/auth/calendar.events'
const BASE_URL    = 'https://www.googleapis.com/calendar/v3'

// Mapeamento de canal → colorId do Google Calendar
// https://developers.google.com/calendar/api/v3/reference/colors/get
const CANAL_COLOR_ID = {
  instagram: '6',  // banana (rosa/laranja — mais próximo)
  linkedin:  '9',  // blueberry
  youtube:   '11', // tomato
  tiktok:    '8',  // graphite
  blog:      '5',  // sage
}

// ─── Carregamento do script GIS ─────────────────────────────────────────────

let gisLoaded = false
let tokenClient = null

export function loadGIS() {
  return new Promise((resolve, reject) => {
    if (gisLoaded) { resolve(); return }
    if (document.getElementById('gis-script')) {
      // Script já no DOM mas ainda carregando
      const check = setInterval(() => {
        if (window.google?.accounts?.oauth2) {
          clearInterval(check)
          gisLoaded = true
          resolve()
        }
      }, 100)
      return
    }
    const script = document.createElement('script')
    script.id   = 'gis-script'
    script.src  = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.onload = () => { gisLoaded = true; resolve() }
    script.onerror = reject
    document.head.appendChild(script)
  })
}

// ─── Token ──────────────────────────────────────────────────────────────────

const TOKEN_KEY   = 'google_access_token'
const EXPIRES_KEY = 'google_token_expires'

// F04: usar sessionStorage (escopo por aba, limpo ao fechar browser)
// Protege tokens de curta duração (1h) contra acesso por scripts de terceiros
export function getStoredToken() {
  const token   = sessionStorage.getItem(TOKEN_KEY)
  const expires = sessionStorage.getItem(EXPIRES_KEY)
  if (!token || !expires) return null
  if (Date.now() > Number(expires)) return null  // expirado
  return token
}

export function getTokenStatus() {
  const token   = sessionStorage.getItem(TOKEN_KEY)
  const expires = sessionStorage.getItem(EXPIRES_KEY)
  if (!token) return 'disconnected'
  if (!expires || Date.now() > Number(expires)) return 'expired'
  return 'connected'
}

function saveToken(token, expiresIn = 3600) {
  const expiresAt = Date.now() + expiresIn * 1000 - 60_000 // 1 min de margem
  sessionStorage.setItem(TOKEN_KEY, token)
  sessionStorage.setItem(EXPIRES_KEY, String(expiresAt))
  return { token, expiresAt: new Date(expiresAt) }
}

export function clearToken() {
  sessionStorage.removeItem(TOKEN_KEY)
  sessionStorage.removeItem(EXPIRES_KEY)
  tokenClient = null
}

// ─── OAuth via popup ─────────────────────────────────────────────────────────

/**
 * Inicializa o tokenClient com GIS (deve ser chamado após loadGIS resolver).
 * Separado para que requestToken seja síncrono no momento do click.
 */
export function initTokenClient(callback) {
  if (!CLIENT_ID) {
    console.error('[googleCalendar] VITE_GOOGLE_CLIENT_ID não configurado.')
    return null
  }
  if (!window.google?.accounts?.oauth2) {
    console.error('[googleCalendar] GIS ainda não carregado.')
    return null
  }
  return window.google.accounts.oauth2.initTokenClient({
    client_id: CLIENT_ID,
    scope: SCOPE,
    callback: (response) => {
      if (response.error) {
        console.error('[googleCalendar] OAuth error:', response.error)
        callback(null)
        return
      }
      const { token } = saveToken(response.access_token, response.expires_in ?? 3600)
      callback(token)
    },
  })
}

/**
 * Solicita um Access Token via popup Google.
 * DEVE ser chamado sincronamente dentro de um event handler de click.
 * Pré-requísito: loadGIS() já resolvido (chamar no mount do componente).
 */
export function requestToken(callback) {
  if (!tokenClient) {
    tokenClient = initTokenClient(callback)
    if (!tokenClient) { callback(null); return }
  } else {
    // Reatribuir callback para o caso de reconexão
    tokenClient = initTokenClient(callback)
    if (!tokenClient) { callback(null); return }
  }
  // Chamada síncrona — não pode haver await antes daqui
  tokenClient.requestAccessToken()
}

// ─── Payload do evento ───────────────────────────────────────────────────────

/**
 * Monta o objeto de evento para a API do Google Calendar.
 * @param {object} conteudo - registro da tabela conteudos
 * @returns {object} payload Google Calendar Event
 */
function buildEventPayload(conteudo) {
  const date = conteudo.data_publicacao
    ? conteudo.data_publicacao.slice(0, 10)
    : hojeISO()

  const linhas = [
    conteudo.tipo   ? `Tipo: ${conteudo.tipo}`   : '',
    conteudo.canal  ? `Canal: ${conteudo.canal}`  : '',
    conteudo.pilar  ? `Pilar: ${conteudo.pilar}`  : '',
    conteudo.status ? `Status: ${conteudo.status}` : '',
    '',
    '— Criado pelo ERP AI Start —',
  ].filter(l => l !== undefined)

  return {
    summary: conteudo.titulo || '(sem título)',
    description: linhas.join('\n'),
    start: { date },
    end:   { date },
    colorId: CANAL_COLOR_ID[conteudo.canal] ?? '1',
  }
}

// ─── CRUD de eventos ─────────────────────────────────────────────────────────

async function gCalFetch(token, method, path, body) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type':  'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err?.error?.message ?? `HTTP ${res.status}`)
  }

  if (res.status === 204) return null
  return res.json()
}

/**
 * Cria um evento no Google Calendar.
 * @returns {Promise<string>} eventId
 */
export async function createEvent(token, conteudo) {
  const payload = buildEventPayload(conteudo)
  const data = await gCalFetch(token, 'POST', `/calendars/${CALENDAR_ID}/events`, payload)
  return data?.id ?? null
}

/**
 * Atualiza um evento existente.
 */
export async function updateEvent(token, eventId, conteudo) {
  const payload = buildEventPayload(conteudo)
  await gCalFetch(token, 'PUT', `/calendars/${CALENDAR_ID}/events/${eventId}`, payload)
}

/**
 * Remove um evento do Google Calendar.
 */
export async function deleteEvent(token, eventId) {
  try {
    await gCalFetch(token, 'DELETE', `/calendars/${CALENDAR_ID}/events/${eventId}`)
  } catch (e) {
    // 404 = já foi deletado, ignorar
    if (!e.message?.includes('404')) throw e
  }
}
