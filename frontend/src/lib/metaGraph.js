/**
 * metaGraph.js
 * Integração com Instagram Graph API via Instagram Login (PKCE).
 *
 * Usa o Instagram App ID ("Celeridade OS-IG": 2453255411782172) com
 * instagram.com/oauth/authorize — acesso direto sem precisar de Páginas do Facebook.
 *
 * Fluxo:
 *  1. requestFBLogin()       — popup instagram.com/oauth/authorize + PKCE
 *  2. MetaOAuthCallback      — recebe ?code= e troca pelo token (POST api.instagram.com)
 *  3. resolveIGAccount()     — GET graph.instagram.com/me
 *  4. getRecentIGPosts()     — GET /{igUserId}/media
 *  5. getIGProfile()         — GET /{igUserId}?fields=...
 *  6. getMediaInsightsFull() — GET /{mediaId}/insights
 *
 * Pré-requisito no Meta Developer Console:
 *   App "Celeridade OS-IG" → Configuração da API com login do Instagram →
 *   Adicionar conta do Instagram (Step 2 da config) →
 *   Adicionar redirect URI: http://localhost:5173/oauth/meta
 */

// ─── Constantes ───────────────────────────────────────────────────────────────

const IG_APP_ID    = import.meta.env.VITE_META_IG_APP_ID ?? ''   // 2453255411782172
const IG_AUTH_URL  = 'https://www.instagram.com/oauth/authorize'
const IG_TOKEN_URL = 'https://api.instagram.com/oauth/access_token'
const IG_BASE      = 'https://graph.instagram.com/v22.0'

const IG_SCOPES = [
  'instagram_business_basic',
  'instagram_business_manage_insights',
  'instagram_business_content_publish',
  'instagram_business_manage_comments',
].join(',')

// ─── PKCE helpers ─────────────────────────────────────────────────────────────

function generateCodeVerifier() {
  const array = new Uint8Array(32)
  crypto.getRandomValues(array)
  return btoa(String.fromCharCode(...array))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
}

async function generateCodeChallenge(verifier) {
  const data   = new TextEncoder().encode(verifier)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
}

// ─── Chaves de localStorage ───────────────────────────────────────────────────

const LS_PAGE_TOKEN  = 'meta_page_token'
const LS_IG_USER_ID  = 'meta_ig_user_id'
const LS_IG_USERNAME = 'meta_ig_username'
const LS_PAGE_ID     = 'meta_page_id'
const LS_PAGE_NAME   = 'meta_page_name'
const LS_EXPIRES     = 'meta_token_expires'

// ─── Helpers de localStorage ──────────────────────────────────────────────────

// F03: usar sessionStorage para token Meta (reduz janela de risco de XSS)
// Token de longa duração (55 dias) persiste também no Supabase (meta_accounts)
// O token em memória (sessionStorage) é o de trabalho da sessão atual.
export function getStoredMetaAccount() {
  const expires = sessionStorage.getItem(LS_EXPIRES)
  if (!expires) return null
  return {
    pageToken:  sessionStorage.getItem(LS_PAGE_TOKEN),
    igUserId:   sessionStorage.getItem(LS_IG_USER_ID),
    igUsername: sessionStorage.getItem(LS_IG_USERNAME),
    pageId:     sessionStorage.getItem(LS_PAGE_ID),
    pageName:   sessionStorage.getItem(LS_PAGE_NAME),
    expiresAt:  Number(expires),
  }
}

export function getMetaTokenStatus() {
  const stored = getStoredMetaAccount()
  if (!stored?.pageToken) return 'disconnected'
  if (stored.expiresAt && Date.now() > stored.expiresAt) return 'expired'
  return 'connected'
}

export function saveMetaAccount({ pageToken, igUserId, igUsername, pageId, pageName, expiresInDays = 55 }) {
  const expiresAt = Date.now() + expiresInDays * 24 * 60 * 60 * 1000
  sessionStorage.setItem(LS_PAGE_TOKEN,  pageToken  ?? '')
  sessionStorage.setItem(LS_IG_USER_ID,  igUserId   ?? '')
  sessionStorage.setItem(LS_IG_USERNAME, igUsername ?? '')
  sessionStorage.setItem(LS_PAGE_ID,     pageId     ?? '')
  sessionStorage.setItem(LS_PAGE_NAME,   pageName   ?? '')
  sessionStorage.setItem(LS_EXPIRES,     String(expiresAt))
}

