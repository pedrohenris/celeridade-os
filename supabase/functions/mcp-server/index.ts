// mcp-server — Conector MCP do Celeridade OS (servidor remoto, transporte HTTP).
// Auth por chave de API (mcp_api_keys) OU token OAuth (mcp_oauth_tokens) → resolve UM empresa_id
// e, quando dá, TAMBÉM o usuário que está falando (necessário para os checks pessoais).
// BLINDAGEM: todo acesso a dados passa por um acessor 'db' (scopedDb) que FORÇA
// empresa_id em select/update/delete e injeta empresa_id em insert — isolamento
// multiempresa central, impossível de uma tool esquecer. JSON-RPC 2.0; verify_jwt=false.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, content-type, mcp-protocol-version',
}
const JSON_HEADERS = { ...CORS, 'Content-Type': 'application/json' }
const WWW_AUTH = 'Bearer resource_metadata="https://app.celeridadeos.com.br/.well-known/oauth-protected-resource"'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

async function sha256hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

const rpcOk = (id: unknown, result: unknown) => ({ jsonrpc: '2.0', id, result })
const rpcErr = (id: unknown, code: number, message: string) => ({ jsonrpc: '2.0', id, error: { code, message } })

// ---------- Acessor blindado por empresa ----------
// Toda query criada via db.from(tabela) já nasce filtrada por empresa_id.
// Tabelas SEM empresa_id (ex.: task_workspace) usam o sb cru — e só após validar a posse.
type DB = { from: (t: string) => any }
function scopedDb(sb: any, empresaId: string): DB {
  return {
    from(table: string) {
      return {
        select(cols?: string) { return sb.from(table).select(cols).eq('empresa_id', empresaId) },
        insert(rows: any) {
          const tagged = Array.isArray(rows)
            ? rows.map((r: any) => ({ ...r, empresa_id: empresaId }))
            : { ...rows, empresa_id: empresaId }
          return sb.from(table).insert(tagged)
        },
        update(vals: any) { return sb.from(table).update(vals).eq('empresa_id', empresaId) },
        delete() { return sb.from(table).delete().eq('empresa_id', empresaId) },
      }
    },
  }
}

// Resolve ids de profiles -> nome, TAMBÉM escopado por empresa (não vaza nome de outra empresa).
async function resolveNomes(db: DB, ids: any[]): Promise<Record<string, string>> {
  const uniq = [...new Set(ids.filter(Boolean))] as string[]
  if (!uniq.length) return {}
  const { data } = await db.from('profiles').select('id, nome').in('id', uniq)
  const map: Record<string, string> = {}
  for (const r of data ?? []) map[r.id as string] = r.nome as string
  return map
}

/**
 * Resolve o responsável informado como NOME para o id do profile.
 * O ChatGPT manda "Iago Larson Guimarães", não um uuid — e quem usa o conector
 * não tem por que saber uuid. Se já vier um uuid, passa direto.
 * Busca só dentro da empresa da chave, então não dá para atribuir lead a alguém
 * de outro cliente nem por engano nem de propósito.
 */
const EH_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
async function resolveResponsavel(db: DB, valor: string): Promise<string> {
  const v = valor.trim()
  if (EH_UUID.test(v)) return v
  const { data } = await db.from('profiles').select('id, nome').ilike('nome', `%${v}%`).limit(5)
  const achados = data ?? []
  if (!achados.length) throw new Error(`Nenhuma pessoa da empresa com nome parecido com "${v}".`)
  if (achados.length > 1) {
    const nomes = achados.map((p: any) => p.nome).join(', ')
    throw new Error(`"${v}" casou com mais de uma pessoa: ${nomes}. Seja mais específico.`)
  }
  return achados[0].id as string
}

/** Data de hoje em São Paulo. now() é UTC e depois das 21h já virou o dia seguinte. */
function hojeSP(): string {
  return new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10)
}

