/**
 * eventoTipos.js
 * Configuração centralizada dos tipos de eventos da Memória.
 * Cada tipo tem: label, emoji, categoria, cor e campos extras opcionais.
 */

export const TIPOS_EVENTO = {
  // ── IA & PROJETOS ─────────────────────────────────────────────
  sessao_ia:         { label: 'Sessão com IA',     emoji: '🤖', cat: 'ia',  cor: '#6366F1' },
  projeto_pausado:   { label: 'Projeto pausado',   emoji: '⏸️', cat: 'ia',  cor: '#E6B800', extras: ['proximo_passo'] },
  duvida_aberta:     { label: 'Dúvida em aberto',  emoji: '❓', cat: 'ia',  cor: '#EC4899' },
  experimento:       { label: 'Experimento',       emoji: '🧪', cat: 'ia',  cor: '#06B6D4' },

  // ── OPERACIONAIS ─────────────────────────────────────────────
  reuniao:           { label: 'Reunião',           emoji: '🤝', cat: 'op',  cor: '#2222FF' },
  decisao:           { label: 'Decisão',           emoji: '🎯', cat: 'op',  cor: '#E6B800' },
  aprendizado:       { label: 'Aprendizado',       emoji: '💡', cat: 'op',  cor: '#EAB308' },
  marco:             { label: 'Marco',             emoji: '🚩', cat: 'op',  cor: '#8B5CF6' },
  problema:          { label: 'Problema',          emoji: '⚠️', cat: 'op',  cor: '#EF4444' },
  vitoria:           { label: 'Vitória',           emoji: '🏆', cat: 'op',  cor: '#10B981' },
  ideia:             { label: 'Ideia',             emoji: '💭', cat: 'op',  cor: '#06B6D4' },

  // ── COMERCIAIS ───────────────────────────────────────────────
  venda_ganha:       { label: 'Venda ganha',       emoji: '💰', cat: 'com', cor: '#10B981', extras: ['valor', 'cliente'] },
  venda_perdida:     { label: 'Venda perdida',     emoji: '📉', cat: 'com', cor: '#EF4444', extras: ['valor', 'cliente'] },
  lead_qualificado:  { label: 'Lead qualificado',  emoji: '🎯', cat: 'com', cor: '#2222FF', extras: ['cliente'] },
  cliente_perdido:   { label: 'Cliente perdido',   emoji: '😞', cat: 'com', cor: '#E6B800', extras: ['cliente'] },
  contrato_fechado:  { label: 'Contrato fechado',  emoji: '📝', cat: 'com', cor: '#10B981', extras: ['valor', 'cliente'] },

  // ── PESSOAS ──────────────────────────────────────────────────
  contratacao:       { label: 'Contratação',       emoji: '🎉', cat: 'pes', cor: '#10B981' },
  demissao:          { label: 'Demissão',          emoji: '👋', cat: 'pes', cor: '#EF4444' },
  promocao:          { label: 'Promoção',          emoji: '⬆️', cat: 'pes', cor: '#8B5CF6' },
  saida_voluntaria:  { label: 'Saída voluntária',  emoji: '🚪', cat: 'pes', cor: '#E6B800' },
  feedback:          { label: 'Feedback',          emoji: '💬', cat: 'pes', cor: '#06B6D4' },

  // ── CONCORRENTES ─────────────────────────────────────────────
  conc_novo:          { label: 'Novo concorrente identificado',   emoji: '🏴‍☠️', cat: 'conc', cor: '#F97316', extras: ['concorrente'] },
  conc_ganhou:        { label: 'Concorrente ganhou lead nosso',   emoji: '😤',  cat: 'conc', cor: '#EF4444', extras: ['concorrente', 'cliente', 'valor'] },
  conc_perdeu:        { label: 'Concorrente perdeu cliente',      emoji: '😏',  cat: 'conc', cor: '#10B981', extras: ['concorrente', 'cliente'] },
  conc_novo_servico:  { label: 'Concorrente lançou serviço',      emoji: '📦',  cat: 'conc', cor: '#F97316', extras: ['concorrente'] },
  conc_mudanca_preco: { label: 'Mudança de preço do concorrente', emoji: '💲',  cat: 'conc', cor: '#E6B800', extras: ['concorrente', 'valor'] },
  conc_analise:       { label: 'Análise competitiva',             emoji: '🔍',  cat: 'conc', cor: '#6366F1', extras: ['concorrente'] },
  nos_ganhamos:       { label: 'Ganhamos do concorrente',         emoji: '🏆',  cat: 'conc', cor: '#10B981', extras: ['concorrente', 'cliente', 'valor'] },
  nos_perdemos:       { label: 'Perdemos pro concorrente',        emoji: '📉',  cat: 'conc', cor: '#EF4444', extras: ['concorrente', 'cliente', 'valor'] },

  // ── LEGADO (mantém compat com dados antigos) ────────────────
  venda:             { label: 'Venda',             emoji: '📈', cat: 'com', cor: '#10B981' },
  erro:              { label: 'Erro',              emoji: '🔴', cat: 'op',  cor: '#EF4444' },
  resultado:         { label: 'Resultado',         emoji: '✅', cat: 'op',  cor: '#10B981' },
  outro:             { label: 'Outro',             emoji: '📌', cat: 'op',  cor: '#94A3B8' },
}

export const CATEGORIAS = {
  ia:   { label: 'IA & Projetos',  cor: '#6366F1', emoji: '🤖' },
  op:   { label: 'Operacional',    cor: '#2222FF', emoji: '⚙️' },
  com:  { label: 'Comercial',      cor: '#10B981', emoji: '💼' },
  pes:  { label: 'Pessoas',        cor: '#8B5CF6', emoji: '👥' },
  conc: { label: 'Concorrentes',  cor: '#F97316', emoji: '🏴‍☠️' },
}

export const IMPACTOS = {
  positivo: { label: 'Positivo', emoji: '🟢', cor: '#10B981' },
  neutro:   { label: 'Neutro',   emoji: '⚪', cor: '#94A3B8' },
  negativo: { label: 'Negativo', emoji: '🔴', cor: '#EF4444' },
}

export function tipoConfig(tipo) {
  return TIPOS_EVENTO[tipo] ?? TIPOS_EVENTO.outro
}

export function tiposPorCategoria(cat) {
  return Object.entries(TIPOS_EVENTO)
    .filter(([_, v]) => v.cat === cat)
    .map(([key, v]) => ({ key, ...v }))
}

// ─── Categorias de PESSOA ────────────────────────────────────────────────────

export const CATEGORIAS_PESSOA = {
  interno:    { label: 'Interno',     emoji: '👔', cor: '#2222FF', desc: 'Time da AI Start' },
  lead:       { label: 'Lead',        emoji: '🎯', cor: '#E6B800', desc: 'Em processo comercial' },
  cliente:    { label: 'Cliente',     emoji: '💎', cor: '#10B981', desc: 'Contratou um serviço' },
  parceiro:   { label: 'Parceiro',    emoji: '🤝', cor: '#8B5CF6', desc: 'Parceria estratégica' },
  mentor:     { label: 'Mentor',      emoji: '🧙', cor: '#EC4899', desc: 'Conselheiro ou advisor' },
  fornecedor: { label: 'Fornecedor',  emoji: '📦', cor: '#06B6D4', desc: 'Vendor / prestador' },
  outro:      { label: 'Outro',       emoji: '👤', cor: '#94A3B8', desc: 'Contato em geral' },
}

export function categoriaPessoaConfig(cat) {
  return CATEGORIAS_PESSOA[cat] ?? CATEGORIAS_PESSOA.outro
}
