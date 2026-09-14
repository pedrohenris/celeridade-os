// Captura de erro do frontend.
//
// Existe desde 26/08/2026. Até aqui, um React que estourava na tela do usuário
// morria no navegador dele: a única forma de descobrir um bug era alguém
// reclamar. Com empresa-cliente no ar (plano ND) isso virou risco de operação.
//
// O que NÃO resolve, e é bom saber: erro que impede o navegador de chegar até a
// aplicação — proxy, VPN, DNS, rede do cliente — não passa por aqui. Nada é
// carregado, logo nada reporta. Este arquivo só enxerga o que quebra DENTRO do
// app já carregado.
import { supabase } from './supabase'

const VERSAO = import.meta.env.VITE_BUILD ?? import.meta.env.MODE ?? 'desconhecida'

// Um laço de render dispara o mesmo erro centenas de vezes por segundo. Sem
// essas duas travas, o primeiro bug de render enche a tabela e derruba o valor
// do painel — e a conta do banco junto.
const TETO_POR_SESSAO = 25
const jaVistos = new Set()
let enviados = 0

function chave(mensagem, rota) {
  return `${rota}::${String(mensagem).slice(0, 180)}`
}

export async function reportarErro(erro, { tipo = 'render', rota } = {}) {
  try {
    const mensagem = String(erro?.message ?? erro ?? 'erro sem mensagem').slice(0, 500)
    const caminho = rota ?? window.location?.pathname ?? null
    const k = chave(mensagem, caminho)

    if (jaVistos.has(k)) return          // mesmo erro, mesma sessão: já sabemos
    if (enviados >= TETO_POR_SESSAO) return
    jaVistos.add(k)
    enviados += 1

    // Sessão pode não existir (erro na tela de login). A policy aceita user_id
    // nulo justamente por isso.
    const { data: auth } = await supabase.auth.getUser()
    const userId = auth?.user?.id ?? null

    let empresaId = null
    if (userId) {
      const { data: perfil } = await supabase
        .from('profiles')
        .select('empresa_id, empresa_ativa_id')
        .eq('id', userId)
        .maybeSingle()
      empresaId = perfil?.empresa_ativa_id ?? perfil?.empresa_id ?? null
    }

    await supabase.from('app_erros').insert({
      empresa_id: empresaId,
      user_id: userId,
      tipo,
      rota: caminho,
      mensagem,
      stack: String(erro?.stack ?? '').slice(0, 4000) || null,
      user_agent: navigator?.userAgent?.slice(0, 300) ?? null,
      versao: VERSAO,
    })
  } catch {
    // Reportar erro nunca pode virar erro. Se falhar, falha em silêncio.
  }
}

/** Liga os dois eventos globais. Chamar uma vez, no boot. */
export function ligarCapturaGlobal() {
  window.addEventListener('error', (e) => {
    reportarErro(e.error ?? e.message, { tipo: 'window' })
  })
  window.addEventListener('unhandledrejection', (e) => {
    reportarErro(e.reason, { tipo: 'promise' })
  })
}