export function clearMetaAccount() {
  ;[LS_PAGE_TOKEN, LS_IG_USER_ID, LS_IG_USERNAME, LS_PAGE_ID, LS_PAGE_NAME, LS_EXPIRES]
    .forEach(k => sessionStorage.removeItem(k))
}

/**
 * Reidrata a conta Meta a partir do Supabase (meta_accounts) quando a sessionStorage
 * estiver vazia — o token de longa duração (≈55 dias) sobrevive ao fechar o navegador.
 * Corrige o "Instagram desconectado" toda vez que reabre o app.
 *
 * @param {object} supabase  cliente Supabase
 * @param {string} userId
 * @returns {Promise<object|null>} conta reidratada (ou null se ausente/expirada)
 */
export async function rehydrateMetaAccount(supabase, userId) {
  // Já tem token válido na sessão?
  const existing = getStoredMetaAccount()
  if (existing?.pageToken && existing.expiresAt && existing.expiresAt > Date.now()) return existing
  if (!userId) return null

  const { data } = await supabase
    .from('meta_accounts')
    .select('ig_user_id, ig_name, page_token, expires_at, is_active')
    .eq('user_id', userId)
    .eq('is_active', true)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (!data?.page_token) return null

  const expiresAt = data.expires_at ? new Date(data.expires_at).getTime() : 0
  if (expiresAt && expiresAt < Date.now()) return null   // token realmente expirado → reconectar

  // Valida o token de verdade na Meta — pode ter sido invalidado (troca de senha, etc.)
  // mesmo com expires_at no futuro.
  try {
    const r = await fetch(`${IG_BASE}/me?fields=id,username&access_token=${data.page_token}`)
    const j = await r.json()
    if (j.error) {
      // Token morto: não reidrata a sessão → header mostra "Conectar".
      // Mantém a conta ativa para a aba Instagram exibir o CTA de reconexão contextual.
      return null
    }
  } catch {
    // Falha de rede: não invalida; segue com o token do banco
  }

  const expiresInDays = expiresAt ? Math.max(1, Math.round((expiresAt - Date.now()) / 86_400_000)) : 55
  saveMetaAccount({
    pageToken:  data.page_token,
    igUserId:   data.ig_user_id,
    igUsername: data.ig_name,
    pageId:     null,
    pageName:   data.ig_name,
    expiresInDays,
  })
  return getStoredMetaAccount()
}

// ─── OAuth com PKCE ───────────────────────────────────────────────────────────

/**
 * Abre popup OAuth em instagram.com/oauth/authorize com PKCE.
 * O code_verifier é passado no parâmetro `state` para que MetaOAuthCallback
 * possa fazer o token exchange sem precisar de client_secret.
 */
export function requestFBLogin() {
  return new Promise(async (resolve, reject) => {
    if (!IG_APP_ID) {
      reject(new Error('VITE_META_IG_APP_ID não configurado no .env'))
      return
    }

    const redirectUri   = `${window.location.origin}/oauth/meta`
    const codeVerifier  = generateCodeVerifier()
    const codeChallenge = await generateCodeChallenge(codeVerifier)

    const params = new URLSearchParams({
      client_id:             IG_APP_ID,
      redirect_uri:          redirectUri,
      scope:                 IG_SCOPES,
      response_type:         'code',
      code_challenge:        codeChallenge,
      code_challenge_method: 'S256',
      state:                 codeVerifier,   // usado pelo callback para trocar o token
    })

    const popup = window.open(
      `${IG_AUTH_URL}?${params}`,
      'meta_oauth',
      'width=620,height=700,left=200,top=80'
    )

    if (!popup) {
      reject(new Error('Popup bloqueado. Permita popups para este site.'))
      return
    }

    const timeout = setTimeout(() => {
      window.removeEventListener('message', handler)
      reject(new Error('Timeout: autorização não completada em 5 minutos.'))
    }, 5 * 60 * 1000)

    function handler(event) {
      if (event.origin !== window.location.origin) return
      if (event.data?.type === 'META_OAUTH_TOKEN') {
        clearTimeout(timeout)
        window.removeEventListener('message', handler)
        resolve(event.data.token)
      }
      if (event.data?.type === 'META_OAUTH_ERROR') {
        clearTimeout(timeout)
        window.removeEventListener('message', handler)
        reject(new Error(event.data.error))
      }
    }

    window.addEventListener('message', handler)
  })
}

