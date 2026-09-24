/**
 * onboarding-publico — a página de início que o cliente abre sem login.
 *
 * verify_jwt = FALSE de propósito: quem abre é o cliente, que não tem conta no
 * Celeridade e nunca vai ter. O portão não é o JWT, é o token do link.
 *
 * Três regras que sustentam isso:
 *
 *  1. O token é a única credencial. 32 hex aleatórios, índice único, e toda
 *     operação resolve o link POR ELE. Nenhum id de lead, deal ou empresa vem
 *     do corpo da requisição — se viesse, qualquer um escreveria em qualquer
 *     empresa, porque aqui dentro é service_role e a RLS não vale.
 *  2. O que volta para a tela é só o que a tela mostra. Nada de lead, dono,
 *     histórico ou valor de contrato: o cliente vê o próprio formulário.
 *  3. Uso único no envio. Link já enviado não reabre nem recria onboarding —
 *     a trava é o status, conferido antes de qualquer escrita em cascata.
 *
 * QUEM MARCA O FECHAMENTO É ESTE ARQUIVO, NÃO A MÃO. Em 15/09 um lead foi
 * movido para "fechado" na mão, com base na palavra do cliente, e ele não
 * tinha preenchido nada nem pago. Fechado aqui significa DINHEIRO NA CONTA.
 * A promoção só acontece quando as duas condições são verdadeiras ao mesmo
 * tempo: organograma entregue (formulário preenchido OU arquivo anexado) e
 * pagamento marcado. A condição é avaliada a cada escrita, não no botão de
 * enviar — pagamento costuma chegar depois do formulário.
 *
 * O PORTFÓLIO NÃO ENTRA NA CONDIÇÃO. Ele é pedido depois do fechamento, para
 * o diagnóstico, e por isso o anexo carrega categoria: um PDF de tabela de
 * serviços não pode contar como organograma entregue.
 */
import { createClient } from 'jsr:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (obj: unknown, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

const db = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { autoRefreshToken: false, persistSession: false } },
)

const BUCKET = 'onboarding-anexos'
const TAMANHO_MAX = 25 * 1024 * 1024

// O que a contabilidade manda de organograma: PDF, print, Word, planilha, slide.
const MIMES_OK = [
  'application/pdf',
  'image/png', 'image/jpeg', 'image/webp', 'image/heic', 'image/gif',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.oasis.opendocument.text',
  'application/vnd.oasis.opendocument.spreadsheet',
  'text/csv', 'text/plain',
]

const CATEGORIAS_ANEXO = ['equipe', 'portfolio']

const ETAPAS_PADRAO = [
  'Kickoff agendado com o cliente',
  'Acesso aos sistemas do cliente liberado',
  'Diagnóstico inicial concluído',
  'Plano de trabalho aprovado',
  'Treinamento da equipe do cliente',
  'Primeira entrega validada',
  'Onboarding concluído',
]

/** Só o que a página precisa desenhar. Nada de lead, dono ou histórico. */
function paraATela(link: any, anexos: any[]) {
  return {
    cliente: link.cliente,
    titulo: link.titulo,
    marca_nome: link.marca_nome,
    marca_logo: link.marca_logo,
    intro: link.intro,
    valor_parcela: link.valor_parcela,
    parcelas_total: link.parcelas_total,
    valor_recorrente: link.valor_recorrente,
    checkout_url: link.checkout_url,
    pix_chave: link.pix_chave,
    pix_favorecido: link.pix_favorecido,
    janelas: link.janelas ?? [],
    pauta: link.pauta ?? [],
    etapas: Array.isArray(link.etapas) && link.etapas.length ? link.etapas : ['pagamento', 'equipe', 'kickoff'],
    respostas: link.respostas ?? {},
    status: link.status,
    enviado_em: link.enviado_em,
    anexos: (anexos ?? []).map((a) => ({
      id: a.id, nome: a.nome, mime: a.mime, tamanho: a.tamanho, categoria: a.categoria ?? 'equipe',
      created_at: a.created_at,
    })),
  }
}

async function buscarLink(token: unknown) {
  if (typeof token !== 'string' || !/^[a-f0-9]{16,64}$/.test(token)) return null
  const { data } = await db.from('onboarding_links').select('*').eq('token', token).maybeSingle()
  return data ?? null
}

async function anexosDo(linkId: string) {
  const { data } = await db.from('onboarding_anexos')
    .select('id,nome,mime,tamanho,categoria,created_at')
    .eq('link_id', linkId)
    .order('created_at')
  return data ?? []
}

/** Limpa o nome do arquivo: o Storage rejeita caminho com acento e espaço. */
function nomeSeguro(nome: string) {
  return String(nome)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'arquivo'
}