/** A pasta Checks da empresa. Cria como pessoal se ainda não existir. */
async function pastaChecks(db: DB, criar = false): Promise<string | null> {
  const { data } = await db.from('notas_pastas').select('id').eq('nome', 'Checks').maybeSingle()
  if (data) return data.id
  if (!criar) return null
  const { data: nova, error } = await db.from('notas_pastas')
    .insert({ nome: 'Checks', icone: 'nota', cor: '#2222FF', pessoal: true, ativo: true })
    .select('id').single()
  if (error) throw new Error(`Não consegui criar a pasta Checks: ${error.message}`)
  return nova.id
}

/** Blocos do BlockNote viram texto legível, que é o que o modelo precisa ler. */
function textoDeBlocos(blocos: any): string {
  if (!Array.isArray(blocos)) return ''
  return blocos.map((b: any) => {
    const t = (b?.content ?? []).map((c: any) => c?.text ?? '').join('')
    if (!t) return ''
    if (b.type === 'heading') return `\n## ${t}`
    if (String(b.type).endsWith('ListItem')) return `- ${t}`
    return t
  }).filter(Boolean).join('\n')
}

// ---------- Definição das tools ----------
type Ctx = { sb: ReturnType<typeof createClient>; db: DB; empresaId: string; userId: string | null }
type Tool = {
  name: string
  description: string
  inputSchema: Record<string, unknown>
  handler: (args: Record<string, any>, ctx: Ctx) => Promise<string>
}

const str = (desc: string) => ({ type: 'string', description: desc })
const num = (desc: string) => ({ type: 'number', description: desc })
const arr = (desc: string) => ({ type: 'array', items: { type: 'string' }, description: desc })
const schema = (props: Record<string, unknown>, required: string[] = []) => ({ type: 'object', properties: props, required })
const out = (data: unknown) => JSON.stringify(data, null, 2)

