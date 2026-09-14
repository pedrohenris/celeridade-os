/**
 * whatsapp.js — wrappers para as Edge Functions de WhatsApp (Evolution API)
 * e helpers de número/formatação.
 */
import { supabase } from './supabase'

// (11) 99999-0000 / 11999990000 / +55… → 5511999990000
export function normalizeNumero(tel) {
  const d = (tel || '').replace(/\D/g, '')
  if (d.length < 8) return null
  return d.startsWith('55') ? d : `55${d}`
}

// 5511999990000 → +55 (11) 99999-0000  (best-effort, só pra exibir)
export function prettyNumero(num) {
  const d = (num || '').replace(/\D/g, '')
  const n = d.startsWith('55') ? d.slice(2) : d
  if (n.length === 11) return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`
  if (n.length === 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`
  return num
}

async function invoke(fn, body) {
  const { data, error } = await supabase.functions.invoke(fn, { body })
  if (error) {
    // tenta extrair a mensagem de erro do corpo da resposta
    let msg = error.message
    try { const j = await error.context?.json?.(); if (j?.error) msg = j.error } catch { /* noop */ }
    throw new Error(msg)
  }
  if (data?.error) throw new Error(data.error)
  return data
}

// ── Instância ──────────────────────────────────────────────────────
export const wppConnect    = () => invoke('whatsapp-instance', { action: 'connect' })
export const wppStatus     = () => invoke('whatsapp-instance', { action: 'status' })
export const wppDisconnect = () => invoke('whatsapp-instance', { action: 'disconnect' })

// ── Envio ──────────────────────────────────────────────────────────
export const wppSend = ({ texto, leadId, prospectId, numero }) =>
  invoke('whatsapp-send', { texto, lead_id: leadId, prospect_id: prospectId, numero })

// ── Envio de mídia ──────────────────────────────────────────────────
const WA_MAX_MB = 16

export function mediatypeFromFile(file) {
  const t = file.type || ''
  if (t.startsWith('image/')) return 'image'
  if (t.startsWith('video/')) return 'video'
  if (t.startsWith('audio/')) return 'audio'
  return 'document'
}

const BUCKET_WA = 'whatsapp-midia'

// O bucket é PRIVADO desde 25/08. Antes era público, e mídia de conversa de
// cliente ficava legível por qualquer um que tivesse a URL — RLS não protege
// bucket público. Agora toda leitura passa por URL assinada.
//
// As URLs antigas (formato público) continuam guardadas no banco. Elas não
// abrem mais sozinhas, mas ainda carregam o caminho do arquivo, e é dele que
// `assinarWaMedia` parte. Por isso a mídia de junho continua aparecendo.
export function caminhoWaMedia(url) {
  if (!url || typeof url !== 'string') return null
  const marca = `/${BUCKET_WA}/`
  const i = url.indexOf(marca)
  if (i < 0) return null
  return decodeURIComponent(url.slice(i + marca.length).split('?')[0])
}

// Assina uma URL do bucket. Devolve a própria entrada quando não é do bucket
// (prévia local em blob:, mídia de outra origem) e null quando falha.
export async function assinarWaMedia(url, segundos = 3600) {
  const path = caminhoWaMedia(url)
  if (!path) return url
  const { data, error } = await supabase.storage.from(BUCKET_WA).createSignedUrl(path, segundos)
  if (error) { console.warn('[whatsapp] assinarWaMedia', error.message); return null }
  return data.signedUrl
}

// Sobe o arquivo no bucket whatsapp-midia (isolado por empresa) → URL assinada.
// A Evolution busca o arquivo por essa URL na hora de enviar, então ela precisa
// abrir de fora; 1h é folga suficiente para o envio e curto para vazamento.
export async function uploadWaMedia(file, empresaId) {
  if (!empresaId) throw new Error('Empresa não identificada.')
  if (file.size > WA_MAX_MB * 1024 * 1024) throw new Error(`Arquivo muito grande (máx. ${WA_MAX_MB}MB).`)
  const dot = file.name.lastIndexOf('.')
  const ext = dot >= 0 ? file.name.slice(dot + 1).toLowerCase() : 'bin'
  const path = `${empresaId}/out/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from(BUCKET_WA)
    .upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false })
  if (error) throw new Error(error.message || 'Falha no upload.')
  const { data: assinada, error: sErr } = await supabase.storage.from(BUCKET_WA).createSignedUrl(path, 3600)
  if (sErr) throw new Error(sErr.message || 'Falha ao assinar a mídia.')
  return { url: assinada.signedUrl, mime: file.type || 'application/octet-stream', filename: file.name, mediatype: mediatypeFromFile(file) }
}

// Envia mídia já hospedada (chama whatsapp-send com media_url)
export const wppSendMedia = ({ url, mime, filename, mediatype, caption, leadId, prospectId, numero }) =>
  invoke('whatsapp-send', {
    media_url: url, mediatype, mime, filename, caption,
    lead_id: leadId, prospect_id: prospectId, numero,
  })

// ── Lista de conversas (inbox) — última msg por número, com nome do lead ───
export async function wppConversas() {
  const { data, error } = await supabase.rpc('wa_conversas')
  if (error) { console.warn('[whatsapp] wa_conversas', error.message); return [] }
  return data ?? []
}

// ── Mensagens (leitura direta da tabela; RLS isola por empresa) ─────
export async function wppFetchMensagens({ leadId, prospectId, numero }) {
  let q = supabase
    .from('whatsapp_messages')
    .select('*')
    .order('timestamp_wa', { ascending: true })
    .limit(200)
  if (leadId) q = q.eq('lead_id', leadId)
  else if (prospectId) q = q.eq('prospect_id', prospectId)
  else if (numero) q = q.eq('numero', normalizeNumero(numero))
  const { data } = await q
  return data ?? []
}