// ─── Resolução da conta Instagram ─────────────────────────────────────────────

/**
 * Com token do Instagram Login, /me retorna diretamente o usuário IG Business.
 * Não precisa atravessar Páginas do Facebook.
 */
export async function resolveIGAccount(userToken) {
  const url  = `${IG_BASE}/me?fields=id,username,name&access_token=${userToken}`
  const res  = await fetch(url)
  const data = await res.json()

  if (data.error) throw new Error(`Erro ao conectar: ${data.error.message}`)

  return {
    pageToken:  userToken,
    pageId:     null,
    pageName:   data.username ?? data.name ?? `IG ${data.id}`,
    igUserId:   data.id,
    igUsername: data.username ?? data.name ?? data.id,
  }
}

/** Alias para compatibilidade com InstagramInsights. */
export async function resolveAllIGAccounts(userToken) {
  const acc = await resolveIGAccount(userToken)
  return [acc]
}

// ─── Leitura de posts e perfil ────────────────────────────────────────────────

export async function getRecentIGPosts(pageToken, igUserId, limit = 24) {
  // media_product_type distingue REEL de VIDEO comum (media_type retorna VIDEO para ambos)
  const fields = 'id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count'
  // cache-bust timestamp para garantir dados frescos
  const url    = `${IG_BASE}/${igUserId}/media?fields=${fields}&limit=${limit}&access_token=${pageToken}&_=${Date.now()}`
  const res    = await fetch(url, { cache: 'no-store' })
  const data   = await res.json()
  if (data.error) throw new Error(data.error.message)
  return data.data ?? []
}

export async function getIGProfile(pageToken, igUserId) {
  const fields = 'id,username,name,biography,followers_count,follows_count,media_count,profile_picture_url,website'
  const url    = `${IG_BASE}/${igUserId}?fields=${fields}&access_token=${pageToken}&_=${Date.now()}`
  const res    = await fetch(url, { cache: 'no-store' })
  const data   = await res.json()
  if (data.error) throw new Error(data.error.message)
  return data
}

// ─── Publicação ───────────────────────────────────────────────────────────────

async function waitForContainer(pageToken, containerId, maxAttempts = 30) {
  for (let i = 0; i < maxAttempts; i++) {
    const res  = await fetch(`${IG_BASE}/${containerId}?fields=status_code&access_token=${pageToken}`)
    const data = await res.json()
    if (data.status_code === 'FINISHED') return true
    if (data.status_code === 'ERROR') throw new Error('Erro ao processar mídia no Meta')
    await new Promise(r => setTimeout(r, 3000))
  }
  throw new Error('Timeout: processamento de mídia no Meta demorou demais')
}

async function getMediaPermalink(pageToken, mediaId) {
  try {
    const res  = await fetch(`${IG_BASE}/${mediaId}?fields=permalink&access_token=${pageToken}`)
    const data = await res.json()
    return data.permalink ?? null
  } catch { return null }
}

export async function publishIGPhoto(pageToken, igUserId, imageUrl, caption) {
  const containerRes = await fetch(`${IG_BASE}/${igUserId}/media`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image_url: imageUrl, caption, access_token: pageToken }),
  })
  const container = await containerRes.json()
  if (container.error) throw new Error(`[Meta] ${container.error.message}`)

  const publishRes = await fetch(`${IG_BASE}/${igUserId}/media_publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ creation_id: container.id, access_token: pageToken }),
  })
  const publish = await publishRes.json()
  if (publish.error) throw new Error(`[Meta] ${publish.error.message}`)

  const permalink = await getMediaPermalink(pageToken, publish.id)
  return { mediaId: publish.id, permalink }
}

export async function publishIGReel(pageToken, igUserId, videoUrl, caption, onProgress) {
  onProgress?.({ step: 'uploading', pct: 10 })

  const containerRes = await fetch(`${IG_BASE}/${igUserId}/media`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      media_type: 'REELS', video_url: videoUrl, caption, access_token: pageToken,
    }),
  })
  const container = await containerRes.json()
  if (container.error) throw new Error(`[Meta] ${container.error.message}`)

  onProgress?.({ step: 'processing', pct: 30 })
  await waitForContainer(pageToken, container.id)
  onProgress?.({ step: 'publishing', pct: 80 })

  const publishRes = await fetch(`${IG_BASE}/${igUserId}/media_publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ creation_id: container.id, access_token: pageToken }),
  })
  const publish = await publishRes.json()
  if (publish.error) throw new Error(`[Meta] ${publish.error.message}`)

  onProgress?.({ step: 'done', pct: 100 })
  const permalink = await getMediaPermalink(pageToken, publish.id)
  return { mediaId: publish.id, permalink }
}

