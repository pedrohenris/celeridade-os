/**
 * O retrato da operação — fonte ÚNICA para o Painel Geral (modo TV) e o
 * Dashboard.
 *
 * As duas telas mostram os mesmos números com desenhos diferentes: a TV para
 * olhar de longe, o Dashboard para clicar. Se cada uma fizesse a própria
 * consulta, elas divergiriam no primeiro ajuste — e este projeto já pagou esse
 * preço duas vezes, com o caixa aparecendo R$ 32.307 numa tela e R$ 0 na
 * outra. Consulta aqui, desenho lá.
 */
import { supabase } from './supabase'
import { caixaEmpresa, receitaRecebida, saidasReais } from './financeiro.js'

import { hojeISO } from './datas'
// Reexporta porque várias telas importavam `hojeISO` daqui antes de existir
// o lib/datas.js. O import acima é o que faz a função existir NESTE módulo:
// `export { x } from` sozinho não traz o nome para o escopo local.
export { hojeISO }

export function somaDias(d, n) {
  const x = new Date(d + 'T12:00:00')
  x.setDate(x.getDate() + n)
  return x.toISOString().slice(0, 10)
}

/** Uma captura por conteúdo (a mais recente). Somar tudo contaria o mesmo
 *  post várias vezes: é um retrato do dia, não um incremento. */
export function resumirHistorico(linhas = []) {
  const vistos = new Set()
  let alcance = 0, engajamento = 0
  for (const l of linhas) {
    if (vistos.has(l.conteudo_id)) continue
    vistos.add(l.conteudo_id)
    alcance += Number(l.kpi_alcance || 0)
    engajamento += Number(l.kpi_engajamento || 0)
  }
  return { alcance, engajamento, posts: vistos.size }
}

/**
 * Carrega tudo de uma vez.
 *
 * `supabase.auth.getSession()` primeiro de propósito: sem a sessão resolvida,
 * a RLS devolve zero linhas em vez de erro, e o painel mostra tudo zerado como
 * se fosse a verdade.
 */
export async function carregarPainel() {
  await supabase.auth.getSession()

  const h = hojeISO()
  const fimSemana = somaDias(h, 7)
  const iniMes = h.slice(0, 8) + '01'
  const fimMes = somaDias(h, 1)   // fim é EXCLUSIVO em noPeriodo()

  const [proj, atras, semana, deals, leads, parcelas, mov, perfis, historico, contasIg] = await Promise.all([
    supabase.from('projetos').select('id, nome, cliente, status, criado_por, arquivado').eq('status', 'ativo'),
    supabase.from('tasks').select('id, titulo, responsavel, data_vencimento, status, prioridade, projeto_id')
      .neq('status', 'concluido').lt('data_vencimento', h),
    supabase.from('tasks').select('id, titulo, responsavel, data_vencimento, hora_vencimento, tipo, status, prioridade, projeto_id')
      .neq('status', 'concluido').gte('data_vencimento', h).lte('data_vencimento', fimSemana).order('data_vencimento'),
    supabase.from('deals').select('id, titulo, valor, status, lead_id'),
    supabase.from('leads').select('id, nome, empresa, temperatura, owner_id, status'),
    supabase.from('parcelas').select('valor, data_pagamento, data_vencimento, status'),
    // 9 colunas: com menos que isso o caixa sai errado, porque reembolso e
    // forma de pagamento entram na conta.
    supabase.from('movimentacoes').select('id, tipo, valor, data, status, reembolsado, data_reembolso, pago_por, forma_pagamento'),
    supabase.from('profiles').select('id, nome, avatar_url, role, ativo').eq('ativo', true),
    supabase.from('conteudo_metricas_historico')
      .select('conteudo_id, captured_on, kpi_alcance, kpi_engajamento')
      .gte('captured_on', somaDias(h, -30)).order('captured_on', { ascending: false }),
    supabase.from('meta_accounts').select('id, ig_name, ig_user_id, page_token, is_active').eq('is_active', true),
  ])

  // O Supabase devolve {data:null, error} em vez de lançar. Engolir isso vira
  // "tudo zero" na tela, que é indistinguível de uma empresa parada.
  const falhou = [proj, atras, semana, deals, leads, parcelas, mov, perfis, historico, contasIg]
    .map((r) => r.error?.message).filter(Boolean)
  if (falhou.length) throw new Error(falhou[0])

  const perfilPor = new Map((perfis.data ?? []).map((p) => [p.id, p]))
  const leadPor   = new Map((leads.data ?? []).map((l) => [l.id, l]))

  const projetos = (proj.data ?? []).filter((p) => !p.arquivado)
  const atrasadas = atras.data ?? []
  const compromissos = semana.data ?? []
  const abertos = (deals.data ?? []).filter((x) => !['fechado', 'perdido', 'ganho'].includes(x.status))
  const quentes = (leads.data ?? []).filter((l) => l.temperatura === 'quente' && l.status !== 'lixeira')

  /** "Responsável" = quem mais carrega aquilo hoje, tirado do próprio dado. */
  const donoDe = (itens, chave) => {
    const c = new Map()
    for (const i of itens) {
      const id = typeof chave === 'function' ? chave(i) : i[chave]
      if (id) c.set(id, (c.get(id) ?? 0) + 1)
    }
    return [...c.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => perfilPor.get(id)).filter(Boolean)
  }

  return {
    projetos,
    projetosDonos: donoDe(projetos, 'criado_por'),
    atrasadas,
    atrasadasDonos: donoDe(atrasadas, 'responsavel'),
    compromissos,
    compromissosDonos: donoDe(compromissos, 'responsavel'),
    deals: abertos,
    dealsValor: abertos.reduce((s, x) => s + Number(x.valor || 0), 0),
    dealsDonos: donoDe(abertos, (x) => leadPor.get(x.lead_id)?.owner_id),
    quentes,
    quentesDonos: donoDe(quentes, 'owner_id'),
    caixa: caixaEmpresa(parcelas.data ?? [], mov.data ?? []),
    entradasMes: receitaRecebida(parcelas.data ?? [], mov.data ?? [], iniMes, fimMes),
    saidasMes: saidasReais(mov.data ?? [], iniMes, fimMes),
    // Entrada lançada e ainda não recebida. Com o caixa apertado é o número que
    // explica o zero ao lado: sem ele o painel parece quebrado.
    previstoMes: (mov.data ?? [])
      .filter((m) => m.tipo === 'entrada' && m.status === 'pendente' && m.data >= iniMes && m.data <= h)
      .reduce((acc, m) => acc + Number(m.valor || 0), 0),
    caixaDonos: (perfis.data ?? []).filter((p) => ['admin', 'socio'].includes(p.role)),
    instagram: (contasIg.data ?? [])[0] ?? null,
    igHistorico: resumirHistorico(historico.data ?? []),
    marketingDonos: (perfis.data ?? []).filter((p) => ['marketing', 'social_media'].includes(p.role)),
    perfis: perfis.data ?? [],
    perfilPor,
    leadPor,
  }
}