const TOOLS: Tool[] = [
  // ---------------- MEMÓRIA ----------------
  {
    name: 'memoria_buscar',
    description: 'Busca na Memória Organizacional (eventos: marcos, decisões, reuniões, etc.). Use para responder sobre o histórico e o contexto da empresa.',
    inputSchema: schema({ q: str('texto para buscar no título/descrição (opcional)'), tipo: str('filtrar por tipo de evento (opcional)'), limite: num('máximo de resultados (padrão 20)') }),
    handler: async (a, { db }) => {
      let q = db.from('eventos').select('id, titulo, descricao, tipo, event_date, impacto, cliente, valor, tags').order('event_date', { ascending: false }).limit(Math.min(a.limite ?? 20, 100))
      if (a.tipo) q = q.eq('tipo', a.tipo)
      if (a.q) q = q.or(`titulo.ilike.%${a.q}%,descricao.ilike.%${a.q}%`)
      const { data, error } = await q
      if (error) throw new Error(error.message)
      return out(data)
    },
  },
  {
    name: 'pessoas_buscar',
    description: 'Busca pessoas cadastradas (equipe, contatos de clientes, parceiros). O campo "cargo" é apenas o título/função da pessoa — NÃO use o cargo para inferir o que ela está fazendo (ex.: alguém com cargo "SDR" não está necessariamente prospectando). Para saber quem está prospectando/vendendo de fato, use prospeccao_resumo, crm_leads ou crm_deals.',
    inputSchema: schema({ q: str('nome, e-mail ou empresa (opcional)'), limite: num('máximo de resultados (padrão 20)') }),
    handler: async (a, { db }) => {
      let q = db.from('pessoas').select('id, nome, cargo, tipo, categoria, email, telefone, empresa, notas').limit(Math.min(a.limite ?? 20, 100))
      if (a.q) q = q.or(`nome.ilike.%${a.q}%,email.ilike.%${a.q}%,empresa.ilike.%${a.q}%`)
      const { data, error } = await q
      if (error) throw new Error(error.message)
      return out(data)
    },
  },
  {
    name: 'memoria_registrar',
    description: 'Registra um novo evento na Memória Organizacional (marco, decisão, reunião, etc.). Use quando o usuário pedir para guardar/registrar algo importante.',
    inputSchema: schema({ titulo: str('título do evento'), descricao: str('descrição/detalhes (opcional)'), tipo: str("tipo: marco, decisao, reuniao, etc. (padrão 'marco')") }, ['titulo']),
    handler: async (a, { db }) => {
      const { data, error } = await db.from('eventos').insert({ titulo: a.titulo, descricao: a.descricao ?? null, tipo: a.tipo ?? 'marco', event_date: new Date().toISOString() }).select('id, titulo, tipo, event_date').single()
      if (error) throw new Error(error.message)
      return out({ ok: true, evento: data })
    },
  },

  // ---------------- CRM / VENDAS ----------------
  {
    name: 'crm_leads',
    description: 'Lista/busca leads do CRM (pipeline comercial). Cada lead traz o campo "responsavel" (dono/quem trabalha o lead) quando houver. NUNCA atribua um lead a alguém sem esse campo; se "responsavel" for null, considere o lead sem responsável. IMPORTANTE: a verdade sobre o estágio está em leads.status, nunca em deals.status — o registro do negócio fica "aberto" para sempre porque ninguém volta para fechá-lo.',
    inputSchema: schema({ q: str('nome, empresa ou e-mail (opcional)'), status: str('novo, contato, proposta, negociacao, fechado, perdido, congelado, lixeira (opcional)'), limite: num('máximo de resultados (padrão 30)') }),
    handler: async (a, { db }) => {
      let q = db.from('leads').select('id, nome, empresa, email, telefone, origem, status, temperatura, owner_id, responsavel, created_at').order('created_at', { ascending: false }).limit(Math.min(a.limite ?? 30, 100))
      if (a.status) q = q.eq('status', a.status)
      if (a.q) q = q.or(`nome.ilike.%${a.q}%,empresa.ilike.%${a.q}%,email.ilike.%${a.q}%`)
      const { data, error } = await q
      if (error) throw new Error(error.message)
      const nomes = await resolveNomes(db, (data ?? []).flatMap((l: any) => [l.owner_id, l.responsavel]))
      return out((data ?? []).map((l: any) => ({ id: l.id, nome: l.nome, empresa: l.empresa, email: l.email, telefone: l.telefone, origem: l.origem, status: l.status, temperatura: l.temperatura, created_at: l.created_at, responsavel: nomes[l.owner_id] ?? nomes[l.responsavel] ?? null })))
    },
  },
  {
    name: 'crm_deals',
    description: 'Lista negociações (deals) — valores do funil. ATENÇÃO: deals.status fica "aberto" indefinidamente e NÃO indica se o negócio está vivo. Para saber o que está de pé, cruze com crm_leads e use leads.status.',
    inputSchema: schema({ status: str('filtrar por status, ex: ganho, perdido, aberto (opcional)'), limite: num('máximo de resultados (padrão 30)') }),
    handler: async (a, { db }) => {
      let q = db.from('deals').select('id, titulo, valor, status, produto, data_fechamento, created_at').order('created_at', { ascending: false }).limit(Math.min(a.limite ?? 30, 100))
      if (a.status) q = q.eq('status', a.status)
      const { data, error } = await q
      if (error) throw new Error(error.message)
      return out(data)
    },
  },
  {
    name: 'prospeccao_resumo',
    description: 'Resumo da PROSPECÇÃO (topo de funil — base de prospects fria). Retorna o total e a contagem POR RESPONSÁVEL e por status. Use isto para responder "quem está prospectando" e "quanto cada um prospectou" com números REAIS — nunca deduza pelo cargo das pessoas.',
    inputSchema: schema({}),
    handler: async (_a, { db }) => {
      const { data, error } = await db.from('prospects').select('owner_id, status').limit(5000)
      if (error) throw new Error(error.message)
      const rows = data ?? []
      const nomes = await resolveNomes(db, rows.map((r: any) => r.owner_id))
      const porResp: Record<string, number> = {}, porStatus: Record<string, number> = {}
      for (const r of rows as any[]) {
        const nome = r.owner_id ? (nomes[r.owner_id] ?? 'Desconhecido') : 'Sem responsável'
        porResp[nome] = (porResp[nome] ?? 0) + 1
        const st = r.status ?? 'sem status'; porStatus[st] = (porStatus[st] ?? 0) + 1
      }
      const ord = (o: Record<string, number>) => Object.entries(o).map(([nome, qtd]) => ({ nome, qtd })).sort((x, y) => y.qtd - x.qtd)
      return out({ total: rows.length, por_responsavel: ord(porResp), por_status: ord(porStatus) })
    },
  },
  {
    name: 'prospeccao_listar',
    description: 'Lista prospects (prospecção fria — topo de funil), com o campo "responsavel" (quem prospectou) quando houver. Para um panorama de quem prospecta e quanto, prefira prospeccao_resumo.',
    inputSchema: schema({ q: str('nome, empresa ou cargo (opcional)'), status: str('filtrar por status (opcional)'), limite: num('máximo de resultados (padrão 30)') }),
    handler: async (a, { db }) => {
      let q = db.from('prospects').select('id, nome, empresa, cargo, segmento, status, origem, owner_id, created_at').order('created_at', { ascending: false }).limit(Math.min(a.limite ?? 30, 100))
      if (a.status) q = q.eq('status', a.status)
      if (a.q) q = q.or(`nome.ilike.%${a.q}%,empresa.ilike.%${a.q}%,cargo.ilike.%${a.q}%`)
      const { data, error } = await q
      if (error) throw new Error(error.message)
      const nomes = await resolveNomes(db, (data ?? []).map((p: any) => p.owner_id))
      return out((data ?? []).map((p: any) => ({ id: p.id, nome: p.nome, empresa: p.empresa, cargo: p.cargo, segmento: p.segmento, status: p.status, origem: p.origem, created_at: p.created_at, responsavel: p.owner_id ? (nomes[p.owner_id] ?? null) : null })))
    },
  },
  {
    name: 'lead_criar',
    description: 'Cria um novo lead no CRM.',
    inputSchema: schema({ nome: str('nome do contato/lead'), empresa: str('empresa do lead (opcional)'), email: str('e-mail (opcional)'), telefone: str('telefone/WhatsApp (opcional)'), origem: str('origem do lead, ex: indicação, site (opcional)') }, ['nome']),
    handler: async (a, { db }) => {
      const { data, error } = await db.from('leads').insert({ nome: a.nome, empresa: a.empresa ?? null, email: a.email ?? null, telefone: a.telefone ?? null, origem: a.origem ?? 'mcp', status: 'novo' }).select('id, nome, empresa, status').single()
      if (error) throw new Error(error.message)
      return out({ ok: true, lead: data })
    },
  },
  {
    name: 'lead_atualizar',
    description: 'Atualiza um ou vários leads existentes: responsável, status, temperatura e dados de contato. Aceita lista de ids para atribuir em lote (ex.: passar o mesmo responsável para 24 leads de uma vez). O responsável pode ser informado pelo NOME da pessoa, não precisa ser id. Só altera lead da própria empresa. Para descobrir os ids, use crm_leads antes.',
    inputSchema: schema({
      lead_ids: arr('ids dos leads a atualizar. Um ou vários.'),
      responsavel: str('nome ou id de quem passa a ser o dono do lead (opcional)'),
      status: str('novo, contato, proposta, negociacao, fechado, perdido, congelado, lixeira (opcional)'),
      temperatura: str('frio, morno, quente (opcional)'),
      nome: str('novo nome do contato (opcional)'),
      empresa: str('nova empresa do lead (opcional)'),
      email: str('novo e-mail (opcional)'),
      telefone: str('novo telefone/WhatsApp (opcional)'),
    }, ['lead_ids']),
    handler: async (a, { db }) => {
      const ids: string[] = Array.isArray(a.lead_ids) ? a.lead_ids : [a.lead_ids]
      if (!ids.length) throw new Error('Informe pelo menos um lead_id.')

      const vals: Record<string, unknown> = {}
      if (a.responsavel !== undefined) vals.owner_id = await resolveResponsavel(db, String(a.responsavel))
      for (const campo of ['status', 'temperatura', 'nome', 'empresa', 'email', 'telefone'] as const) {
        if (a[campo] !== undefined) vals[campo] = a[campo]
      }
      if (!Object.keys(vals).length) throw new Error('Informe ao menos um campo para atualizar.')

      // O db já prende empresa_id no update, então id de outra empresa
      // simplesmente não casa e volta como não encontrado.
      const { data, error } = await db.from('leads').update(vals).in('id', ids)
        .select('id, nome, empresa, status, temperatura, owner_id')
      if (error) throw new Error(error.message)

      const atualizados = data ?? []
      const nomes = await resolveNomes(db, atualizados.map((l: any) => l.owner_id))
      const naoEncontrados = ids.filter((id) => !atualizados.some((l: any) => l.id === id))
      return out({
        ok: true,
        atualizados: atualizados.length,
        nao_encontrados: naoEncontrados.length ? naoEncontrados : undefined,
        leads: atualizados.map((l: any) => ({
          id: l.id, nome: l.nome, empresa: l.empresa, status: l.status,
          temperatura: l.temperatura, responsavel: l.owner_id ? (nomes[l.owner_id] ?? null) : null,
        })),
      })
    },
  },

  // ---------------- TAREFAS / PROJETOS ----------------
  {
    name: 'tarefas_listar',
    description: 'Lista tarefas. Filtre por status, projeto ou responsável. O campo "responsavel" vem resolvido pelo nome.',
    inputSchema: schema({ status: str('backlog, pendente, fazendo, bloqueado, revisao, concluido (opcional)'), projeto_id: str('id do projeto (opcional)'), limite: num('máximo de resultados (padrão 30)') }),
    handler: async (a, { db }) => {
      let q = db.from('tasks').select('id, titulo, status, prioridade, data_vencimento, projeto_id, responsavel').order('data_vencimento', { ascending: true, nullsFirst: false }).limit(Math.min(a.limite ?? 30, 100))
      if (a.status) q = q.eq('status', a.status)
      if (a.projeto_id) q = q.eq('projeto_id', a.projeto_id)
      const { data, error } = await q
      if (error) throw new Error(error.message)
      const nomes = await resolveNomes(db, (data ?? []).map((t: any) => t.responsavel))
      return out((data ?? []).map((t: any) => ({ ...t, responsavel: t.responsavel ? (nomes[t.responsavel] ?? null) : null })))
    },
  },
  {
    name: 'tarefa_obter',
    description: 'Obtém uma tarefa específica com o conteúdo da página (corpo de blocos).',
    inputSchema: schema({ id: str('id da tarefa') }, ['id']),
    handler: async (a, { sb, db }) => {
      const { data: task, error } = await db.from('tasks').select('id, titulo, descricao, status, prioridade, data_vencimento, projeto_id, responsavel').eq('id', a.id).maybeSingle()
      if (error) throw new Error(error.message)
      if (!task) throw new Error('Tarefa não encontrada')
      const nomes = await resolveNomes(db, [(task as any).responsavel])
      // task_workspace é 1:1 com a task; a posse já foi validada acima (task escopada por empresa).
      const { data: ws } = await sb.from('task_workspace').select('pagina_json').eq('task_id', a.id).maybeSingle()
      return out({ ...task, responsavel: (task as any).responsavel ? (nomes[(task as any).responsavel] ?? null) : null, pagina: ws?.pagina_json ?? null })
    },
  },
  {
    name: 'projetos_listar',
    description: 'Lista os projetos da empresa.',
    inputSchema: schema({ incluir_arquivados: { type: 'boolean', description: 'padrão false' } }),
    handler: async (a, { db }) => {
      let q = db.from('projetos').select('id, nome, cliente, status, data_inicio, data_fim, arquivado').order('created_at', { ascending: false })
      if (!a.incluir_arquivados) q = q.eq('arquivado', false)
      const { data, error } = await q
      if (error) throw new Error(error.message)
      return out(data)
    },
  },
  {
    name: 'tarefa_criar',
    description: 'Cria uma nova tarefa. Opcionalmente vincula a um projeto.',
    inputSchema: schema({ titulo: str('título da tarefa'), descricao: str('descrição (opcional)'), projeto_id: str('id do projeto (opcional)'), prioridade: str('baixa, media, alta, urgente (padrão media)'), data_vencimento: str('data YYYY-MM-DD (opcional)') }, ['titulo']),
    handler: async (a, { db }) => {
      const { data, error } = await db.from('tasks').insert({ titulo: a.titulo, descricao: a.descricao ?? null, projeto_id: a.projeto_id ?? null, prioridade: a.prioridade ?? 'media', status: 'backlog', data_vencimento: a.data_vencimento ?? null }).select('id, titulo, status, prioridade, projeto_id').single()
      if (error) throw new Error(error.message)
      return out({ ok: true, tarefa: data })
    },
  },

  // ---------------- FINANCEIRO ----------------
  {
    name: 'financeiro_resumo',
    description: 'Resumo financeiro do mês atual: entradas, saídas e saldo (a partir das movimentações).',
    inputSchema: schema({ desde: str('data inicial YYYY-MM-DD (opcional; padrão início do mês)') }),
    handler: async (a, { db }) => {
      const now = new Date()
      const desde = a.desde ?? new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10)
      const { data, error } = await db.from('movimentacoes').select('tipo, valor, data').gte('data', desde)
      if (error) throw new Error(error.message)
      let entradas = 0, saidas = 0
      for (const m of data ?? []) { const v = Number(m.valor) || 0; if (m.tipo === 'entrada') entradas += v; else if (m.tipo === 'saida') saidas += v }
      return out({ desde, entradas, saidas, saldo: entradas - saidas, movimentacoes: (data ?? []).length })
    },
  },
  {
    name: 'metas_listar',
    description: 'Lista as metas ativas da empresa (com valor-meta e período).',
    inputSchema: schema({}),
    handler: async (_a, { db }) => {
      const { data, error } = await db.from('metas').select('id, titulo, metrica, valor_meta, valor_atual_manual, unidade, periodo_inicio, periodo_fim').eq('ativo', true).order('created_at', { ascending: false })
      if (error) throw new Error(error.message)
      return out(data)
    },
  },

  // ---------------- CHECK-IN / CHECK-OUT ----------------
  // A pasta Checks é pessoal: cada pessoa só enxerga os próprios registros.
  // Por isso `criado_por` é obrigatório — nota sem dono não aparece para
  // ninguém e some em silêncio, em vez de dar erro.
  {
    name: 'checks_ultimo',
    description: 'Lê o último check-in ou check-out de quem está falando, com o conteúdo. Use SEMPRE antes de registrar um novo: o valor do ritual está em confrontar o que foi prometido com o que aconteceu, e sem o anterior não há o que confrontar.',
    inputSchema: schema({ tipo: str("'check-in' ou 'check-out'"), antes_de_hoje: { type: 'boolean', description: 'ignorar o de hoje (padrão true)' } }, ['tipo']),
    handler: async (a, { db, userId }) => {
      if (!userId) throw new Error('Não consegui identificar o usuário desta conexão. Reconecte pelo login do cwide.')
      const pasta = await pastaChecks(db)
      if (!pasta) return out({ aviso: 'Nenhum check registrado ainda.' })
      let q = db.from('notas').select('titulo, data_ref, pagina_json')
        .eq('pasta_id', pasta).eq('criado_por', userId).contains('tags', [a.tipo])
        .order('data_ref', { ascending: false }).limit(1)
      if (a.antes_de_hoje !== false) q = q.lt('data_ref', hojeSP())
      const { data, error } = await q
      if (error) throw new Error(error.message)
      if (!data?.length) return out({ aviso: `Nenhum ${a.tipo} anterior encontrado.` })
      return out({ titulo: data[0].titulo, data: data[0].data_ref, conteudo: textoDeBlocos(data[0].pagina_json) })
    },
  },
  {
    name: 'check_registrar',
    description: 'Grava o check-in ou check-out de HOJE na pasta Checks. Um por dia: se já existir, ATUALIZA em vez de criar um segundo, porque dois checks do mesmo dia destroem a série histórica. Envie as seções em texto simples e a ferramenta monta a página. No check-in use as seções: Ontem, Ficou de ontem, Hoje (com marcaveis=true), A coisa do dia, Atenção. No check-out use: Feito hoje, Não saiu, Amanhã (itens), Para lembrar.',
    inputSchema: schema({
      tipo: str("'check-in' ou 'check-out'"),
      secoes: {
        type: 'array',
        description: 'Seções na ordem em que devem aparecer na página',
        items: schema({
          titulo: str('título da seção'),
          texto: str('parágrafo (use isto OU itens)'),
          itens: { type: 'array', items: { type: 'string' }, description: 'lista de itens' },
          marcaveis: { type: 'boolean', description: 'os itens viram caixas de marcar' },
        }, ['titulo']),
      },
    }, ['tipo', 'secoes']),
    handler: async (a, { db, userId }) => {
      if (!userId) throw new Error('Não consegui identificar o usuário desta conexão. Reconecte pelo login do cwide.')
      if (a.tipo !== 'check-in' && a.tipo !== 'check-out') throw new Error("tipo deve ser 'check-in' ou 'check-out'")
      const pasta = await pastaChecks(db, true)
      const data = hojeSP()
      const blocos: unknown[] = []
      let n = 0
      const bloco = (type: string, texto: string, extra: Record<string, unknown> = {}) => ({
        id: `b${++n}`,
        type,
        props: { textColor: 'default', textAlignment: 'left', backgroundColor: 'default', ...extra },
        content: texto ? [{ type: 'text', text: texto, styles: {} }] : [],
        children: [],
      })
      for (const sec of a.secoes ?? []) {
        blocos.push(bloco('heading', String(sec.titulo), { level: 2 }))
        if (sec.texto) blocos.push(bloco('paragraph', String(sec.texto)))
        for (const it of sec.itens ?? []) {
          blocos.push(sec.marcaveis ? bloco('checkListItem', String(it), { checked: false }) : bloco('bulletListItem', String(it)))
        }
      }
      const titulo = `${a.tipo === 'check-in' ? 'Check-in' : 'Check-out'} / ${data.split('-').reverse().join('-')}`
      const { data: existente } = await db.from('notas').select('id')
        .eq('pasta_id', pasta).eq('criado_por', userId).eq('data_ref', data)
        .contains('tags', [a.tipo]).maybeSingle()
      if (existente) {
        const { error } = await db.from('notas').update({ pagina_json: blocos, titulo, updated_at: new Date().toISOString() }).eq('id', existente.id)
        if (error) throw new Error(error.message)
        return out({ ok: true, acao: 'atualizado', titulo, secoes: (a.secoes ?? []).length })
      }
      const { error } = await db.from('notas').insert({
        pasta_id: pasta, criado_por: userId, tipo: 'nota', icone: 'nota',
        titulo, data_ref: data, tags: [a.tipo], status: 'publicado', pagina_json: blocos,
      })
      if (error) throw new Error(error.message)
      return out({ ok: true, acao: 'criado', titulo, secoes: (a.secoes ?? []).length })
    },
  },
]