// ─── Insights ─────────────────────────────────────────────────────────────────

const INSIGHT_TO_KPI = {
  impressions:        'kpi_impressoes',
  reach:              'kpi_alcance',
  total_interactions: 'kpi_engajamento',
  likes:              'kpi_curtidas',
  comments:           'kpi_comentarios',
  shares:             'kpi_compartilhamentos',
  saved:              'kpi_salvamentos',
  video_views:        'kpi_visualizacoes',
  plays:              'kpi_visualizacoes',
  clips_replays_count:'kpi_visualizacoes',
}

export async function getIGInsights(pageToken, mediaId, mediaType = 'IMAGE') {
  const isVideo = ['VIDEO', 'REELS'].includes(mediaType?.toUpperCase())
  const metrics = isVideo
    ? 'impressions,reach,total_interactions,likes,comments,shares,saved,plays'
    : 'impressions,reach,total_interactions,likes,comments,shares,saved'

  const url  = `${IG_BASE}/${mediaId}/insights?metric=${metrics}&access_token=${pageToken}`
  const res  = await fetch(url)
  const data = await res.json()
  if (data.error) throw new Error(`[Meta Insights] ${data.error.message}`)

  const kpis = {}
  ;(data.data ?? []).forEach(m => {
    const kpiField = INSIGHT_TO_KPI[m.name]
    if (kpiField) kpis[kpiField] = m.value ?? m.values?.[0]?.value ?? 0
  })

  if (kpis.kpi_alcance > 0 && kpis.kpi_engajamento > 0) {
    kpis._taxaEngajamento = ((kpis.kpi_engajamento / kpis.kpi_alcance) * 100).toFixed(1)
  }
  return kpis
}

/**
 * Busca insights de uma mídia. Usa fallback cascateado se métricas ideais falharem.
 */
export async function getMediaInsightsFull(pageToken, mediaId, mediaType = 'IMAGE', productType = 'POST') {
  const mt = (mediaType  ?? 'IMAGE').toUpperCase()
  const pt = (productType ?? 'POST').toUpperCase()
  const isReel     = pt === 'REELS' || pt === 'REEL'
  const isCarousel = mt === 'CAROUSEL_ALBUM'

  // Conjuntos de métricas em ordem de preferência (mais completo → mínimo garantido)
  let metricSets
  if (isReel) {
    metricSets = [
      'reach,plays,likes,comments,shares,saved,total_interactions',
      'reach,plays,likes,comments,shares,saved',
      'reach,likes,comments,shares,saved',
    ]
  } else if (isCarousel) {
    metricSets = [
      'impressions,reach,likes,comments,shares,saved,total_interactions',
      'impressions,reach,likes,comments,shares,saved',
      'reach,likes,comments,shares,saved',
    ]
  } else {
    metricSets = [
      'impressions,reach,likes,comments,shares,saved',
      'reach,likes,comments,shares,saved',
    ]
  }

  for (const metrics of metricSets) {
    const url  = `${IG_BASE}/${mediaId}/insights?metric=${metrics}&access_token=${pageToken}`
    const res  = await fetch(url)
    const data = await res.json()

    if (data.error) {
      // Tenta próximo conjunto de métricas
      continue
    }

    const result = {}
    ;(data.data ?? []).forEach(m => {
      result[m.name] = m.value ?? m.values?.[0]?.value ?? 0
    })

    // Garante total_interactions em todos os tipos
    if (!result.total_interactions) {
      result.total_interactions =
        (result.likes ?? 0) + (result.comments ?? 0) + (result.shares ?? 0) + (result.saved ?? 0)
    }

    return result
  }

  // Se tudo falhou, retorna vazio sem logar erro
  return {}
}

// loadFBSDK exportado por compatibilidade (não mais necessário)
export function loadFBSDK() { return Promise.resolve() }
