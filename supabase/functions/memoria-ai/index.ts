import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

/**
 * memoria-ai — pergunta e resposta sobre o banco de memória da empresa (tabela `eventos`),
 * usando Llama 3.3 70B na Groq.
 *
 * ⚠️ DUAS COISAS PARA ARRUMAR ANTES DE VOLTAR A USAR (resgatado em 24/09/2026):
 *
 * 1. A versão publicada tinha uma CHAVE DA GROQ ESCRITA NO CÓDIGO, como fallback do
 *    secret. Ela foi removida aqui de propósito, e a chave publicada precisa ser
 *    ROTACIONADA na Groq. Enquanto o secret GROQ_API_KEY não existir, a função falha
 *    por falta de credencial, que é o comportamento correto.
 *
 * 2. O ALLOWED_ORIGIN padrão aponta para `ai-start-erp.vercel.app`, domínio antigo.
 *    O app hoje é `app.celeridadeos.com.br`, então o navegador bloqueia a chamada por
 *    CORS. É por isso que esta função não registra tráfego nenhum.
 */

const GROQ_API_KEY   = Deno.env.get('GROQ_API_KEY')
const GROQ_URL       = 'https://api.groq.com/openai/v1/chat/completions'
const ALLOWED_ORIGIN = Deno.env.get('ALLOWED_ORIGIN') ?? 'https://app.celeridadeos.com.br'

const corsHeaders = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Vary': 'Origin',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }
    if (!GROQ_API_KEY) {
      return new Response(JSON.stringify({ error: 'GROQ_API_KEY não configurada' }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { pergunta, historico = [] } = await req.json()
    if (!pergunta?.trim()) {
      return new Response(JSON.stringify({ error: 'pergunta é obrigatória' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Buscar todos os eventos no banco de memória
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    )

    const { data: eventos, error: evErr } = await supabaseAdmin
      .from('eventos')
      .select('titulo, descricao, tipo, event_date, impacto, impacto_descricao, tags, cliente, valor, moeda')
      .order('event_date', { ascending: false })
      .limit(300)

    if (evErr) throw new Error(evErr.message)

    // Formatar como contexto legível para o modelo
    const contexto = (eventos ?? []).map(e => {
      const partes = [
        `[${e.event_date}] ${(e.tipo ?? 'evento').toUpperCase()} — ${e.titulo}`,
        e.descricao         ? `Descrição: ${e.descricao}` : null,
        e.cliente           ? `Cliente/Parceiro: ${e.cliente}` : null,
        e.impacto           ? `Impacto: ${e.impacto}` : null,
        e.impacto_descricao ? `Detalhe: ${e.impacto_descricao}` : null,
        e.valor             ? `Valor: ${e.valor} ${e.moeda ?? 'BRL'}` : null,
        e.tags?.length      ? `Tags: ${e.tags.join(', ')}` : null,
      ].filter(Boolean)
      return partes.join('\n')
    }).join('\n\n---\n\n')

    // Histórico multi-turno (últimas 3 trocas)
    const hist = (historico as { role: string; content: string }[])
      .slice(-6)
      .map(m => ({ role: m.role, content: m.content }))

    const groqRes = await fetch(GROQ_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${GROQ_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [
          {
            role: 'system',
            content: `Você é o assistente de memória da AI Start — uma empresa de consultoria em inteligência artificial fundada pelo Pedro Henrique.

Você tem acesso ao banco de memória completo da empresa: reuniões, decisões estratégicas, aprendizados, eventos operacionais, parcerias, negociações e marcos importantes.

Seu objetivo é ajudar o time a entender padrões, recuperar contexto histórico e gerar insights sobre a trajetória da empresa.

Regras:
- Responda sempre em português
- Seja direto, claro e fundamentado nos dados reais dos eventos
- Cite datas e fatos específicos quando relevante
- Se não houver informação suficiente nos eventos, diga claramente
- Nunca invente fatos que não estejam no banco de memória
- Pode fazer análises, identificar padrões e gerar conclusões a partir dos dados

=== BANCO DE MEMÓRIA DA EMPRESA (${(eventos ?? []).length} eventos) ===

${contexto}`,
          },
          ...hist,
          { role: 'user', content: pergunta },
        ],
        temperature: 0.3,
        max_tokens: 1500,
      }),
    })

    const groqData = await groqRes.json()
    if (!groqRes.ok) throw new Error(groqData.error?.message ?? `Groq HTTP ${groqRes.status}`)

    const resposta = groqData.choices?.[0]?.message?.content ?? 'Sem resposta gerada.'
    const tokens   = groqData.usage ?? null

    return new Response(JSON.stringify({ resposta, tokens }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Erro interno'
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
