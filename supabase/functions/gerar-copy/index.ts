// Edge Function: gerar-copy
// Gera conteúdo de marketing via Claude API.
// A chave da Anthropic NÃO fica aqui — é lida do secret store privado (private.secrets)
// através do RPC public.get_app_secret, acessível somente via service_role.
//
// Deploy: via Supabase MCP / CLI. verify_jwt = true (frontend envia o JWT da sessão).
import { createClient } from 'jsr:@supabase/supabase-js@2'

const MODELO = 'claude-haiku-4-5'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const SISTEMA = `Você é um redator publicitário sênior da AI Start, empresa brasileira de treinamento e consultoria em Inteligência Artificial. Escreve em português do Brasil, com tom profissional, direto e envolvente. Conhece marketing digital, growth e copywriting. Nunca usa clichês vazios nem emojis em excesso. Entrega texto pronto para publicar, sem explicações ou metacomentários.`

function construirPrompt(body: Record<string, string>): string {
  const { campo, titulo, tipo, canal, pilar, contexto, tom } = body
  const ctx = [
    titulo && `Título/tema: ${titulo}`,
    tipo && `Tipo de conteúdo: ${tipo}`,
    canal && `Canal: ${canal}`,
    pilar && `Pilar de conteúdo: ${pilar}`,
    tom && `Tom desejado: ${tom}`,
    contexto && `Contexto adicional: ${contexto}`,
  ].filter(Boolean).join('\n')

  switch (campo) {
    case 'legenda':
      return `Escreva uma legenda para ${canal || 'Instagram'} sobre o conteúdo abaixo. Use gancho forte na 1ª linha, desenvolvimento com valor e CTA no final. Máximo 2 emojis bem colocados.\n\n${ctx}`
    case 'roteiro':
      return `Escreva um roteiro de ${tipo || 'Reels'} (30-45s) sobre o tema abaixo. Estruture em: GANCHO (0-3s), DESENVOLVIMENTO (blocos curtos com fala + ação de cena), CTA final. Formate com marcações de tempo.\n\n${ctx}`
    case 'copy':
      return `Escreva um texto de copy persuasivo sobre o tema abaixo, no framework AIDA (Atenção, Interesse, Desejo, Ação). Direto e escaneável.\n\n${ctx}`
    case 'hashtags':
      return `Gere de 12 a 18 hashtags estratégicas em português para o conteúdo abaixo, misturando alcance amplo e nicho de IA/negócios. Retorne apenas as hashtags separadas por espaço, sem numeração.\n\n${ctx}`
    case 'ideias':
      return `Liste 5 ideias de conteúdo para ${canal || 'redes sociais'} no pilar "${pilar || 'autoridade'}". Para cada uma: título chamativo + 1 linha de descrição. Formato de lista numerada.\n\n${ctx}`
    default:
      return `Escreva um conteúdo de marketing sobre:\n\n${ctx}`
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })

  try {
    const body = await req.json()
    if (!body.campo) {
      return new Response(JSON.stringify({ error: 'campo é obrigatório' }), { status: 400, headers: { ...CORS, 'Content-Type': 'application/json' } })
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    )
    const { data: apiKey, error: keyErr } = await supabase.rpc('get_app_secret', { p_name: 'ANTHROPIC_API_KEY' })
    if (keyErr || !apiKey) {
      return new Response(JSON.stringify({ error: 'Chave da IA não configurada: ' + (keyErr?.message ?? 'secret ausente') }), { status: 500, headers: { ...CORS, 'Content-Type': 'application/json' } })
    }

    const prompt = construirPrompt(body)

    const resp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: MODELO,
        max_tokens: 1024,
        system: SISTEMA,
        messages: [{ role: 'user', content: prompt }],
      }),
    })

    if (!resp.ok) {
      const errText = await resp.text()
      return new Response(JSON.stringify({ error: `Anthropic ${resp.status}: ${errText.slice(0, 300)}` }), { status: 502, headers: { ...CORS, 'Content-Type': 'application/json' } })
    }

    const data = await resp.json()
    const texto = data?.content?.[0]?.text ?? ''
    return new Response(JSON.stringify({ resultado: texto, modelo: MODELO }), { headers: { ...CORS, 'Content-Type': 'application/json' } })
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e?.message ?? e) }), { status: 500, headers: { ...CORS, 'Content-Type': 'application/json' } })
  }
})