// ---------- Ferramentas por plano ----------
// O menu do app já é filtrado por plano (PLANO_MODULOS em RoleRoute.jsx), mas o
// MCP é outra porta: sem isto, um cliente do plano ND teria financeiro_resumo e
// metas_listar disponíveis no ChatGPT dele mesmo sem Financeiro e Metas no menu.
// Não vaza dado de outra empresa — o scopedDb garante isso — mas é módulo que
// ele não comprou entrando pela lateral.
//
// Plano AUSENTE deste mapa = todas as ferramentas (comportamento de antes).
const PLANO_TOOLS: Record<string, string[]> = {
  // Plano ND — espelha os módulos liberados no app: Dashboard, Tarefas,
  // Calendário, CRM, Prospecção, Projetos, Notas e Memória.
  // Fica de fora: financeiro_resumo e metas_listar.
  nd: [
    'memoria_buscar', 'memoria_registrar', 'pessoas_buscar',
    'crm_leads', 'crm_deals', 'lead_criar', 'lead_atualizar',
    'prospeccao_resumo', 'prospeccao_listar',
    'tarefas_listar', 'tarefa_obter', 'tarefa_criar', 'projetos_listar',
    'checks_ultimo', 'check_registrar',
  ],
}

// ---------- Servidor ----------
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method === 'GET') return new Response(JSON.stringify({ name: 'Celeridade OS MCP', status: 'ok', transport: 'http' }), { headers: JSON_HEADERS })
  if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405, headers: CORS })

  const sb = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } })
  const raw = req.headers.get('authorization') ?? ''
  const key = raw.replace(/^Bearer\s+/i, '').trim()
  const unauth = (msg: string) => new Response(JSON.stringify(rpcErr(null, -32001, msg)), { status: 401, headers: { ...JSON_HEADERS, 'WWW-Authenticate': WWW_AUTH } })
  if (!key) return unauth('Autenticação necessária')

  const hash = await sha256hex(key)
  let empresaId: string | null = null
  // Quem está falando. Sem isto o check pessoal nasce órfão e some da pasta.
  let userId: string | null = null
  const { data: keyRow } = await sb.from('mcp_api_keys').select('empresa_id, criado_por').eq('key_hash', hash).eq('ativo', true).maybeSingle()
  if (keyRow) {
    empresaId = keyRow.empresa_id as string
    // Chave de API não carrega sessão: o dono é quem criou a chave.
    userId = (keyRow.criado_por as string) ?? null
    sb.from('mcp_api_keys').update({ ultimo_uso: new Date().toISOString() }).eq('key_hash', hash).then(() => {})
  } else {
    const { data: tok } = await sb.from('mcp_oauth_tokens').select('empresa_id, user_id, expires_at').eq('access_token_hash', hash).eq('revoked', false).maybeSingle()
    if (tok && new Date(tok.expires_at as string) > new Date()) {
      empresaId = tok.empresa_id as string
      userId = (tok.user_id as string) ?? null
    }
  }
  if (!empresaId) return unauth('Token inválido ou expirado')
  const ctx: Ctx = { sb, db: scopedDb(sb, empresaId), empresaId, userId }

  // O que esta empresa comprou decide quais tools existem para ela.
  const { data: emp } = await sb.from('empresas').select('plano').eq('id', empresaId).maybeSingle()
  const doPlano = emp?.plano ? PLANO_TOOLS[emp.plano as string] : null
  const TOOLS_VISIVEIS = doPlano ? TOOLS.filter((t) => doPlano.includes(t.name)) : TOOLS

  let body: any
  try { body = await req.json() } catch { return new Response(JSON.stringify(rpcErr(null, -32700, 'JSON inválido')), { status: 400, headers: JSON_HEADERS }) }

  async function handleOne(msg: any) {
    const { id, method, params } = msg ?? {}
    if (method === 'initialize') return rpcOk(id, { protocolVersion: params?.protocolVersion ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'Celeridade OS', version: '1.1.0' } })
    if (typeof method === 'string' && method.startsWith('notifications/')) return null
    if (method === 'ping') return rpcOk(id, {})
    if (method === 'tools/list') return rpcOk(id, { tools: TOOLS_VISIVEIS.map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema })) })
    if (method === 'tools/call') {
      const tool = TOOLS_VISIVEIS.find((t) => t.name === params?.name)
      if (!tool) {
        // Existe mas está fora do plano: dizer isso é melhor que "não encontrada",
        // senão o modelo fica tentando de novo achando que errou o nome.
        const foraDoPlano = TOOLS.some((t) => t.name === params?.name)
        return rpcErr(id, -32602, foraDoPlano
          ? `A ferramenta "${params?.name}" não está incluída no plano desta empresa.`
          : `Tool não encontrada: ${params?.name}`)
      }
      try {
        const text = await tool.handler(params?.arguments ?? {}, ctx)
        return rpcOk(id, { content: [{ type: 'text', text }] })
      } catch (e) {
        return rpcOk(id, { content: [{ type: 'text', text: `Erro: ${(e as Error).message}` }], isError: true })
      }
    }
    return rpcErr(id, -32601, `Método não suportado: ${method}`)
  }

  if (Array.isArray(body)) {
    const results = (await Promise.all(body.map(handleOne))).filter((r) => r !== null)
    if (results.length === 0) return new Response(null, { status: 202, headers: CORS })
    return new Response(JSON.stringify(results), { headers: JSON_HEADERS })
  }
  const result = await handleOne(body)
  if (result === null) return new Response(null, { status: 202, headers: CORS })
  return new Response(JSON.stringify(result), { headers: JSON_HEADERS })
})