/** Guarda o que o cliente digitou, sem confiar no formato que chegou. */
function respostasLimpas(entrada: any) {
  const r = (entrada && typeof entrada === 'object') ? entrada : {}
  const texto = (v: unknown, max = 160) => String(v ?? '').slice(0, max)
  const equipe = Array.isArray(r.equipe) ? r.equipe.slice(0, 200) : []
  const servicos = Array.isArray(r.servicos) ? r.servicos.slice(0, 100) : []
  return {
    pago: !!r.pago,
    pago_em: r.pago_em ? texto(r.pago_em, 40) : null,
    janela: r.janela ? texto(r.janela, 60) : null,
    observacao: texto(r.observacao, 2000),
    equipe: equipe.map((p: any) => ({
      nome: texto(p?.nome), cargo: texto(p?.cargo), area: texto(p?.area),
      reporta: texto(p?.reporta), entrada: texto(p?.entrada, 30),
      saida: texto(p?.saida, 30), almoco: texto(p?.almoco, 40), dias: texto(p?.dias, 120),
    })),
    servicos: servicos.map((s: any) => ({
      nome: texto(s?.nome), entrega: texto(s?.entrega, 400), quando: texto(s?.quando, 120),
      insumo: texto(s?.insumo, 400), quem: texto(s?.quem), clientes: texto(s?.clientes, 60),
    })),
  }
}

/** Organograma entregue é qualquer um dos dois caminhos que a página oferece. */
function organogramaEntregue(respostas: any, anexos: any[]) {
  const equipe = Array.isArray(respostas?.equipe) ? respostas.equipe : []
  const temGente = equipe.some((p: any) => String(p?.nome ?? '').trim().length > 0)
  const arquivos = (anexos ?? []).filter((a: any) => (a?.categoria ?? 'equipe') === 'equipe')
  return temGente || arquivos.length > 0
}

/** As duas condições, mais a trava de idempotência. */
function podePromover(link: any, respostas: any, anexos: any[]) {
  if (link.onboarding_id) return false          // já promovido, não repete
  if (respostas?.pago !== true) return false
  return organogramaEntregue(respostas, anexos)
}

/**
 * A cascata. Só roda quando podePromover diz que sim.
 * Deal vira ganho, lead fecha, onboarding abre com as etapas padrão e os
 * anexos passam a pendurar nele.
 */
async function promover(link: any, respostas: any) {
  const agora = new Date().toISOString()
  const hoje = agora.slice(0, 10)

  let dealId: string | null = link.deal_id
  if (dealId) {
    await db.from('deals').update({ status: 'ganho', data_fechamento: hoje }).eq('id', dealId)
  } else if (link.lead_id) {
    const { data: aberto } = await db.from('deals')
      .select('id').eq('lead_id', link.lead_id).neq('status', 'perdido')
      .order('created_at', { ascending: false }).limit(1).maybeSingle()
    if (aberto) {
      dealId = aberto.id
      await db.from('deals').update({ status: 'ganho', data_fechamento: hoje }).eq('id', dealId)
    } else {
      const { data: novo } = await db.from('deals').insert({
        empresa_id: link.empresa_id,
        lead_id: link.lead_id,
        titulo: link.titulo ?? `Início — ${link.cliente}`,
        valor: link.valor_parcela ? Number(link.valor_parcela) * Number(link.parcelas_total ?? 1) : null,
        status: 'ganho',
        data_fechamento: hoje,
      }).select('id').single()
      dealId = novo?.id ?? null
    }
  }

  if (link.lead_id) {
    await db.from('leads').update({ status: 'fechado', updated_at: agora }).eq('id', link.lead_id)
  }

  const { data: onb } = await db.from('onboardings').insert({
    empresa_id: link.empresa_id,
    deal_id: dealId,
    cliente: link.cliente,
    status: 'iniciado',
    data_inicio: hoje,
  }).select('id').single()

  if (onb) {
    await db.from('onboarding_etapas').insert(
      ETAPAS_PADRAO.map((titulo, idx) => ({
        empresa_id: link.empresa_id, onboarding_id: onb.id, titulo, ordem: idx, concluido: false,
      })),
    )
    await db.from('onboarding_anexos').update({ onboarding_id: onb.id }).eq('link_id', link.id)
  }

  await db.from('onboarding_links').update({
    deal_id: dealId, onboarding_id: onb?.id ?? null, updated_at: agora,
  }).eq('id', link.id)

  if (link.lead_id) {
    const nomes = (respostas?.equipe ?? []).filter((p: any) => String(p?.nome ?? '').trim()).length
    const janela = (link.janelas ?? []).find((j: any) => j?.id === respostas?.janela)
    await db.from('lead_atividades').insert({
      empresa_id: link.empresa_id,
      lead_id: link.lead_id,
      tipo: 'status_change',
      descricao: [
        `🏆 GANHO AUTOMÁTICO — as duas condições foram atendidas por ${link.cliente}.`,
        '',
        'Pagamento: marcado pelo cliente.',
        `Organograma: ${nomes > 0 ? `${nomes} ${nomes === 1 ? 'pessoa informada' : 'pessoas informadas'}` : 'arquivo anexado'}.`,
        `Kickoff: ${janela ? `${janela.dia} · ${janela.periodo}` : 'janela não escolhida'}`,
        '',
        'Deal em ganho, lead em fechado e onboarding aberto pela automação da página de início.',
        'Confira o pagamento no extrato antes de tratar como recebido: quem marcou foi o cliente.',
      ].join('\n'),
      created_by: link.created_by,
    })
  }
  return onb?.id ?? null
}

