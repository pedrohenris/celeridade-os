import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

/**
 * POST /functions/v1/webhook-leads
 *
 * Header: X-Api-Key: sk_wh_xxxxxxxxxxxx
 * Body (JSON): {
 *   nome*,       // obrigatório
 *   cargo?, empresa?, email?, telefone?, website?, instagram?, linkedin?,
 *   origem?,     // default: "Agente IA"
 *   segmento?, observacoes?,
 *   score?,       // 0–100
 *   dados_extras? // JSONB livre
 * }
 *
 * Response 201: { success: true, prospect_id: "uuid", message: string }
 * Response 4xx: { error: string }
 */

// CORS amplo — endpoint de webhook chamado por agentes server-side
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, x-api-key, authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

async function hashKey(key: string): Promise<string> {
  const buf = new TextEncoder().encode(key)
  const hash = await crypto.subtle.digest('SHA-256', buf)
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  if (req.method !== 'POST') {
    return json(
      {
        error: 'Method not allowed',
        docs: {
          method: 'POST',
          headers: { 'X-Api-Key': 'sk_wh_...', 'Content-Type': 'application/json' },
          body: {
            nome: 'string (obrigatório)',
            cargo: 'string?', empresa: 'string?', email: 'string?', telefone: 'string?',
            website: 'string?', instagram: 'string?', linkedin: 'string?',
            origem: 'string? (default: Agente IA)', segmento: 'string?',
            observacoes: 'string?', score: 'number? (0-100)', dados_extras: 'object?',
          },
        },
      },
      405,
    )
  }

  try {
    // ── Autenticação via X-Api-Key ────────────────────────────────────────────
    const apiKey =
      req.headers.get('x-api-key') ||
      req.headers.get('X-Api-Key') ||
      req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')

    if (!apiKey) {
      return json({ error: 'Autenticação necessária. Envie a chave no header X-Api-Key.' }, 401)
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    // Lookup da chave (por hash)
    const keyHash = await hashKey(apiKey)
    const { data: keyRecord, error: keyErr } = await admin
      .from('webhook_api_keys')
      .select('id, empresa_id, ativo, nome')
      .eq('key_hash', keyHash)
      .maybeSingle()

    if (keyErr) {
      console.error('Erro ao buscar chave:', keyErr)
      return json({ error: 'Erro interno ao validar chave.' }, 500)
    }
    if (!keyRecord) return json({ error: 'Chave de API inválida.' }, 401)
    if (!keyRecord.ativo) return json({ error: 'Chave de API desativada.' }, 403)

    // ── Parse do payload ───────────────────────────────────────────────────────
    let body: Record<string, unknown>
    try {
      body = await req.json()
    } catch {
      return json({ error: 'Body inválido. Envie um JSON válido.' }, 400)
    }

    const {
      nome, cargo, empresa, email, telefone, website, instagram, linkedin,
      origem, segmento, observacoes, score, dados_extras,
    } = body as Record<string, unknown>

    if (!nome || typeof nome !== 'string' || nome.trim() === '') {
      return json({ error: 'Campo obrigatório: nome (string não vazia).' }, 400)
    }

    // Score deve ser número entre 0-100 se fornecido
    const scoreNum =
      typeof score === 'number' ? Math.max(0, Math.min(100, Math.round(score))) : null

    // ── Inserção no banco ──────────────────────────────────────────────────────
    const { data: prospect, error: insertErr } = await admin
      .from('prospects')
      .insert({
        nome:         String(nome).trim(),
        cargo:        cargo       ? String(cargo).trim()        : null,
        empresa:      empresa     ? String(empresa).trim()      : null,
        email:        email       ? String(email).trim()        : null,
        telefone:     telefone    ? String(telefone).trim()     : null,
        website:      website     ? String(website).trim()      : null,
        instagram:    instagram   ? String(instagram).trim()    : null,
        linkedin:     linkedin    ? String(linkedin).trim()     : null,
        origem:       origem      ? String(origem).trim()       : 'Agente IA',
        segmento:     segmento    ? String(segmento).trim()     : null,
        observacoes:  observacoes ? String(observacoes).trim()  : null,
        score:        scoreNum,
        dados_extras: typeof dados_extras === 'object' && dados_extras !== null ? dados_extras : {},
        fonte:        'webhook',
        status:       'novo',
        empresa_id:   keyRecord.empresa_id,
      })
      .select('id, nome, empresa, status, created_at')
      .single()

    if (insertErr) {
      console.error('Erro ao inserir prospect:', insertErr)
      return json({ error: `Falha ao criar prospect: ${insertErr.message}` }, 400)
    }

    // ── Atualiza stats da chave de forma atômica (fire-and-forget) ─────────────
    admin
      .rpc('webhook_key_used', { p_key_id: keyRecord.id })
      .then(() => {})
      .catch((e: unknown) => console.warn('Stats update failed:', e))

    return json(
      {
        success:     true,
        prospect_id: prospect.id,
        message:     `Prospect "${prospect.nome}" criado com sucesso.`,
        data:        prospect,
      },
      201,
    )
  } catch (err) {
    console.error('Erro inesperado:', err)
    return json({ error: (err as Error).message ?? 'Internal server error' }, 500)
  }
})