/** Roda a cascata se for a hora, e devolve o link já atualizado. */
async function talvezPromover(link: any, respostas: any) {
  const anexos = await anexosDo(link.id)
  if (!podePromover(link, respostas, anexos)) return link
  await promover(link, respostas)
  const { data } = await db.from('onboarding_links').select('*').eq('id', link.id).single()
  return data ?? link
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405)

  let body: any = {}
  try { body = await req.json() } catch { return json({ error: 'json inválido' }, 400) }

  const acao = String(body.acao ?? '')
  const link = await buscarLink(body.token)
  if (!link) return json({ error: 'link_invalido' }, 404)

  if (link.status === 'cancelado') return json({ error: 'link_cancelado' }, 410)
  if (link.expira_em && new Date(link.expira_em) < new Date()) {
    return json({ error: 'link_expirado' }, 410)
  }

  const travado = link.status === 'enviado'

  // ---------------------------------------------------------- carregar
  if (acao === 'carregar') {
    if (!link.aberto_em) {
      await db.from('onboarding_links').update({ aberto_em: new Date().toISOString() }).eq('id', link.id)
    }
    return json({ ok: true, dados: paraATela(link, await anexosDo(link.id)) })
  }

  // ---------------------------------------------------------- marcar pagamento
  // Vive ANTES da trava de propósito: o formulário costuma ser enviado antes
  // de o financeiro do cliente liberar o dinheiro. Travar isso junto com o
  // resto obrigaria a pedir um link novo só para dizer "paguei".
  if (acao === 'pagamento') {
    const respostas = { ...(link.respostas ?? {}) }
    respostas.pago = body.pago === true
    respostas.pago_em = respostas.pago ? (body.pago_em ? String(body.pago_em).slice(0, 40) : new Date().toISOString()) : null
    const { error } = await db.from('onboarding_links')
      .update({ respostas, updated_at: new Date().toISOString() }).eq('id', link.id)
    if (error) return json({ error: 'falha_ao_salvar' }, 500)
    const atual = await talvezPromover({ ...link, respostas }, respostas)
    return json({ ok: true, dados: paraATela(atual, await anexosDo(link.id)) })
  }

  if (travado) return json({ error: 'ja_enviado' }, 409)

  // ---------------------------------------------------------- salvar rascunho
  if (acao === 'salvar') {
    const respostas = respostasLimpas(body.respostas)
    const { error } = await db.from('onboarding_links')
      .update({ respostas, updated_at: new Date().toISOString() })
      .eq('id', link.id)
    if (error) return json({ error: 'falha_ao_salvar' }, 500)
    await talvezPromover({ ...link, respostas }, respostas)
    return json({ ok: true })
  }

  // ---------------------------------------------------------- anexos
  if (acao === 'anexo_url') {
    const nome = nomeSeguro(body.nome ?? '')
    const mime = String(body.mime ?? '')
    const tamanho = Number(body.tamanho ?? 0)
    if (!MIMES_OK.includes(mime)) return json({ error: 'tipo_nao_aceito' }, 415)
    if (!(tamanho > 0) || tamanho > TAMANHO_MAX) return json({ error: 'tamanho_invalido' }, 413)

    const path = `${link.empresa_id}/${link.id}/${Date.now()}-${nome}`
    const { data, error } = await db.storage.from(BUCKET).createSignedUploadUrl(path)
    if (error || !data) return json({ error: 'falha_ao_preparar_envio' }, 500)
    return json({ ok: true, path: data.path, token: data.token })
  }

  if (acao === 'anexo_registrar') {
    const path = String(body.path ?? '')
    const categoria = CATEGORIAS_ANEXO.includes(body.categoria) ? body.categoria : 'equipe'
    if (!path.startsWith(`${link.empresa_id}/${link.id}/`)) return json({ error: 'caminho_invalido' }, 400)
    const { data, error } = await db.from('onboarding_anexos').insert({
      empresa_id: link.empresa_id,
      link_id: link.id,
      onboarding_id: link.onboarding_id,
      nome: String(body.nome ?? 'arquivo').slice(0, 200),
      path,
      mime: String(body.mime ?? '').slice(0, 120),
      tamanho: Number(body.tamanho ?? 0) || null,
      categoria,
    }).select('id,nome,mime,tamanho,categoria,created_at').single()
    if (error) return json({ error: 'falha_ao_registrar' }, 500)
    await talvezPromover(link, link.respostas ?? {})
    return json({ ok: true, anexo: data })
  }

  if (acao === 'anexo_remover') {
    const id = String(body.id ?? '')
    const { data: anexo } = await db.from('onboarding_anexos')
      .select('id,path').eq('id', id).eq('link_id', link.id).maybeSingle()
    if (!anexo) return json({ error: 'anexo_nao_encontrado' }, 404)
    await db.storage.from(BUCKET).remove([anexo.path])
    await db.from('onboarding_anexos').delete().eq('id', anexo.id)
    return json({ ok: true })
  }

  // ---------------------------------------------------------- envio final
  // Enviar NÃO é mais o que fecha o negócio. Ele encerra o preenchimento e
  // avisa o time; quem promove é a condição das duas coisas, avaliada logo
  // abaixo — e que pode ter sido atendida aqui ou vir a ser depois, quando o
  // cliente marcar o pagamento.
  if (acao === 'enviar') {
    const respostas = respostasLimpas(body.respostas)
    const agora = new Date().toISOString()

    await db.from('onboarding_links').update({
      respostas, status: 'enviado', enviado_em: agora, updated_at: agora,
    }).eq('id', link.id)

    const anexos = await anexosDo(link.id)
    const etapas: string[] = Array.isArray(link.etapas) && link.etapas.length ? link.etapas : ['pagamento', 'equipe', 'kickoff']
    const nomes = respostas.equipe.filter((p) => p.nome).length
    const servicos = respostas.servicos.filter((s) => s.nome.trim()).length
    const arquivosDe = (cat: string) => anexos.filter((a: any) => (a.categoria ?? 'equipe') === cat).length
    const arquivos = (n: number) => n ? ` · ${n} ${n === 1 ? 'arquivo anexado' : 'arquivos anexados'}` : ''
    const janela = (link.janelas ?? []).find((j: any) => j?.id === respostas.janela)
    const vaiPromover = podePromover(link, respostas, anexos)

    if (link.lead_id) {
      const linhas = [`📝 O cliente enviou a página de início (${link.cliente}).`, '']
      if (etapas.includes('pagamento')) {
        linhas.push(`Pagamento: ${respostas.pago ? 'marcado como enviado pelo cliente' : 'AINDA NÃO MARCADO'}`)
      }
      if (etapas.includes('equipe')) {
        linhas.push(`Organograma: ${nomes > 0 ? `${nomes} ${nomes === 1 ? 'pessoa' : 'pessoas'}` : 'formulário vazio'}${arquivos(arquivosDe('equipe'))}`)
      }
      if (etapas.includes('portfolio')) {
        linhas.push(`Portfólio: ${servicos > 0 ? `${servicos} ${servicos === 1 ? 'serviço' : 'serviços'}` : 'formulário vazio'}${arquivos(arquivosDe('portfolio'))}`)
      }
      if (etapas.includes('kickoff')) {
        linhas.push(`Kickoff: ${janela ? `${janela.dia} · ${janela.periodo}` : 'janela não escolhida'}`)
      }
      if (respostas.observacao) linhas.push('', `Observação do cliente: ${respostas.observacao}`)
      linhas.push('', link.onboarding_id
        ? 'O onboarding deste cliente já estava aberto.'
        : vaiPromover
          ? 'As duas condições foram atendidas: o ganho e o onboarding saem automaticamente na sequência.'
          : etapas.includes('pagamento')
            ? 'O DEAL CONTINUA EM NEGOCIAÇÃO. Falta o que está marcado acima. O ganho só sai quando houver organograma entregue E pagamento marcado.'
            : 'O DEAL CONTINUA EM NEGOCIAÇÃO. Esta página não pede pagamento agora, e o ganho só sai quando houver organograma entregue E pagamento marcado.')
      await db.from('lead_atividades').insert({
        empresa_id: link.empresa_id, lead_id: link.lead_id, tipo: 'nota',
        descricao: linhas.join('\n'), created_by: link.created_by,
      })
    }

    const { data: salvo } = await db.from('onboarding_links').select('*').eq('id', link.id).single()
    const atual = await talvezPromover(salvo ?? link, respostas)
    return json({ ok: true, dados: paraATela(atual, await anexosDo(link.id)) })
  }

  return json({ error: 'acao_desconhecida' }, 400)
})
