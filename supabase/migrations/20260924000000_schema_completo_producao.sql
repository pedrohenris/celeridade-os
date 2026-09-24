-- ══════════════════════════════════════════════════════════
-- Esquema completo do Celeridade OS (projeto ERP AI Start)
-- Gerado a partir do banco de produção em 24/09/2026 15:20.
-- Cobre os schemas public e private, mais a lista de agendamentos.
-- Regerado por private.exportar_schema().
-- ══════════════════════════════════════════════════════════

-- ── Extensões ──
create extension if not exists hypopg with schema extensions;
create extension if not exists index_advisor with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema public;
create extension if not exists pg_stat_statements with schema extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists supabase_vault with schema vault;
create extension if not exists "uuid-ossp" with schema extensions;


-- ══════ SCHEMA PUBLIC ══════
create schema if not exists public;

-- ── Tipos ──

-- ── Sequências ──
create sequence if not exists public.mcp_chamadas_id_seq;

-- ── Tabelas ──

create table if not exists public.academy_executive_leads (
  id uuid default gen_random_uuid() not null,
  nome text,
  whatsapp text,
  profissao text,
  empresa text,
  como_conheceu text,
  status text default 'novo'::text,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.app_erros (
  id uuid default gen_random_uuid() not null,
  empresa_id uuid,
  user_id uuid,
  tipo text default 'render'::text not null,
  rota text,
  mensagem text not null,
  stack text,
  user_agent text,
  versao text,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.automacoes (
  id uuid default gen_random_uuid() not null,
  nome text not null,
  gatilho text default 'lead_status_change'::text not null,
  condicao jsonb default '{}'::jsonb,
  acao text not null,
  acao_config jsonb default '{}'::jsonb,
  ativo boolean default true,
  criado_por uuid,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.blog_authors (
  id uuid default gen_random_uuid() not null,
  name text not null,
  slug text not null,
  role text,
  bio text,
  credentials text,
  avatar_url text,
  social jsonb default '[]'::jsonb,
  is_guest boolean default false,
  created_at timestamp with time zone default now()
);

create table if not exists public.blog_categories (
  id uuid default gen_random_uuid() not null,
  name text not null,
  slug text not null,
  description text,
  color text default '#2222FF'::text,
  created_at timestamp with time zone default now()
);

create table if not exists public.blog_posts (
  id uuid default gen_random_uuid() not null,
  slug text not null,
  title text not null,
  subtitle text,
  excerpt text,
  content text not null,
  cover_image_url text,
  author_id uuid,
  category_id uuid,
  tags text[] default '{}'::text[],
  tldr text[] default '{}'::text[],
  faq jsonb default '[]'::jsonb,
  sources jsonb default '[]'::jsonb,
  seo_title text,
  seo_description text,
  canonical_url text,
  og_image_url text,
  status text default 'draft'::text,
  published_at timestamp with time zone,
  reading_time_min integer,
  featured boolean default false,
  view_count integer default 0,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

create table if not exists public.blog_subscribers (
  id uuid default gen_random_uuid() not null,
  email text not null,
  source text default 'blog'::text,
  created_at timestamp with time zone default now()
);

create table if not exists public.cadencia_passos (
  id uuid default gen_random_uuid() not null,
  cadencia_id uuid not null,
  ordem integer default 0,
  dia_offset integer default 0,
  canal text default 'whatsapp'::text,
  titulo text not null,
  mensagem text,
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.cadencias (
  id uuid default gen_random_uuid() not null,
  nome text not null,
  descricao text,
  ativo boolean default true,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.canais_aquisicao (
  id uuid default gen_random_uuid() not null,
  empresa_id uuid default current_empresa_id() not null,
  nome text not null,
  emoji text default '📡'::text,
  cor text default '#2222FF'::text,
  descricao text,
  playbook text,
  meta_conversas_mes integer,
  custo_mensal numeric default 0,
  ativo boolean default true,
  ordem integer default 0,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

create table if not exists public.canais_estrategia (
  id uuid default gen_random_uuid() not null,
  empresa_id uuid default current_empresa_id() not null,
  canal text not null,
  nome text not null,
  cor text,
  status text default 'ativo'::text,
  objetivo text,
  publico_alvo text,
  cadencia text,
  kpis_alvo text,
  responsavel text,
  notas text,
  ordem integer default 0,
  updated_at timestamp with time zone default now()
);

create table if not exists public.candidatos (
  id uuid default gen_random_uuid() not null,
  vaga_id uuid,
  nome text not null,
  email text,
  telefone text,
  etapa text default 'triagem'::text not null,
  origem text,
  notas text,
  cv_url text,
  empresa_id uuid default current_empresa_id() not null,
  created_at timestamp with time zone default now()
);

create table if not exists public.cargos (
  id uuid default gen_random_uuid() not null,
  nome text not null,
  setor_id uuid,
  nivel text,
  faixa_min numeric,
  faixa_max numeric,
  descricao text,
  competencias jsonb,
  proximo_cargo_id uuid,
  empresa_id uuid default current_empresa_id() not null,
  created_at timestamp with time zone default now()
);

create table if not exists public.colaborador_ausencias (
  id uuid default gen_random_uuid() not null,
  colaborador_id uuid not null,
  tipo text default 'ferias'::text not null,
  inicio date not null,
  fim date,
  status text default 'solicitado'::text not null,
  observacao text,
  created_by uuid default auth.uid(),
  empresa_id uuid default current_empresa_id() not null,
  created_at timestamp with time zone default now()
);

create table if not exists public.colaborador_avaliacoes (
  id uuid default gen_random_uuid() not null,
  colaborador_id uuid not null,
  tipo text default '1on1'::text not null,
  data date default CURRENT_DATE,
  avaliador_id uuid default auth.uid(),
  nota integer,
  pontos_fortes text,
  pontos_melhoria text,
  notas text,
  empresa_id uuid default current_empresa_id() not null,
  created_at timestamp with time zone default now()
);

create table if not exists public.colaborador_documentos (
  id uuid default gen_random_uuid() not null,
  colaborador_id uuid not null,
  tipo text default 'outros'::text,
  nome text not null,
  storage_path text not null,
  validade date,
  empresa_id uuid default current_empresa_id() not null,
  created_at timestamp with time zone default now()
);

create table if not exists public.colaborador_historico (
  id uuid default gen_random_uuid() not null,
  colaborador_id uuid not null,
  tipo text not null,
  descricao text,
  data date default CURRENT_DATE,
  valor_anterior numeric,
  valor_novo numeric,
  created_by uuid default auth.uid(),
  empresa_id uuid default current_empresa_id() not null,
  created_at timestamp with time zone default now()
);

create table if not exists public.colaborador_pdi (
  id uuid default gen_random_uuid() not null,
  colaborador_id uuid not null,
  titulo text not null,
  tipo text default 'curso'::text,
  descricao text,
  status text default 'planejado'::text,
  prazo date,
  link text,
  custo numeric,
  empresa_id uuid default current_empresa_id() not null,
  created_at timestamp with time zone default now()
);

create table if not exists public.colaborador_remuneracao (
  id uuid default gen_random_uuid() not null,
  colaborador_id uuid not null,
  tipo text default 'salario_clt'::text not null,
  valor numeric,
  periodicidade text default 'mensal'::text,
  dia_pagamento integer,
  banco text,
  agencia text,
  conta text,
  pix text,
  cnpj text,
  beneficios jsonb,
  vigente boolean default true,
  observacao text,
  empresa_id uuid default current_empresa_id() not null,
  created_at timestamp with time zone default now()
);

create table if not exists public.colaboradores (
  id uuid default gen_random_uuid() not null,
  nome text not null,
  email text,
  telefone text,
  cpf text,
  rg text,
  data_nascimento date,
  foto_url text,
  endereco jsonb,
  tipo_contratacao text default 'clt'::text not null,
  status text default 'ativo'::text not null,
  data_admissao date,
  data_desligamento date,
  setor_id uuid,
  cargo_id uuid,
  cargo_texto text,
  gestor_id uuid,
  profile_id uuid,
  modelo_trabalho text,
  observacoes text,
  empresa_id uuid default current_empresa_id() not null,
  created_at timestamp with time zone default now()
);

create table if not exists public.comentarios (
  id uuid default gen_random_uuid() not null,
  entidade_tipo text not null,
  entidade_id uuid not null,
  texto text not null,
  autor_id uuid,
  mencionados uuid[] default '{}'::uuid[],
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.concorrentes (
  id uuid default gen_random_uuid() not null,
  empresa_id uuid default current_empresa_id() not null,
  nome text not null,
  website text,
  logo_url text,
  linkedin text,
  instagram text,
  segmento text,
  descricao text,
  servicos text[],
  faixa_preco text,
  ticket_medio text,
  modelo_comercial text,
  principais_clientes text,
  pontos_fortes text,
  pontos_fracos text,
  posicionamento text,
  diferenciais text,
  nivel_ameaca text default 'medio'::text not null,
  notas text,
  ativo boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.conteudo_metricas_historico (
  id uuid default gen_random_uuid() not null,
  conteudo_id uuid not null,
  empresa_id uuid default current_empresa_id() not null,
  captured_on date default CURRENT_DATE not null,
  kpi_alcance integer default 0,
  kpi_impressoes integer default 0,
  kpi_engajamento integer default 0,
  kpi_curtidas integer default 0,
  kpi_comentarios integer default 0,
  kpi_salvamentos integer default 0,
  kpi_visualizacoes integer default 0,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.conteudo_midias (
  id uuid default gen_random_uuid() not null,
  conteudo_id uuid,
  nome text not null,
  tipo text,
  storage_path text not null,
  url_publica text,
  tamanho_bytes bigint,
  duracao_segundos integer,
  ordem integer default 0,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.conteudo_workspace (
  id uuid default gen_random_uuid() not null,
  conteudo_id uuid not null,
  empresa_id uuid default current_empresa_id(),
  pagina_json jsonb,
  modo text default 'pagina'::text,
  updated_at timestamp with time zone default now()
);

create table if not exists public.conteudos (
  id uuid default gen_random_uuid() not null,
  titulo text not null,
  tipo text,
  canal text,
  pilar text,
  formato text,
  status text default 'ideia'::text,
  data_publicacao timestamp with time zone,
  google_calendar_event_id text,
  roteiro text,
  copy text,
  legenda text,
  hashtags text,
  cta text,
  notas_producao text,
  link_post text,
  data_postagem_real timestamp with time zone,
  kpi_alcance integer default 0,
  kpi_impressoes integer default 0,
  kpi_engajamento integer default 0,
  kpi_curtidas integer default 0,
  kpi_comentarios integer default 0,
  kpi_compartilhamentos integer default 0,
  kpi_salvamentos integer default 0,
  kpi_cliques_link integer default 0,
  kpi_visualizacoes integer default 0,
  kpi_retencao_pct numeric(5,2),
  kpi_leads_gerados integer default 0,
  kpi_seguidores_ganhos integer default 0,
  kpi_notas text,
  responsavel uuid,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  ig_media_id text,
  ig_permalink text,
  ig_synced_at timestamp with time zone,
  empresa_id uuid default current_empresa_id(),
  agendamento_erro text,
  agendamento_tentado timestamp with time zone,
  formato_id uuid,
  enviado_aprovacao_em timestamp with time zone,
  aprovado_por uuid,
  aprovado_em timestamp with time zone,
  ig_thumbnail_url text,
  meta_account_id uuid
);

create table if not exists public.contratos (
  id uuid default gen_random_uuid() not null,
  deal_id uuid,
  cliente text not null,
  valor_total numeric(12,2),
  produto text,
  data_inicio date,
  status text default 'ativo'::text,
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.convites_lote (
  id uuid default gen_random_uuid() not null,
  empresa_id uuid not null,
  email text not null,
  nome text,
  cargo text,
  papel text default 'vendedor'::text not null,
  status text default 'pendente'::text not null,
  erro text,
  convidado_por uuid,
  enviado_em timestamp with time zone,
  aceito_em timestamp with time zone,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.copies_geradas (
  id uuid default gen_random_uuid() not null,
  produto text,
  formato text,
  tema text,
  conteudo text,
  gerado_por text,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.cotacoes (
  id uuid default gen_random_uuid() not null,
  projeto_id uuid not null,
  item_orcamento_id uuid,
  fornecedor text not null,
  contato_fornecedor text,
  valor_cotado numeric(15,2) not null,
  prazo_entrega text,
  condicoes_pagamento text,
  observacoes text,
  arquivo_cotacao text,
  status text default 'pendente'::text,
  validade_ate date,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  created_by uuid,
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.deals (
  id uuid default gen_random_uuid() not null,
  lead_id uuid,
  titulo text not null,
  valor numeric(12,2),
  status text default 'aberto'::text,
  data_fechamento date,
  produto text,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.discord_logs (
  id uuid default gen_random_uuid() not null,
  canal text,
  titulo text,
  mensagem text,
  enviado_por text,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.empresas (
  id uuid default gen_random_uuid() not null,
  nome text not null,
  slug text,
  plano text default 'trial'::text,
  status text default 'ativa'::text,
  created_at timestamp with time zone default now(),
  logo_url text
);

create table if not exists public.eventos (
  id uuid default gen_random_uuid() not null,
  titulo text not null,
  descricao text,
  tipo text not null,
  event_date date not null,
  setor_id uuid,
  responsavel_id uuid,
  impacto text,
  impacto_descricao text,
  tags text[],
  created_at timestamp with time zone default now(),
  valor numeric,
  moeda text default 'BRL'::text,
  cliente text,
  metadados jsonb default '{}'::jsonb,
  empresa_id uuid default current_empresa_id(),
  concorrente_id uuid
);

create table if not exists public.financeiro_auditoria (
  id uuid default gen_random_uuid() not null,
  empresa_id uuid,
  movimentacao_id uuid,
  campo text not null,
  valor_anterior text,
  valor_novo text,
  usuario_id uuid,
  created_at timestamp with time zone default now()
);

create table if not exists public.financeiro_config (
  empresa_id uuid default current_empresa_id() not null,
  runway_minimo_meses numeric default 3 not null,
  updated_at timestamp with time zone default now()
);

create table if not exists public.financeiro_orcamento (
  id uuid default gen_random_uuid() not null,
  empresa_id uuid default current_empresa_id() not null,
  categoria text not null,
  tipo text default 'opex'::text not null,
  valor_orcado numeric default 0 not null,
  created_at timestamp with time zone default now()
);

create table if not exists public.financeiro_reservas (
  id uuid default gen_random_uuid() not null,
  empresa_id uuid default current_empresa_id() not null,
  nome text not null,
  valor numeric default 0 not null,
  created_at timestamp with time zone default now()
);

create table if not exists public.followups (
  id uuid default gen_random_uuid() not null,
  lead_id uuid,
  prospect_id uuid,
  tipo text,
  data_agendada timestamp with time zone,
  realizado boolean default false,
  anotacoes text,
  created_at timestamp with time zone default now(),
  criado_por uuid,
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.formatos (
  id uuid default gen_random_uuid() not null,
  empresa_id uuid default current_empresa_id() not null,
  nome text not null,
  slug text,
  descricao text,
  cor text default '#2222FF'::text,
  icone text,
  ativo boolean default true not null,
  ordem integer default 0 not null,
  created_by uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.funis (
  id uuid default gen_random_uuid() not null,
  nome text not null,
  ordem integer default 0 not null,
  cor text default '#94A3B8'::text,
  tipo text default 'crm'::text,
  ativo boolean default true,
  criado_por uuid,
  created_at timestamp with time zone default now(),
  pipeline text default 'Principal'::text,
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.google_calendar_links (
  id uuid default gen_random_uuid() not null,
  empresa_id uuid default current_empresa_id() not null,
  connection_id uuid not null,
  item_type text not null,
  item_id uuid not null,
  google_event_id text not null,
  updated_at timestamp with time zone default now()
);

create table if not exists public.google_tokens (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  access_token text not null,
  refresh_token text,
  expires_at timestamp with time zone,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.incentivo_premios (
  id uuid default gen_random_uuid() not null,
  incentivo_id uuid not null,
  posicao integer default 1 not null,
  titulo text,
  tipo text default 'pix'::text,
  valor numeric,
  descricao text,
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.incentivo_progresso (
  id uuid default gen_random_uuid() not null,
  incentivo_id uuid not null,
  profile_id uuid not null,
  valor numeric default 0 not null,
  empresa_id uuid default current_empresa_id() not null,
  updated_at timestamp with time zone default now()
);

create table if not exists public.incentivo_vencedores (
  id uuid default gen_random_uuid() not null,
  incentivo_id uuid not null,
  posicao integer default 1 not null,
  profile_id uuid,
  premio_id uuid,
  definido_em timestamp with time zone default now(),
  pago boolean default false,
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.incentivos (
  id uuid default gen_random_uuid() not null,
  titulo text not null,
  descricao text,
  metrica text default 'deals_fechados'::text not null,
  alvo_quantidade numeric default 1,
  escopo text default 'individual'::text,
  janela_inicio timestamp with time zone default now(),
  janela_fim timestamp with time zone,
  status text default 'ativo'::text,
  criado_por uuid,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id(),
  unidade text
);

create table if not exists public.instagram_comentarios (
  id uuid default gen_random_uuid() not null,
  empresa_id uuid default current_empresa_id() not null,
  conteudo_id uuid,
  ig_media_id text,
  ig_comment_id text not null,
  username text,
  texto text,
  like_count integer default 0,
  timestamp_ig timestamp with time zone,
  parent_id text,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.lead_anexos (
  id uuid default gen_random_uuid() not null,
  lead_id uuid,
  nome text not null,
  tipo text,
  tamanho integer,
  storage_path text not null,
  empresa_id uuid default current_empresa_id() not null,
  created_by uuid default auth.uid(),
  created_at timestamp with time zone default now()
);

create table if not exists public.lead_atividades (
  id uuid default gen_random_uuid() not null,
  lead_id uuid not null,
  tipo text not null,
  descricao text,
  meta jsonb default '{}'::jsonb,
  created_by uuid,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.lead_cadencias (
  id uuid default gen_random_uuid() not null,
  lead_id uuid not null,
  cadencia_id uuid,
  status text default 'ativa'::text,
  iniciada_em timestamp with time zone default now(),
  iniciada_por uuid,
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.lead_perda_diagnostico (
  id uuid default gen_random_uuid() not null,
  lead_id uuid not null,
  empresa_id uuid default current_empresa_id(),
  tipo text not null,
  motivo_declarado text,
  motivo_real text,
  categoria text,
  fechamento text,
  objecao text,
  comparou_concorrente text,
  era_icp text,
  criado_por uuid,
  created_at timestamp with time zone default now()
);

create table if not exists public.leads (
  id uuid default gen_random_uuid() not null,
  nome text not null,
  empresa text,
  email text,
  telefone text,
  origem text,
  status text default 'novo'::text,
  temperatura text default 'frio'::text,
  responsavel uuid,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  owner_id uuid,
  adquirido_em timestamp with time zone,
  adquirido_por uuid,
  subido_por uuid,
  funi_id uuid,
  pipeline text default 'Principal'::text,
  website text,
  instagram text,
  linkedin text,
  empresa_id uuid default current_empresa_id(),
  telefone2 text,
  whatsapp text,
  canal_id uuid
);

create table if not exists public.mcp_api_keys (
  id uuid default gen_random_uuid() not null,
  empresa_id uuid default current_empresa_id() not null,
  nome text not null,
  key_hash text not null,
  key_prefix text not null,
  ativo boolean default true not null,
  criado_por uuid,
  created_at timestamp with time zone default now(),
  ultimo_uso timestamp with time zone
);

create table if not exists public.mcp_chamadas (
  id bigint default nextval('mcp_chamadas_id_seq'::regclass) not null,
  empresa_id uuid not null,
  user_id uuid,
  via text default 'oauth'::text not null,
  tool text,
  ok boolean default true not null,
  ms integer,
  erro text,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.mcp_oauth_clients (
  client_id text not null,
  client_name text,
  redirect_uris text[] default '{}'::text[] not null,
  token_endpoint_auth_method text default 'none'::text,
  created_at timestamp with time zone default now()
);

create table if not exists public.mcp_oauth_codes (
  code text not null,
  client_id text not null,
  user_id uuid not null,
  empresa_id uuid not null,
  redirect_uri text not null,
  code_challenge text not null,
  resource text,
  scope text,
  expires_at timestamp with time zone not null,
  used boolean default false not null,
  created_at timestamp with time zone default now()
);

create table if not exists public.mcp_oauth_tokens (
  id uuid default gen_random_uuid() not null,
  access_token_hash text not null,
  refresh_token_hash text,
  client_id text not null,
  user_id uuid not null,
  empresa_id uuid not null,
  resource text,
  scope text,
  expires_at timestamp with time zone not null,
  revoked boolean default false not null,
  created_at timestamp with time zone default now()
);

create table if not exists public.meta_accounts (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  ig_user_id text not null,
  ig_name text,
  page_token text,
  expires_at timestamp with time zone,
  is_active boolean default true,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.meta_categorias (
  id uuid default gen_random_uuid() not null,
  empresa_id uuid default current_empresa_id() not null,
  nome text not null,
  cor text default '#2222FF'::text,
  tem_diario boolean default false not null,
  e_moeda boolean default false not null,
  ordem integer default 0 not null,
  ativo boolean default true not null,
  created_at timestamp with time zone default now()
);

create table if not exists public.meta_dia (
  id uuid default gen_random_uuid() not null,
  meta_id uuid not null,
  empresa_id uuid default current_empresa_id() not null,
  data date not null,
  valor numeric,
  created_at timestamp with time zone default now()
);

create table if not exists public.meta_premiacoes (
  id uuid default gen_random_uuid() not null,
  meta_id uuid not null,
  titulo text not null,
  beneficiario text,
  tipo text default 'dinheiro'::text,
  valor numeric,
  descricao text,
  entregue boolean default false,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.meta_tokens (
  user_id uuid not null,
  page_token text,
  ig_user_id text,
  ig_username text,
  page_id text,
  page_name text,
  expires_at timestamp with time zone,
  updated_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.metas (
  id uuid default gen_random_uuid() not null,
  titulo text not null,
  descricao text,
  tipo_alvo text default 'metrica'::text not null,
  alvo_id uuid,
  metrica text default 'manual'::text not null,
  fonte text default 'auto'::text not null,
  valor_meta numeric default 0 not null,
  valor_atual_manual numeric default 0,
  unidade text default 'R$'::text,
  periodo_inicio date,
  periodo_fim date,
  cor text default '#2222FF'::text,
  icone text default '🎯'::text,
  destaque boolean default false,
  ativo boolean default true,
  ordem integer default 0,
  criado_por uuid,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id(),
  categoria_id uuid,
  valor_ok numeric default 0,
  fonte_config jsonb default '{}'::jsonb not null
);

create table if not exists public.miro_boards (
  id uuid default gen_random_uuid() not null,
  projeto_id uuid,
  titulo text default 'Untitled Board'::text,
  canvas_data jsonb default '{"objects": [], "background": "#ffffff"}'::jsonb not null,
  thumbnail_url text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  created_by uuid,
  empresa_id uuid default current_empresa_id(),
  pasta_id uuid
);

create table if not exists public.movimentacoes (
  id uuid default gen_random_uuid() not null,
  tipo text not null,
  descricao text not null,
  valor numeric(12,2) not null,
  data date default CURRENT_DATE not null,
  categoria text,
  forma_pagamento text,
  pago_por uuid,
  reembolsado boolean default false,
  data_reembolso date,
  created_at timestamp with time zone default now(),
  status text,
  empresa_id uuid default current_empresa_id(),
  stripe_pagamento_id text
);

create table if not exists public.notas (
  id uuid default gen_random_uuid() not null,
  empresa_id uuid default current_empresa_id() not null,
  pasta_id uuid,
  projeto_id uuid,
  tipo text default 'nota'::text not null,
  titulo text default 'Sem título'::text not null,
  icone text default 'nota'::text,
  pagina_json jsonb,
  board_id uuid,
  status text default 'rascunho'::text,
  tags text[] default '{}'::text[],
  data_ref date,
  favorito boolean default false,
  criado_por uuid,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

create table if not exists public.notas_pastas (
  id uuid default gen_random_uuid() not null,
  empresa_id uuid default current_empresa_id() not null,
  nome text not null,
  icone text default 'pasta'::text,
  cor text default '#2222FF'::text,
  ordem integer default 0,
  ativo boolean default true,
  created_at timestamp with time zone default now(),
  pessoal boolean default false not null,
  modelos jsonb
);

create table if not exists public.notas_pessoas (
  nota_id uuid not null,
  profile_id uuid not null,
  empresa_id uuid default current_empresa_id() not null,
  created_at timestamp with time zone default now()
);

create table if not exists public.notificacoes (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  tipo text not null,
  titulo text not null,
  descricao text,
  link text,
  lida boolean default false,
  entidade_tipo text,
  entidade_id uuid,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.oauth_connections (
  id uuid default gen_random_uuid() not null,
  empresa_id uuid default current_empresa_id() not null,
  provider text not null,
  external_id text,
  display_name text,
  scopes text[],
  expires_at timestamp with time zone,
  status text default 'ativo'::text not null,
  last_error text,
  conectado_por uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.onboarding_anexos (
  id uuid default gen_random_uuid() not null,
  empresa_id uuid default current_empresa_id() not null,
  link_id uuid,
  onboarding_id uuid,
  nome text not null,
  path text not null,
  mime text,
  tamanho bigint,
  created_at timestamp with time zone default now() not null,
  categoria text default 'equipe'::text not null
);

create table if not exists public.onboarding_etapas (
  id uuid default gen_random_uuid() not null,
  onboarding_id uuid,
  titulo text not null,
  concluido boolean default false,
  ordem integer,
  data_conclusao date,
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.onboarding_links (
  id uuid default gen_random_uuid() not null,
  empresa_id uuid default current_empresa_id() not null,
  lead_id uuid,
  deal_id uuid,
  onboarding_id uuid,
  token text default replace((gen_random_uuid())::text, '-'::text, ''::text) not null,
  cliente text not null,
  titulo text,
  intro text,
  valor_parcela numeric,
  parcelas_total integer default 3,
  valor_recorrente numeric,
  pix_chave text,
  pix_favorecido text,
  janelas jsonb default '[]'::jsonb not null,
  pauta jsonb default '[]'::jsonb not null,
  respostas jsonb default '{}'::jsonb not null,
  status text default 'aberto'::text not null,
  aberto_em timestamp with time zone,
  enviado_em timestamp with time zone,
  expira_em timestamp with time zone,
  created_by uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  marca_nome text,
  marca_logo text,
  checkout_url text,
  etapas text[] default ARRAY['pagamento'::text, 'equipe'::text, 'kickoff'::text] not null
);

create table if not exists public.onboardings (
  id uuid default gen_random_uuid() not null,
  deal_id uuid,
  cliente text not null,
  status text default 'iniciado'::text,
  sla_dias integer default 30,
  data_inicio date default CURRENT_DATE,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.orcamento_itens (
  id uuid default gen_random_uuid() not null,
  orcamento_id uuid not null,
  tipo text not null,
  nome text not null,
  descricao text,
  quantidade integer default 1,
  valor_unitario numeric(15,2) not null,
  valor_total numeric(15,2) default ((quantidade)::numeric * valor_unitario),
  categoria text,
  link_produto text,
  imagem_url text,
  fornecedor text,
  prazo_entrega text,
  observacoes text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.orcamentos_projetos (
  id uuid default gen_random_uuid() not null,
  projeto_id uuid not null,
  titulo text not null,
  descricao text,
  valor_total numeric(15,2) default 0,
  status text default 'rascunho'::text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  created_by uuid,
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.pagamentos_cronograma (
  id uuid default gen_random_uuid() not null,
  projeto_id uuid not null,
  orcamento_id uuid,
  descricao text not null,
  valor numeric(15,2) not null,
  data_vencimento date not null,
  status text default 'pendente'::text,
  data_pagamento date,
  forma_pagamento text,
  comprovante_url text,
  observacoes text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.parcelas (
  id uuid default gen_random_uuid() not null,
  contrato_id uuid,
  numero integer,
  valor numeric(12,2),
  data_vencimento date,
  data_pagamento date,
  status text default 'pendente'::text,
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.pessoas (
  id uuid default gen_random_uuid() not null,
  nome text not null,
  cargo text,
  setor_id uuid,
  tipo text default 'interno'::text,
  email text,
  telefone text,
  ativo boolean default true,
  created_at timestamp with time zone default now(),
  categoria text default 'outro'::text,
  empresa text,
  lead_id uuid,
  notas text,
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.primeiro_acesso_log (
  id uuid default gen_random_uuid() not null,
  email text not null,
  empresa_id uuid,
  resultado text not null,
  ip text,
  user_agent text,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.produtos (
  id uuid default gen_random_uuid() not null,
  nome text not null,
  descricao text,
  preco_base numeric,
  cor text default '#3B82F6'::text,
  emoji text default '📦'::text,
  ativo boolean default true,
  criado_por uuid,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id(),
  tagline text,
  publico_alvo text,
  entregaveis text,
  prazo_entrega text,
  modelo_preco text,
  diferenciais text,
  sla_onboarding_dias integer default 30,
  onboarding_etapas jsonb default '[]'::jsonb,
  pagina_json jsonb
);

create table if not exists public.profiles (
  id uuid not null,
  nome text,
  email text,
  role text default 'vendedor'::text not null,
  avatar_url text,
  created_at timestamp with time zone default now(),
  cargo text,
  bio text,
  atribuicoes text,
  metas jsonb default '{}'::jsonb,
  whatsapp text,
  ativo boolean default true,
  empresa_id uuid,
  super_admin boolean default false,
  staff boolean default false not null,
  onboarding_visto boolean default false not null,
  paginas_fixadas jsonb default '[]'::jsonb not null,
  empresa_ativa_id uuid,
  primeiro_acesso_ate timestamp with time zone
);

create table if not exists public.projeto_membros (
  id uuid default gen_random_uuid() not null,
  projeto_id uuid not null,
  perfil_id uuid not null,
  papel text default 'membro'::text,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.projeto_template_tasks (
  id uuid default gen_random_uuid() not null,
  template_id uuid not null,
  titulo text not null,
  descricao text,
  prioridade text default 'media'::text,
  status text default 'pendente'::text,
  dias_offset integer default 0,
  ordem integer default 0,
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.projeto_templates (
  id uuid default gen_random_uuid() not null,
  nome text not null,
  descricao text,
  produto text,
  cor text default '#3B82F6'::text,
  criado_por uuid,
  ativo boolean default true,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.projetos (
  id uuid default gen_random_uuid() not null,
  nome text not null,
  cliente text,
  deal_id uuid,
  status text default 'ativo'::text,
  data_inicio date,
  data_fim date,
  created_at timestamp with time zone default now(),
  arquivado boolean default false,
  empresa_id uuid default current_empresa_id(),
  criado_por uuid,
  abas jsonb,
  pagina_json jsonb,
  categoria text default 'projeto'::text not null
);

create table if not exists public.prospects (
  id uuid default gen_random_uuid() not null,
  nome text not null,
  empresa text,
  email text,
  telefone text,
  segmento text,
  status text default 'novo'::text,
  created_at timestamp with time zone default now(),
  owner_id uuid,
  adquirido_em timestamp with time zone,
  subido_por uuid,
  website text,
  instagram text,
  linkedin text,
  cargo text,
  origem text,
  empresa_id uuid default current_empresa_id(),
  observacoes text,
  score integer,
  dados_extras jsonb default '{}'::jsonb,
  fonte text default 'manual'::text,
  telefone2 text,
  whatsapp text
);

create table if not exists public.provisionamentos (
  id uuid default gen_random_uuid() not null,
  stripe_session_id text not null,
  stripe_customer_id text,
  stripe_subscription_id text,
  email text not null,
  empresa_id uuid,
  usuario_id uuid,
  etapa text default 'aguardando'::text not null,
  consumido_em timestamp with time zone,
  erro text,
  origem_empresa_id uuid not null,
  raw jsonb,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.reembolso_pagamentos (
  id uuid default gen_random_uuid() not null,
  socio_id uuid,
  socio_nome text,
  valor_total numeric not null,
  qtd_itens integer default 0,
  data_pagamento date default CURRENT_DATE,
  pago_por uuid,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.reuniao_participantes (
  id uuid default gen_random_uuid() not null,
  reuniao_id uuid,
  pessoa_id uuid,
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.roadmap_fases (
  id uuid default gen_random_uuid() not null,
  projeto_id uuid not null,
  nome text not null,
  cor text default '#3B82F6'::text,
  ordem integer default 0,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.roadmap_marcos (
  id uuid default gen_random_uuid() not null,
  projeto_id uuid not null,
  fase_id uuid not null,
  titulo text not null,
  descricao text,
  data_inicio date not null,
  data_fim date not null,
  status text default 'planejado'::text,
  responsavel text,
  tags text[] default '{}'::text[],
  cor text,
  ordem integer default 0,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.saas_contas (
  empresa_id uuid not null,
  mrr numeric(12,2) default 0 not null,
  moeda text default 'BRL'::text not null,
  ciclo text default 'mensal'::text not null,
  data_inicio date,
  data_fim date,
  cs_owner uuid,
  health text default 'sem_dados'::text not null,
  segmento text,
  onboarding_status text default 'pendente'::text not null,
  contato_nome text,
  contato_email text,
  contato_whatsapp text,
  observacoes text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  interna boolean default false not null
);

create table if not exists public.saas_faturas (
  id uuid default gen_random_uuid() not null,
  empresa_id uuid not null,
  competencia date,
  descricao text,
  valor numeric(12,2) not null,
  vencimento date,
  status text default 'pendente'::text not null,
  pago_em date,
  metodo text,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.setores (
  id uuid default gen_random_uuid() not null,
  nome text not null,
  descricao text,
  responsavel_id uuid,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.socios (
  id uuid default gen_random_uuid() not null,
  nome text not null,
  ativo boolean default true,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.sprints (
  id uuid default gen_random_uuid() not null,
  projeto_id uuid,
  nome text not null,
  data_inicio date,
  data_fim date,
  status text default 'planejada'::text,
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.stripe_assinaturas (
  id text not null,
  cliente_id text,
  status text,
  produto_nome text,
  valor numeric(12,2),
  intervalo text,
  periodo_inicio date,
  periodo_fim date,
  cancela_no_fim boolean default false not null,
  cancelada_em timestamp with time zone,
  empresa_cliente_id uuid,
  empresa_id uuid not null,
  raw jsonb,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.stripe_clientes (
  id text not null,
  email text,
  nome text,
  lead_id uuid,
  empresa_cliente_id uuid,
  empresa_id uuid not null,
  raw jsonb,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.stripe_eventos (
  id text not null,
  tipo text not null,
  resultado text,
  erro text,
  payload jsonb,
  empresa_id uuid,
  processado_em timestamp with time zone default now() not null
);

create table if not exists public.stripe_pagamentos (
  id text not null,
  origem text not null,
  cliente_id text,
  assinatura_id text,
  descricao text,
  valor numeric(12,2) default 0 not null,
  taxa numeric(12,2),
  liquido numeric(12,2),
  moeda text default 'brl'::text not null,
  status text,
  metodo text,
  pago_em timestamp with time zone,
  deal_id uuid,
  parcela smallint,
  recibo_url text,
  empresa_id uuid not null,
  raw jsonb,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.tarefa_participantes (
  id uuid default gen_random_uuid() not null,
  tarefa_id uuid not null,
  profile_id uuid not null,
  empresa_id uuid default current_empresa_id() not null,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.task_anexos (
  id uuid default gen_random_uuid() not null,
  task_id uuid,
  nome text not null,
  tipo text,
  tamanho integer,
  storage_path text not null,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.task_checklist (
  id uuid default gen_random_uuid() not null,
  task_id uuid,
  texto text not null,
  concluido boolean default false,
  ordem integer default 0,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.task_links (
  id uuid default gen_random_uuid() not null,
  task_id uuid,
  titulo text,
  url text not null,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.task_workspace (
  id uuid default gen_random_uuid() not null,
  task_id uuid,
  modo text default 'pagina'::text,
  documento_json jsonb,
  mapa_mental_json jsonb,
  checklist_json jsonb,
  updated_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id(),
  pagina_json jsonb
);

create table if not exists public.tasks (
  id uuid default gen_random_uuid() not null,
  sprint_id uuid,
  projeto_id uuid,
  titulo text not null,
  descricao text,
  status text default 'pendente'::text,
  prioridade text default 'media'::text,
  responsavel uuid,
  data_vencimento date,
  created_at timestamp with time zone default now(),
  tipo text default 'projeto'::text,
  lead_id uuid,
  recorrencia text default 'nenhuma'::text,
  recorrencia_config jsonb default '{}'::jsonb,
  data_conclusao timestamp with time zone,
  criado_por uuid,
  observacoes text,
  template_id uuid,
  empresa_id uuid default current_empresa_id(),
  hora_vencimento time without time zone,
  conteudo_id uuid,
  google_calendar_event_id text
);

create table if not exists public.turmas (
  id uuid default gen_random_uuid() not null,
  produto text not null,
  modalidade text default 'Presencial'::text,
  data_inicio date not null,
  data_fim date,
  vagas_total integer default 24,
  vagas_ocupadas integer default 0,
  instrutor text,
  local text,
  status text default 'aberta'::text not null,
  google_calendar_id text,
  created_at timestamp with time zone default now(),
  empresa_id uuid default current_empresa_id()
);

create table if not exists public.usuario_empresas (
  usuario_id uuid not null,
  empresa_id uuid not null,
  concedido_em timestamp with time zone default now() not null,
  concedido_por uuid,
  acesso_total boolean default false not null
);

create table if not exists public.vagas (
  id uuid default gen_random_uuid() not null,
  titulo text not null,
  setor_id uuid,
  cargo_id uuid,
  descricao text,
  tipo_contratacao text default 'clt'::text,
  qtd integer default 1,
  status text default 'aberta'::text not null,
  empresa_id uuid default current_empresa_id() not null,
  created_at timestamp with time zone default now()
);

create table if not exists public.webhook_api_keys (
  id uuid default gen_random_uuid() not null,
  empresa_id uuid not null,
  nome text not null,
  key_hash text not null,
  key_prefix text not null,
  ativo boolean default true not null,
  criado_por uuid,
  created_at timestamp with time zone default now() not null,
  ultimo_uso timestamp with time zone,
  total_leads integer default 0 not null,
  total_posts integer default 0 not null
);

create table if not exists public.whatsapp_instances (
  id uuid default gen_random_uuid() not null,
  empresa_id uuid default current_empresa_id() not null,
  instance_name text not null,
  numero text,
  status text default 'desconectado'::text not null,
  profile_name text,
  profile_pic_url text,
  last_qr text,
  webhook_token text default encode(extensions.gen_random_bytes(16), 'hex'::text) not null,
  ativo boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.whatsapp_messages (
  id uuid default gen_random_uuid() not null,
  empresa_id uuid default current_empresa_id() not null,
  instance_id uuid,
  lead_id uuid,
  prospect_id uuid,
  remote_jid text not null,
  numero text not null,
  from_me boolean default false not null,
  push_name text,
  tipo text default 'texto'::text not null,
  conteudo text,
  media_url text,
  wa_message_id text,
  status text default 'recebida'::text,
  enviada_por uuid,
  timestamp_wa timestamp with time zone default now() not null,
  created_at timestamp with time zone default now() not null,
  media_mime text,
  media_filename text
);

-- ── Chaves e restrições ──
alter table academy_executive_leads add constraint academy_executive_leads_pkey PRIMARY KEY (id);
alter table app_erros add constraint app_erros_pkey PRIMARY KEY (id);
alter table automacoes add constraint automacoes_pkey PRIMARY KEY (id);
alter table blog_authors add constraint blog_authors_pkey PRIMARY KEY (id);
alter table blog_categories add constraint blog_categories_pkey PRIMARY KEY (id);
alter table blog_posts add constraint blog_posts_pkey PRIMARY KEY (id);
alter table blog_subscribers add constraint blog_subscribers_pkey PRIMARY KEY (id);
alter table cadencia_passos add constraint cadencia_passos_pkey PRIMARY KEY (id);
alter table cadencias add constraint cadencias_pkey PRIMARY KEY (id);
alter table canais_aquisicao add constraint canais_aquisicao_pkey PRIMARY KEY (id);
alter table canais_estrategia add constraint canais_estrategia_pkey PRIMARY KEY (id);
alter table candidatos add constraint candidatos_pkey PRIMARY KEY (id);
alter table cargos add constraint cargos_pkey PRIMARY KEY (id);
alter table colaborador_ausencias add constraint colaborador_ausencias_pkey PRIMARY KEY (id);
alter table colaborador_avaliacoes add constraint colaborador_avaliacoes_pkey PRIMARY KEY (id);
alter table colaborador_documentos add constraint colaborador_documentos_pkey PRIMARY KEY (id);
alter table colaborador_historico add constraint colaborador_historico_pkey PRIMARY KEY (id);
alter table colaborador_pdi add constraint colaborador_pdi_pkey PRIMARY KEY (id);
alter table colaborador_remuneracao add constraint colaborador_remuneracao_pkey PRIMARY KEY (id);
alter table colaboradores add constraint colaboradores_pkey PRIMARY KEY (id);
alter table comentarios add constraint comentarios_pkey PRIMARY KEY (id);
alter table concorrentes add constraint concorrentes_pkey PRIMARY KEY (id);
alter table conteudo_metricas_historico add constraint conteudo_metricas_historico_pkey PRIMARY KEY (id);
alter table conteudo_midias add constraint conteudo_midias_pkey PRIMARY KEY (id);
alter table conteudo_workspace add constraint conteudo_workspace_pkey PRIMARY KEY (id);
alter table conteudos add constraint conteudos_pkey PRIMARY KEY (id);
alter table contratos add constraint contratos_pkey PRIMARY KEY (id);
alter table convites_lote add constraint convites_lote_pkey PRIMARY KEY (id);
alter table copies_geradas add constraint copies_geradas_pkey PRIMARY KEY (id);
alter table cotacoes add constraint cotacoes_pkey PRIMARY KEY (id);
alter table deals add constraint deals_pkey PRIMARY KEY (id);
alter table discord_logs add constraint discord_logs_pkey PRIMARY KEY (id);
alter table empresas add constraint empresas_pkey PRIMARY KEY (id);
alter table eventos add constraint eventos_pkey PRIMARY KEY (id);
alter table financeiro_auditoria add constraint financeiro_auditoria_pkey PRIMARY KEY (id);
alter table financeiro_config add constraint financeiro_config_pkey PRIMARY KEY (empresa_id);
alter table financeiro_orcamento add constraint financeiro_orcamento_pkey PRIMARY KEY (id);
alter table financeiro_reservas add constraint financeiro_reservas_pkey PRIMARY KEY (id);
alter table followups add constraint followups_pkey PRIMARY KEY (id);
alter table formatos add constraint formatos_pkey PRIMARY KEY (id);
alter table funis add constraint funis_pkey PRIMARY KEY (id);
alter table google_calendar_links add constraint google_calendar_links_pkey PRIMARY KEY (id);
alter table google_tokens add constraint google_tokens_pkey PRIMARY KEY (id);
alter table incentivo_premios add constraint incentivo_premios_pkey PRIMARY KEY (id);
alter table incentivo_progresso add constraint incentivo_progresso_pkey PRIMARY KEY (id);
alter table incentivo_vencedores add constraint incentivo_vencedores_pkey PRIMARY KEY (id);
alter table incentivos add constraint incentivos_pkey PRIMARY KEY (id);
alter table instagram_comentarios add constraint instagram_comentarios_pkey PRIMARY KEY (id);
alter table lead_anexos add constraint lead_anexos_pkey PRIMARY KEY (id);
alter table lead_atividades add constraint lead_atividades_pkey PRIMARY KEY (id);
alter table lead_cadencias add constraint lead_cadencias_pkey PRIMARY KEY (id);
alter table lead_perda_diagnostico add constraint lead_perda_diagnostico_pkey PRIMARY KEY (id);
alter table leads add constraint leads_pkey PRIMARY KEY (id);
alter table mcp_api_keys add constraint mcp_api_keys_pkey PRIMARY KEY (id);
alter table mcp_chamadas add constraint mcp_chamadas_pkey PRIMARY KEY (id);
alter table mcp_oauth_clients add constraint mcp_oauth_clients_pkey PRIMARY KEY (client_id);
alter table mcp_oauth_codes add constraint mcp_oauth_codes_pkey PRIMARY KEY (code);
alter table mcp_oauth_tokens add constraint mcp_oauth_tokens_pkey PRIMARY KEY (id);
alter table meta_accounts add constraint meta_accounts_pkey PRIMARY KEY (id);
alter table meta_categorias add constraint meta_categorias_pkey PRIMARY KEY (id);
alter table meta_dia add constraint meta_dia_pkey PRIMARY KEY (id);
alter table meta_premiacoes add constraint meta_premiacoes_pkey PRIMARY KEY (id);
alter table meta_tokens add constraint meta_tokens_pkey PRIMARY KEY (user_id);
alter table metas add constraint metas_pkey PRIMARY KEY (id);
alter table miro_boards add constraint miro_boards_pkey PRIMARY KEY (id);
alter table movimentacoes add constraint movimentacoes_pkey PRIMARY KEY (id);
alter table notas add constraint notas_pkey PRIMARY KEY (id);
alter table notas_pastas add constraint notas_pastas_pkey PRIMARY KEY (id);
alter table notas_pessoas add constraint notas_pessoas_pkey PRIMARY KEY (nota_id, profile_id);
alter table notificacoes add constraint notificacoes_pkey PRIMARY KEY (id);
alter table oauth_connections add constraint oauth_connections_pkey PRIMARY KEY (id);
alter table onboarding_anexos add constraint onboarding_anexos_pkey PRIMARY KEY (id);
alter table onboarding_etapas add constraint onboarding_etapas_pkey PRIMARY KEY (id);
alter table onboarding_links add constraint onboarding_links_pkey PRIMARY KEY (id);
alter table onboardings add constraint onboardings_pkey PRIMARY KEY (id);
alter table orcamento_itens add constraint orcamento_itens_pkey PRIMARY KEY (id);
alter table orcamentos_projetos add constraint orcamentos_projetos_pkey PRIMARY KEY (id);
alter table pagamentos_cronograma add constraint pagamentos_cronograma_pkey PRIMARY KEY (id);
alter table parcelas add constraint parcelas_pkey PRIMARY KEY (id);
alter table pessoas add constraint pessoas_pkey PRIMARY KEY (id);
alter table primeiro_acesso_log add constraint primeiro_acesso_log_pkey PRIMARY KEY (id);
alter table produtos add constraint produtos_pkey PRIMARY KEY (id);
alter table profiles add constraint profiles_pkey PRIMARY KEY (id);
alter table projeto_membros add constraint projeto_membros_pkey PRIMARY KEY (id);
alter table projeto_template_tasks add constraint projeto_template_tasks_pkey PRIMARY KEY (id);
alter table projeto_templates add constraint projeto_templates_pkey PRIMARY KEY (id);
alter table projetos add constraint projetos_pkey PRIMARY KEY (id);
alter table prospects add constraint prospects_pkey PRIMARY KEY (id);
alter table provisionamentos add constraint provisionamentos_pkey PRIMARY KEY (id);
alter table reembolso_pagamentos add constraint reembolso_pagamentos_pkey PRIMARY KEY (id);
alter table reuniao_participantes add constraint reuniao_participantes_pkey PRIMARY KEY (id);
alter table roadmap_fases add constraint roadmap_fases_pkey PRIMARY KEY (id);
alter table roadmap_marcos add constraint roadmap_marcos_pkey PRIMARY KEY (id);
alter table saas_contas add constraint saas_contas_pkey PRIMARY KEY (empresa_id);
alter table saas_faturas add constraint saas_faturas_pkey PRIMARY KEY (id);
alter table setores add constraint setores_pkey PRIMARY KEY (id);
alter table socios add constraint socios_pkey PRIMARY KEY (id);
alter table sprints add constraint sprints_pkey PRIMARY KEY (id);
alter table stripe_assinaturas add constraint stripe_assinaturas_pkey PRIMARY KEY (id);
alter table stripe_clientes add constraint stripe_clientes_pkey PRIMARY KEY (id);
alter table stripe_eventos add constraint stripe_eventos_pkey PRIMARY KEY (id);
alter table stripe_pagamentos add constraint stripe_pagamentos_pkey PRIMARY KEY (id);
alter table tarefa_participantes add constraint tarefa_participantes_pkey PRIMARY KEY (id);
alter table task_anexos add constraint task_anexos_pkey PRIMARY KEY (id);
alter table task_checklist add constraint task_checklist_pkey PRIMARY KEY (id);
alter table task_links add constraint task_links_pkey PRIMARY KEY (id);
alter table task_workspace add constraint task_workspace_pkey PRIMARY KEY (id);
alter table tasks add constraint tasks_pkey PRIMARY KEY (id);
alter table turmas add constraint turmas_pkey PRIMARY KEY (id);
alter table usuario_empresas add constraint usuario_empresas_pkey PRIMARY KEY (usuario_id, empresa_id);
alter table vagas add constraint vagas_pkey PRIMARY KEY (id);
alter table webhook_api_keys add constraint webhook_api_keys_pkey PRIMARY KEY (id);
alter table whatsapp_instances add constraint whatsapp_instances_pkey PRIMARY KEY (id);
alter table whatsapp_messages add constraint whatsapp_messages_pkey PRIMARY KEY (id);
alter table blog_authors add constraint blog_authors_slug_key UNIQUE (slug);
alter table blog_categories add constraint blog_categories_slug_key UNIQUE (slug);
alter table blog_posts add constraint blog_posts_slug_key UNIQUE (slug);
alter table blog_subscribers add constraint blog_subscribers_email_key UNIQUE (email);
alter table canais_estrategia add constraint canais_estrategia_empresa_id_canal_key UNIQUE (empresa_id, canal);
alter table conteudo_workspace add constraint conteudo_workspace_conteudo_id_key UNIQUE (conteudo_id);
alter table convites_lote add constraint convites_lote_empresa_id_email_key UNIQUE (empresa_id, email);
alter table empresas add constraint empresas_slug_key UNIQUE (slug);
alter table financeiro_orcamento add constraint financeiro_orcamento_empresa_id_categoria_key UNIQUE (empresa_id, categoria);
alter table google_calendar_links add constraint google_calendar_links_connection_id_item_type_item_id_key UNIQUE (connection_id, item_type, item_id);
alter table incentivo_progresso add constraint incentivo_progresso_incentivo_id_profile_id_key UNIQUE (incentivo_id, profile_id);
alter table meta_accounts add constraint meta_accounts_user_id_ig_user_id_key UNIQUE (user_id, ig_user_id);
alter table meta_dia add constraint meta_dia_meta_id_data_key UNIQUE (meta_id, data);
alter table oauth_connections add constraint oauth_connections_empresa_id_provider_external_id_key UNIQUE (empresa_id, provider, external_id);
alter table onboarding_links add constraint onboarding_links_token_key UNIQUE (token);
alter table pessoas add constraint pessoas_lead_id_key UNIQUE (lead_id);
alter table projeto_membros add constraint projeto_membros_projeto_id_perfil_id_key UNIQUE (projeto_id, perfil_id);
alter table provisionamentos add constraint provisionamentos_stripe_session_id_key UNIQUE (stripe_session_id);
alter table tarefa_participantes add constraint tarefa_participantes_tarefa_id_profile_id_key UNIQUE (tarefa_id, profile_id);
alter table task_workspace add constraint task_workspace_task_id_key UNIQUE (task_id);
alter table webhook_api_keys add constraint webhook_api_keys_key_hash_key UNIQUE (key_hash);
alter table whatsapp_instances add constraint whatsapp_instances_instance_name_key UNIQUE (instance_name);
alter table blog_posts add constraint blog_posts_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'scheduled'::text, 'published'::text])));
alter table cotacoes add constraint cotacoes_status_check CHECK ((status = ANY (ARRAY['pendente'::text, 'aprovada'::text, 'rejeitada'::text, 'expirada'::text])));
alter table google_calendar_links add constraint google_calendar_links_item_type_check CHECK ((item_type = ANY (ARRAY['tarefa'::text, 'conteudo'::text])));
alter table notas add constraint notas_tipo_check CHECK ((tipo = ANY (ARRAY['nota'::text, 'board'::text])));
alter table onboarding_anexos add constraint onboarding_anexos_categoria_valida CHECK ((categoria = ANY (ARRAY['equipe'::text, 'portfolio'::text])));
alter table onboarding_links add constraint onboarding_links_etapas_validas CHECK ((etapas <@ ARRAY['pagamento'::text, 'equipe'::text, 'portfolio'::text, 'kickoff'::text]));
alter table onboarding_links add constraint onboarding_links_status_check CHECK ((status = ANY (ARRAY['aberto'::text, 'enviado'::text, 'cancelado'::text])));
alter table orcamento_itens add constraint orcamento_itens_tipo_check CHECK ((tipo = ANY (ARRAY['equipamento'::text, 'servico'::text, 'material'::text, 'outro'::text])));
alter table orcamentos_projetos add constraint orcamentos_projetos_status_check CHECK ((status = ANY (ARRAY['rascunho'::text, 'aprovado'::text, 'rejeitado'::text, 'em_revisao'::text])));
alter table pagamentos_cronograma add constraint pagamentos_cronograma_status_check CHECK ((status = ANY (ARRAY['pendente'::text, 'pago'::text, 'atrasado'::text, 'cancelado'::text])));
alter table profiles add constraint profiles_role_check CHECK ((role = ANY (ARRAY['admin'::text, 'socio'::text, 'diretora_comercial'::text, 'vendedor'::text, 'social_media'::text])));
alter table projetos add constraint projetos_categoria_check CHECK ((categoria = ANY (ARRAY['projeto'::text, 'servico'::text])));
alter table tasks add constraint tasks_status_valido CHECK ((status = ANY (ARRAY['backlog'::text, 'pendente'::text, 'fazendo'::text, 'bloqueado'::text, 'revisao'::text, 'concluido'::text])));
alter table turmas add constraint turmas_status_check CHECK ((status = ANY (ARRAY['aberta'::text, 'em_andamento'::text, 'encerrada'::text, 'cancelada'::text])));
alter table academy_executive_leads add constraint academy_executive_leads_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table app_erros add constraint app_erros_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE SET NULL;
alter table app_erros add constraint app_erros_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table automacoes add constraint automacoes_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES auth.users(id);
alter table automacoes add constraint automacoes_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table blog_posts add constraint blog_posts_author_id_fkey FOREIGN KEY (author_id) REFERENCES blog_authors(id) ON DELETE SET NULL;
alter table blog_posts add constraint blog_posts_category_id_fkey FOREIGN KEY (category_id) REFERENCES blog_categories(id) ON DELETE SET NULL;
alter table cadencia_passos add constraint cadencia_passos_cadencia_id_fkey FOREIGN KEY (cadencia_id) REFERENCES cadencias(id) ON DELETE CASCADE;
alter table cadencia_passos add constraint cadencia_passos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table cadencias add constraint cadencias_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table canais_estrategia add constraint canais_estrategia_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table candidatos add constraint candidatos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table candidatos add constraint candidatos_vaga_id_fkey FOREIGN KEY (vaga_id) REFERENCES vagas(id) ON DELETE CASCADE;
alter table cargos add constraint cargos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table cargos add constraint cargos_proximo_cargo_id_fkey FOREIGN KEY (proximo_cargo_id) REFERENCES cargos(id) ON DELETE SET NULL;
alter table cargos add constraint cargos_setor_id_fkey FOREIGN KEY (setor_id) REFERENCES setores(id) ON DELETE SET NULL;
alter table colaborador_ausencias add constraint colaborador_ausencias_colaborador_id_fkey FOREIGN KEY (colaborador_id) REFERENCES colaboradores(id) ON DELETE CASCADE;
alter table colaborador_ausencias add constraint colaborador_ausencias_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table colaborador_avaliacoes add constraint colaborador_avaliacoes_colaborador_id_fkey FOREIGN KEY (colaborador_id) REFERENCES colaboradores(id) ON DELETE CASCADE;
alter table colaborador_avaliacoes add constraint colaborador_avaliacoes_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table colaborador_documentos add constraint colaborador_documentos_colaborador_id_fkey FOREIGN KEY (colaborador_id) REFERENCES colaboradores(id) ON DELETE CASCADE;
alter table colaborador_documentos add constraint colaborador_documentos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table colaborador_historico add constraint colaborador_historico_colaborador_id_fkey FOREIGN KEY (colaborador_id) REFERENCES colaboradores(id) ON DELETE CASCADE;
alter table colaborador_historico add constraint colaborador_historico_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table colaborador_pdi add constraint colaborador_pdi_colaborador_id_fkey FOREIGN KEY (colaborador_id) REFERENCES colaboradores(id) ON DELETE CASCADE;
alter table colaborador_pdi add constraint colaborador_pdi_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table colaborador_remuneracao add constraint colaborador_remuneracao_colaborador_id_fkey FOREIGN KEY (colaborador_id) REFERENCES colaboradores(id) ON DELETE CASCADE;
alter table colaborador_remuneracao add constraint colaborador_remuneracao_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table colaboradores add constraint colaboradores_cargo_id_fkey FOREIGN KEY (cargo_id) REFERENCES cargos(id) ON DELETE SET NULL;
alter table colaboradores add constraint colaboradores_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table colaboradores add constraint colaboradores_gestor_id_fkey FOREIGN KEY (gestor_id) REFERENCES colaboradores(id) ON DELETE SET NULL;
alter table colaboradores add constraint colaboradores_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE SET NULL;
alter table colaboradores add constraint colaboradores_setor_id_fkey FOREIGN KEY (setor_id) REFERENCES setores(id) ON DELETE SET NULL;
alter table comentarios add constraint comentarios_autor_id_fkey FOREIGN KEY (autor_id) REFERENCES auth.users(id);
alter table comentarios add constraint comentarios_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table concorrentes add constraint concorrentes_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE;
alter table conteudo_metricas_historico add constraint conteudo_metricas_historico_conteudo_id_fkey FOREIGN KEY (conteudo_id) REFERENCES conteudos(id) ON DELETE CASCADE;
alter table conteudo_metricas_historico add constraint conteudo_metricas_historico_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table conteudo_midias add constraint conteudo_midias_conteudo_id_fkey FOREIGN KEY (conteudo_id) REFERENCES conteudos(id) ON DELETE CASCADE;
alter table conteudo_midias add constraint conteudo_midias_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table conteudo_workspace add constraint conteudo_workspace_conteudo_id_fkey FOREIGN KEY (conteudo_id) REFERENCES conteudos(id) ON DELETE CASCADE;
alter table conteudos add constraint conteudos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table conteudos add constraint conteudos_formato_id_fkey FOREIGN KEY (formato_id) REFERENCES formatos(id);
alter table conteudos add constraint conteudos_meta_account_id_fkey FOREIGN KEY (meta_account_id) REFERENCES meta_accounts(id) ON DELETE SET NULL;
alter table conteudos add constraint conteudos_responsavel_fkey FOREIGN KEY (responsavel) REFERENCES auth.users(id);
alter table contratos add constraint contratos_deal_id_fkey FOREIGN KEY (deal_id) REFERENCES deals(id) ON DELETE SET NULL;
alter table contratos add constraint contratos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table convites_lote add constraint convites_lote_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE;
alter table copies_geradas add constraint copies_geradas_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table cotacoes add constraint cotacoes_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
alter table cotacoes add constraint cotacoes_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table cotacoes add constraint cotacoes_item_orcamento_id_fkey FOREIGN KEY (item_orcamento_id) REFERENCES orcamento_itens(id) ON DELETE SET NULL;
alter table cotacoes add constraint cotacoes_projeto_id_fkey FOREIGN KEY (projeto_id) REFERENCES projetos(id) ON DELETE CASCADE;
alter table deals add constraint deals_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table discord_logs add constraint discord_logs_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table eventos add constraint eventos_concorrente_id_fkey FOREIGN KEY (concorrente_id) REFERENCES concorrentes(id) ON DELETE SET NULL;
alter table eventos add constraint eventos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table eventos add constraint eventos_responsavel_id_fkey FOREIGN KEY (responsavel_id) REFERENCES pessoas(id) ON DELETE SET NULL;
alter table eventos add constraint eventos_setor_id_fkey FOREIGN KEY (setor_id) REFERENCES setores(id) ON DELETE SET NULL;
alter table financeiro_config add constraint financeiro_config_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table financeiro_orcamento add constraint financeiro_orcamento_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table financeiro_reservas add constraint financeiro_reservas_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table followups add constraint followups_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES auth.users(id);
alter table followups add constraint followups_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table followups add constraint followups_prospect_id_fkey FOREIGN KEY (prospect_id) REFERENCES prospects(id) ON DELETE SET NULL;
alter table formatos add constraint formatos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table funis add constraint funis_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES auth.users(id);
alter table funis add constraint funis_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table google_calendar_links add constraint google_calendar_links_connection_id_fkey FOREIGN KEY (connection_id) REFERENCES oauth_connections(id) ON DELETE CASCADE;
alter table google_calendar_links add constraint google_calendar_links_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table google_tokens add constraint google_tokens_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table google_tokens add constraint google_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id);
alter table incentivo_premios add constraint incentivo_premios_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table incentivo_premios add constraint incentivo_premios_incentivo_id_fkey FOREIGN KEY (incentivo_id) REFERENCES incentivos(id) ON DELETE CASCADE;
alter table incentivo_progresso add constraint incentivo_progresso_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table incentivo_progresso add constraint incentivo_progresso_incentivo_id_fkey FOREIGN KEY (incentivo_id) REFERENCES incentivos(id) ON DELETE CASCADE;
alter table incentivo_progresso add constraint incentivo_progresso_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table incentivo_vencedores add constraint incentivo_vencedores_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table incentivo_vencedores add constraint incentivo_vencedores_incentivo_id_fkey FOREIGN KEY (incentivo_id) REFERENCES incentivos(id) ON DELETE CASCADE;
alter table incentivo_vencedores add constraint incentivo_vencedores_premio_id_fkey FOREIGN KEY (premio_id) REFERENCES incentivo_premios(id) ON DELETE SET NULL;
alter table incentivo_vencedores add constraint incentivo_vencedores_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES profiles(id);
alter table incentivos add constraint incentivos_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES auth.users(id);
alter table incentivos add constraint incentivos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table instagram_comentarios add constraint instagram_comentarios_conteudo_id_fkey FOREIGN KEY (conteudo_id) REFERENCES conteudos(id) ON DELETE CASCADE;
alter table instagram_comentarios add constraint instagram_comentarios_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table lead_anexos add constraint lead_anexos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table lead_anexos add constraint lead_anexos_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE;
alter table lead_atividades add constraint lead_atividades_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
alter table lead_atividades add constraint lead_atividades_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table lead_atividades add constraint lead_atividades_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE;
alter table lead_cadencias add constraint lead_cadencias_cadencia_id_fkey FOREIGN KEY (cadencia_id) REFERENCES cadencias(id) ON DELETE SET NULL;
alter table lead_cadencias add constraint lead_cadencias_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table lead_cadencias add constraint lead_cadencias_iniciada_por_fkey FOREIGN KEY (iniciada_por) REFERENCES auth.users(id);
alter table lead_cadencias add constraint lead_cadencias_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE;
alter table lead_perda_diagnostico add constraint lead_perda_diagnostico_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE;
alter table leads add constraint leads_adquirido_por_fkey FOREIGN KEY (adquirido_por) REFERENCES auth.users(id);
alter table leads add constraint leads_canal_id_fkey FOREIGN KEY (canal_id) REFERENCES canais_aquisicao(id) ON DELETE SET NULL;
alter table leads add constraint leads_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table leads add constraint leads_funi_id_fkey FOREIGN KEY (funi_id) REFERENCES funis(id);
alter table leads add constraint leads_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id);
alter table leads add constraint leads_responsavel_fkey FOREIGN KEY (responsavel) REFERENCES auth.users(id);
alter table leads add constraint leads_subido_por_fkey FOREIGN KEY (subido_por) REFERENCES auth.users(id);
alter table mcp_api_keys add constraint mcp_api_keys_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table mcp_chamadas add constraint mcp_chamadas_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE;
alter table meta_accounts add constraint meta_accounts_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table meta_accounts add constraint meta_accounts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table meta_dia add constraint meta_dia_meta_id_fkey FOREIGN KEY (meta_id) REFERENCES metas(id) ON DELETE CASCADE;
alter table meta_premiacoes add constraint meta_premiacoes_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table meta_premiacoes add constraint meta_premiacoes_meta_id_fkey FOREIGN KEY (meta_id) REFERENCES metas(id) ON DELETE CASCADE;
alter table meta_tokens add constraint meta_tokens_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table meta_tokens add constraint meta_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table metas add constraint metas_categoria_id_fkey FOREIGN KEY (categoria_id) REFERENCES meta_categorias(id) ON DELETE SET NULL;
alter table metas add constraint metas_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES auth.users(id);
alter table metas add constraint metas_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table miro_boards add constraint miro_boards_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
alter table miro_boards add constraint miro_boards_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table miro_boards add constraint miro_boards_pasta_id_fkey FOREIGN KEY (pasta_id) REFERENCES notas_pastas(id) ON DELETE SET NULL;
alter table miro_boards add constraint miro_boards_projeto_id_fkey FOREIGN KEY (projeto_id) REFERENCES projetos(id) ON DELETE CASCADE;
alter table movimentacoes add constraint movimentacoes_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table notas add constraint notas_board_id_fkey FOREIGN KEY (board_id) REFERENCES miro_boards(id) ON DELETE CASCADE;
alter table notas add constraint notas_pasta_id_fkey FOREIGN KEY (pasta_id) REFERENCES notas_pastas(id) ON DELETE SET NULL;
alter table notas add constraint notas_projeto_id_fkey FOREIGN KEY (projeto_id) REFERENCES projetos(id) ON DELETE SET NULL;
alter table notas_pessoas add constraint notas_pessoas_nota_id_fkey FOREIGN KEY (nota_id) REFERENCES notas(id) ON DELETE CASCADE;
alter table notas_pessoas add constraint notas_pessoas_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table notificacoes add constraint notificacoes_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table notificacoes add constraint notificacoes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table oauth_connections add constraint oauth_connections_conectado_por_fkey FOREIGN KEY (conectado_por) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table oauth_connections add constraint oauth_connections_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE;
alter table onboarding_anexos add constraint onboarding_anexos_link_id_fkey FOREIGN KEY (link_id) REFERENCES onboarding_links(id) ON DELETE CASCADE;
alter table onboarding_anexos add constraint onboarding_anexos_onboarding_id_fkey FOREIGN KEY (onboarding_id) REFERENCES onboardings(id) ON DELETE SET NULL;
alter table onboarding_etapas add constraint onboarding_etapas_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table onboarding_etapas add constraint onboarding_etapas_onboarding_id_fkey FOREIGN KEY (onboarding_id) REFERENCES onboardings(id) ON DELETE CASCADE;
alter table onboarding_links add constraint onboarding_links_deal_id_fkey FOREIGN KEY (deal_id) REFERENCES deals(id) ON DELETE SET NULL;
alter table onboarding_links add constraint onboarding_links_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE;
alter table onboarding_links add constraint onboarding_links_onboarding_id_fkey FOREIGN KEY (onboarding_id) REFERENCES onboardings(id) ON DELETE SET NULL;
alter table onboardings add constraint onboardings_deal_id_fkey FOREIGN KEY (deal_id) REFERENCES deals(id) ON DELETE SET NULL;
alter table onboardings add constraint onboardings_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table orcamento_itens add constraint orcamento_itens_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table orcamento_itens add constraint orcamento_itens_orcamento_id_fkey FOREIGN KEY (orcamento_id) REFERENCES orcamentos_projetos(id) ON DELETE CASCADE;
alter table orcamentos_projetos add constraint orcamentos_projetos_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
alter table orcamentos_projetos add constraint orcamentos_projetos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table orcamentos_projetos add constraint orcamentos_projetos_projeto_id_fkey FOREIGN KEY (projeto_id) REFERENCES projetos(id) ON DELETE CASCADE;
alter table pagamentos_cronograma add constraint pagamentos_cronograma_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table pagamentos_cronograma add constraint pagamentos_cronograma_orcamento_id_fkey FOREIGN KEY (orcamento_id) REFERENCES orcamentos_projetos(id) ON DELETE CASCADE;
alter table pagamentos_cronograma add constraint pagamentos_cronograma_projeto_id_fkey FOREIGN KEY (projeto_id) REFERENCES projetos(id) ON DELETE CASCADE;
alter table parcelas add constraint parcelas_contrato_id_fkey FOREIGN KEY (contrato_id) REFERENCES contratos(id) ON DELETE CASCADE;
alter table parcelas add constraint parcelas_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table pessoas add constraint pessoas_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table pessoas add constraint pessoas_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE;
alter table pessoas add constraint pessoas_setor_id_fkey FOREIGN KEY (setor_id) REFERENCES setores(id) ON DELETE SET NULL;
alter table primeiro_acesso_log add constraint primeiro_acesso_log_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE SET NULL;
alter table produtos add constraint produtos_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES auth.users(id);
alter table produtos add constraint produtos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table profiles add constraint profiles_empresa_ativa_id_fkey FOREIGN KEY (empresa_ativa_id) REFERENCES empresas(id);
alter table profiles add constraint profiles_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table profiles add constraint profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table projeto_membros add constraint projeto_membros_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table projeto_membros add constraint projeto_membros_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table projeto_membros add constraint projeto_membros_projeto_id_fkey FOREIGN KEY (projeto_id) REFERENCES projetos(id) ON DELETE CASCADE;
alter table projeto_template_tasks add constraint projeto_template_tasks_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table projeto_template_tasks add constraint projeto_template_tasks_template_id_fkey FOREIGN KEY (template_id) REFERENCES projeto_templates(id) ON DELETE CASCADE;
alter table projeto_templates add constraint projeto_templates_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES auth.users(id);
alter table projeto_templates add constraint projeto_templates_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table projetos add constraint projetos_deal_id_fkey FOREIGN KEY (deal_id) REFERENCES deals(id) ON DELETE SET NULL;
alter table projetos add constraint projetos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table prospects add constraint prospects_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table prospects add constraint prospects_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id);
alter table prospects add constraint prospects_subido_por_fkey FOREIGN KEY (subido_por) REFERENCES auth.users(id);
alter table provisionamentos add constraint provisionamentos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE SET NULL;
alter table provisionamentos add constraint provisionamentos_origem_empresa_id_fkey FOREIGN KEY (origem_empresa_id) REFERENCES empresas(id) ON DELETE CASCADE;
alter table reembolso_pagamentos add constraint reembolso_pagamentos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table reembolso_pagamentos add constraint reembolso_pagamentos_pago_por_fkey FOREIGN KEY (pago_por) REFERENCES auth.users(id);
alter table reuniao_participantes add constraint reuniao_participantes_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table reuniao_participantes add constraint reuniao_participantes_pessoa_id_fkey FOREIGN KEY (pessoa_id) REFERENCES pessoas(id) ON DELETE CASCADE;
alter table roadmap_fases add constraint roadmap_fases_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table roadmap_fases add constraint roadmap_fases_projeto_id_fkey FOREIGN KEY (projeto_id) REFERENCES projetos(id) ON DELETE CASCADE;
alter table roadmap_marcos add constraint roadmap_marcos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table roadmap_marcos add constraint roadmap_marcos_fase_id_fkey FOREIGN KEY (fase_id) REFERENCES roadmap_fases(id) ON DELETE CASCADE;
alter table roadmap_marcos add constraint roadmap_marcos_projeto_id_fkey FOREIGN KEY (projeto_id) REFERENCES projetos(id) ON DELETE CASCADE;
alter table saas_contas add constraint saas_contas_cs_owner_fkey FOREIGN KEY (cs_owner) REFERENCES profiles(id);
alter table saas_contas add constraint saas_contas_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE;
alter table saas_faturas add constraint saas_faturas_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE;
alter table setores add constraint setores_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table socios add constraint socios_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table sprints add constraint sprints_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table sprints add constraint sprints_projeto_id_fkey FOREIGN KEY (projeto_id) REFERENCES projetos(id) ON DELETE CASCADE;
alter table stripe_assinaturas add constraint stripe_assinaturas_cliente_id_fkey FOREIGN KEY (cliente_id) REFERENCES stripe_clientes(id) ON DELETE SET NULL;
alter table stripe_assinaturas add constraint stripe_assinaturas_empresa_cliente_id_fkey FOREIGN KEY (empresa_cliente_id) REFERENCES empresas(id) ON DELETE SET NULL;
alter table stripe_assinaturas add constraint stripe_assinaturas_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE;
alter table stripe_clientes add constraint stripe_clientes_empresa_cliente_id_fkey FOREIGN KEY (empresa_cliente_id) REFERENCES empresas(id) ON DELETE SET NULL;
alter table stripe_clientes add constraint stripe_clientes_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE;
alter table stripe_clientes add constraint stripe_clientes_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE SET NULL;
alter table stripe_eventos add constraint stripe_eventos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE;
alter table stripe_pagamentos add constraint stripe_pagamentos_assinatura_id_fkey FOREIGN KEY (assinatura_id) REFERENCES stripe_assinaturas(id) ON DELETE SET NULL;
alter table stripe_pagamentos add constraint stripe_pagamentos_cliente_id_fkey FOREIGN KEY (cliente_id) REFERENCES stripe_clientes(id) ON DELETE SET NULL;
alter table stripe_pagamentos add constraint stripe_pagamentos_deal_id_fkey FOREIGN KEY (deal_id) REFERENCES deals(id) ON DELETE SET NULL;
alter table stripe_pagamentos add constraint stripe_pagamentos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE;
alter table tarefa_participantes add constraint tarefa_participantes_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table tarefa_participantes add constraint tarefa_participantes_tarefa_id_fkey FOREIGN KEY (tarefa_id) REFERENCES tasks(id) ON DELETE CASCADE;
alter table task_anexos add constraint task_anexos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table task_anexos add constraint task_anexos_task_id_fkey FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE;
alter table task_checklist add constraint task_checklist_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table task_checklist add constraint task_checklist_task_id_fkey FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE;
alter table task_links add constraint task_links_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table task_links add constraint task_links_task_id_fkey FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE;
alter table task_workspace add constraint task_workspace_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table task_workspace add constraint task_workspace_task_id_fkey FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE;
alter table tasks add constraint tasks_conteudo_id_fkey FOREIGN KEY (conteudo_id) REFERENCES conteudos(id) ON DELETE SET NULL;
alter table tasks add constraint tasks_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES auth.users(id);
alter table tasks add constraint tasks_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table tasks add constraint tasks_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE;
alter table tasks add constraint tasks_projeto_id_fkey FOREIGN KEY (projeto_id) REFERENCES projetos(id) ON DELETE SET NULL;
alter table tasks add constraint tasks_responsavel_fkey FOREIGN KEY (responsavel) REFERENCES auth.users(id);
alter table tasks add constraint tasks_sprint_id_fkey FOREIGN KEY (sprint_id) REFERENCES sprints(id) ON DELETE SET NULL;
alter table tasks add constraint tasks_template_id_fkey FOREIGN KEY (template_id) REFERENCES tasks(id) ON DELETE CASCADE;
alter table turmas add constraint turmas_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table usuario_empresas add constraint usuario_empresas_concedido_por_fkey FOREIGN KEY (concedido_por) REFERENCES profiles(id);
alter table usuario_empresas add constraint usuario_empresas_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE;
alter table usuario_empresas add constraint usuario_empresas_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table vagas add constraint vagas_cargo_id_fkey FOREIGN KEY (cargo_id) REFERENCES cargos(id) ON DELETE SET NULL;
alter table vagas add constraint vagas_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id);
alter table vagas add constraint vagas_setor_id_fkey FOREIGN KEY (setor_id) REFERENCES setores(id) ON DELETE SET NULL;
alter table webhook_api_keys add constraint webhook_api_keys_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES auth.users(id);
alter table webhook_api_keys add constraint webhook_api_keys_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE;
alter table whatsapp_instances add constraint whatsapp_instances_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE;
alter table whatsapp_messages add constraint whatsapp_messages_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE;
alter table whatsapp_messages add constraint whatsapp_messages_enviada_por_fkey FOREIGN KEY (enviada_por) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table whatsapp_messages add constraint whatsapp_messages_instance_id_fkey FOREIGN KEY (instance_id) REFERENCES whatsapp_instances(id) ON DELETE SET NULL;
alter table whatsapp_messages add constraint whatsapp_messages_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE SET NULL;
alter table whatsapp_messages add constraint whatsapp_messages_prospect_id_fkey FOREIGN KEY (prospect_id) REFERENCES prospects(id) ON DELETE SET NULL;

-- ── Índices ──
CREATE INDEX academy_executive_leads_empresa_idx ON public.academy_executive_leads USING btree (empresa_id);
CREATE INDEX app_erros_created_idx ON public.app_erros USING btree (created_at DESC);
CREATE INDEX app_erros_empresa_idx ON public.app_erros USING btree (empresa_id, created_at DESC);
CREATE INDEX automacoes_empresa_idx ON public.automacoes USING btree (empresa_id);
CREATE INDEX blog_posts_category_idx ON public.blog_posts USING btree (category_id);
CREATE INDEX blog_posts_status_pub_idx ON public.blog_posts USING btree (status, published_at DESC);
CREATE INDEX cadencia_passos_empresa_idx ON public.cadencia_passos USING btree (empresa_id);
CREATE INDEX cadencias_empresa_idx ON public.cadencias USING btree (empresa_id);
CREATE INDEX canais_estrategia_empresa_idx ON public.canais_estrategia USING btree (empresa_id);
CREATE INDEX candidatos_empresa_idx ON public.candidatos USING btree (empresa_id);
CREATE INDEX candidatos_vaga_idx ON public.candidatos USING btree (vaga_id);
CREATE INDEX cargos_empresa_idx ON public.cargos USING btree (empresa_id);
CREATE INDEX colab_ausencias_colab_idx ON public.colaborador_ausencias USING btree (colaborador_id);
CREATE INDEX colab_ausencias_empresa_idx ON public.colaborador_ausencias USING btree (empresa_id);
CREATE INDEX colab_aval_colab_idx ON public.colaborador_avaliacoes USING btree (colaborador_id);
CREATE INDEX colab_doc_colab_idx ON public.colaborador_documentos USING btree (colaborador_id);
CREATE INDEX colab_hist_colab_idx ON public.colaborador_historico USING btree (colaborador_id);
CREATE INDEX colab_pdi_colab_idx ON public.colaborador_pdi USING btree (colaborador_id);
CREATE INDEX colab_remun_colab_idx ON public.colaborador_remuneracao USING btree (colaborador_id);
CREATE INDEX colaboradores_empresa_idx ON public.colaboradores USING btree (empresa_id);
CREATE INDEX colaboradores_profile_idx ON public.colaboradores USING btree (profile_id);
CREATE INDEX colaboradores_setor_idx ON public.colaboradores USING btree (setor_id);
CREATE INDEX comentarios_empresa_idx ON public.comentarios USING btree (empresa_id);
CREATE INDEX idx_coment_entidade ON public.comentarios USING btree (entidade_tipo, entidade_id, created_at DESC);
CREATE INDEX conc_empresa_idx ON public.concorrentes USING btree (empresa_id);
CREATE INDEX cmh_empresa_idx ON public.conteudo_metricas_historico USING btree (empresa_id);
CREATE UNIQUE INDEX cmh_uidx ON public.conteudo_metricas_historico USING btree (conteudo_id, captured_on);
CREATE INDEX conteudo_midias_empresa_idx ON public.conteudo_midias USING btree (empresa_id);
CREATE INDEX conteudos_empresa_idx ON public.conteudos USING btree (empresa_id);
CREATE INDEX conteudos_formato_idx ON public.conteudos USING btree (formato_id);
CREATE INDEX conteudos_meta_account_idx ON public.conteudos USING btree (meta_account_id);
CREATE INDEX contratos_empresa_idx ON public.contratos USING btree (empresa_id);
CREATE INDEX idx_convites_empresa ON public.convites_lote USING btree (empresa_id, status);
CREATE INDEX copies_geradas_empresa_idx ON public.copies_geradas USING btree (empresa_id);
CREATE INDEX cotacoes_empresa_idx ON public.cotacoes USING btree (empresa_id);
CREATE INDEX idx_cotacoes_item ON public.cotacoes USING btree (item_orcamento_id);
CREATE INDEX idx_cotacoes_projeto ON public.cotacoes USING btree (projeto_id);
CREATE INDEX deals_empresa_idx ON public.deals USING btree (empresa_id);
CREATE INDEX discord_logs_empresa_idx ON public.discord_logs USING btree (empresa_id);
CREATE INDEX eventos_empresa_idx ON public.eventos USING btree (empresa_id);
CREATE INDEX fin_audit_mov_idx ON public.financeiro_auditoria USING btree (movimentacao_id);
CREATE INDEX financeiro_reservas_empresa_idx ON public.financeiro_reservas USING btree (empresa_id);
CREATE INDEX followups_empresa_idx ON public.followups USING btree (empresa_id);
CREATE INDEX formatos_empresa_idx ON public.formatos USING btree (empresa_id);
CREATE INDEX funis_empresa_idx ON public.funis USING btree (empresa_id);
CREATE INDEX gcl_empresa_idx ON public.google_calendar_links USING btree (empresa_id);
CREATE INDEX gcl_item_idx ON public.google_calendar_links USING btree (item_type, item_id);
CREATE INDEX google_tokens_empresa_idx ON public.google_tokens USING btree (empresa_id);
CREATE INDEX incentivo_premios_empresa_idx ON public.incentivo_premios USING btree (empresa_id);
CREATE INDEX incentivo_progresso_empresa_idx ON public.incentivo_progresso USING btree (empresa_id);
CREATE INDEX incentivo_progresso_inc_idx ON public.incentivo_progresso USING btree (incentivo_id);
CREATE INDEX incentivo_vencedores_empresa_idx ON public.incentivo_vencedores USING btree (empresa_id);
CREATE INDEX incentivos_empresa_idx ON public.incentivos USING btree (empresa_id);
CREATE INDEX ig_coment_conteudo_idx ON public.instagram_comentarios USING btree (conteudo_id);
CREATE UNIQUE INDEX ig_coment_uidx ON public.instagram_comentarios USING btree (empresa_id, ig_comment_id);
CREATE INDEX lead_anexos_empresa_idx ON public.lead_anexos USING btree (empresa_id);
CREATE INDEX lead_anexos_lead_idx ON public.lead_anexos USING btree (lead_id);
CREATE INDEX idx_la_lead_id_date ON public.lead_atividades USING btree (lead_id, created_at DESC);
CREATE INDEX lead_atividades_empresa_idx ON public.lead_atividades USING btree (empresa_id);
CREATE INDEX lead_cadencias_empresa_idx ON public.lead_cadencias USING btree (empresa_id);
CREATE INDEX idx_lpd_empresa ON public.lead_perda_diagnostico USING btree (empresa_id);
CREATE INDEX idx_lpd_lead ON public.lead_perda_diagnostico USING btree (lead_id);
CREATE INDEX idx_leads_canal ON public.leads USING btree (canal_id);
CREATE INDEX leads_empresa_idx ON public.leads USING btree (empresa_id);
CREATE INDEX mcp_api_keys_empresa_idx ON public.mcp_api_keys USING btree (empresa_id);
CREATE INDEX mcp_api_keys_hash_idx ON public.mcp_api_keys USING btree (key_hash);
CREATE INDEX mcp_chamadas_data ON public.mcp_chamadas USING btree (created_at DESC);
CREATE INDEX mcp_chamadas_empresa_data ON public.mcp_chamadas USING btree (empresa_id, created_at DESC);
CREATE INDEX mcp_oauth_tokens_access_idx ON public.mcp_oauth_tokens USING btree (access_token_hash);
CREATE INDEX mcp_oauth_tokens_refresh_idx ON public.mcp_oauth_tokens USING btree (refresh_token_hash);
CREATE INDEX meta_accounts_empresa_idx ON public.meta_accounts USING btree (empresa_id);
CREATE INDEX meta_dia_meta_data_idx ON public.meta_dia USING btree (meta_id, data);
CREATE INDEX meta_premiacoes_empresa_idx ON public.meta_premiacoes USING btree (empresa_id);
CREATE INDEX meta_tokens_empresa_idx ON public.meta_tokens USING btree (empresa_id);
CREATE INDEX metas_empresa_idx ON public.metas USING btree (empresa_id);
CREATE INDEX idx_miro_boards_projeto ON public.miro_boards USING btree (projeto_id);
CREATE INDEX miro_boards_empresa_idx ON public.miro_boards USING btree (empresa_id);
CREATE INDEX movimentacoes_empresa_idx ON public.movimentacoes USING btree (empresa_id);
CREATE UNIQUE INDEX uniq_mov_stripe_pagamento ON public.movimentacoes USING btree (stripe_pagamento_id) WHERE (stripe_pagamento_id IS NOT NULL);
CREATE INDEX idx_notas_pasta ON public.notas USING btree (pasta_id);
CREATE INDEX idx_notas_projeto ON public.notas USING btree (projeto_id);
CREATE INDEX idx_notas_tipo ON public.notas USING btree (tipo);
CREATE INDEX idx_np_nota ON public.notas_pessoas USING btree (nota_id);
CREATE INDEX idx_np_profile ON public.notas_pessoas USING btree (profile_id);
CREATE INDEX idx_notif_user ON public.notificacoes USING btree (user_id, lida, created_at DESC);
CREATE INDEX notificacoes_empresa_idx ON public.notificacoes USING btree (empresa_id);
CREATE INDEX oc_refresh_idx ON public.oauth_connections USING btree (expires_at) WHERE (status = 'ativo'::text);
CREATE INDEX onboarding_anexos_link_idx ON public.onboarding_anexos USING btree (link_id);
CREATE INDEX onboarding_anexos_onb_idx ON public.onboarding_anexos USING btree (onboarding_id);
CREATE INDEX onboarding_etapas_empresa_idx ON public.onboarding_etapas USING btree (empresa_id);
CREATE INDEX onboarding_links_empresa_idx ON public.onboarding_links USING btree (empresa_id);
CREATE INDEX onboarding_links_lead_idx ON public.onboarding_links USING btree (lead_id);
CREATE INDEX onboarding_links_token_idx ON public.onboarding_links USING btree (token);
CREATE INDEX onboardings_empresa_idx ON public.onboardings USING btree (empresa_id);
CREATE INDEX idx_orcamento_itens_orcamento ON public.orcamento_itens USING btree (orcamento_id);
CREATE INDEX orcamento_itens_empresa_idx ON public.orcamento_itens USING btree (empresa_id);
CREATE INDEX idx_orcamentos_projeto ON public.orcamentos_projetos USING btree (projeto_id);
CREATE INDEX orcamentos_projetos_empresa_idx ON public.orcamentos_projetos USING btree (empresa_id);
CREATE INDEX idx_pagamentos_orcamento ON public.pagamentos_cronograma USING btree (orcamento_id);
CREATE INDEX idx_pagamentos_projeto ON public.pagamentos_cronograma USING btree (projeto_id);
CREATE INDEX pagamentos_cronograma_empresa_idx ON public.pagamentos_cronograma USING btree (empresa_id);
CREATE INDEX parcelas_empresa_idx ON public.parcelas USING btree (empresa_id);
CREATE INDEX pessoas_empresa_idx ON public.pessoas USING btree (empresa_id);
CREATE INDEX idx_pa_log_email ON public.primeiro_acesso_log USING btree (lower(email), created_at DESC);
CREATE INDEX produtos_empresa_idx ON public.produtos USING btree (empresa_id);
CREATE INDEX idx_profiles_primeiro_acesso ON public.profiles USING btree (lower(email)) WHERE (primeiro_acesso_ate IS NOT NULL);
CREATE INDEX profiles_empresa_idx ON public.profiles USING btree (empresa_id);
CREATE INDEX projeto_membros_empresa_idx ON public.projeto_membros USING btree (empresa_id);
CREATE INDEX projeto_template_tasks_empresa_idx ON public.projeto_template_tasks USING btree (empresa_id);
CREATE INDEX projeto_templates_empresa_idx ON public.projeto_templates USING btree (empresa_id);
CREATE INDEX projetos_categoria_idx ON public.projetos USING btree (empresa_id, categoria);
CREATE INDEX projetos_empresa_idx ON public.projetos USING btree (empresa_id);
CREATE INDEX prospects_empresa_idx ON public.prospects USING btree (empresa_id);
CREATE INDEX idx_prov_email ON public.provisionamentos USING btree (lower(email));
CREATE INDEX idx_prov_etapa ON public.provisionamentos USING btree (origem_empresa_id, etapa);
CREATE INDEX reembolso_pagamentos_empresa_idx ON public.reembolso_pagamentos USING btree (empresa_id);
CREATE INDEX reuniao_participantes_empresa_idx ON public.reuniao_participantes USING btree (empresa_id);
CREATE INDEX idx_roadmap_fases_projeto ON public.roadmap_fases USING btree (projeto_id);
CREATE INDEX roadmap_fases_empresa_idx ON public.roadmap_fases USING btree (empresa_id);
CREATE INDEX idx_roadmap_marcos_fase ON public.roadmap_marcos USING btree (fase_id);
CREATE INDEX idx_roadmap_marcos_projeto ON public.roadmap_marcos USING btree (projeto_id);
CREATE INDEX roadmap_marcos_empresa_idx ON public.roadmap_marcos USING btree (empresa_id);
CREATE INDEX idx_saas_faturas_empresa ON public.saas_faturas USING btree (empresa_id);
CREATE INDEX idx_saas_faturas_status ON public.saas_faturas USING btree (status);
CREATE INDEX setores_empresa_idx ON public.setores USING btree (empresa_id);
CREATE INDEX socios_empresa_idx ON public.socios USING btree (empresa_id);
CREATE INDEX sprints_empresa_idx ON public.sprints USING btree (empresa_id);
CREATE INDEX idx_stripe_ass_empresa ON public.stripe_assinaturas USING btree (empresa_id, status);
CREATE INDEX idx_stripe_cli_email ON public.stripe_clientes USING btree (lower(email));
CREATE INDEX idx_stripe_pag_deal ON public.stripe_pagamentos USING btree (deal_id) WHERE (deal_id IS NOT NULL);
CREATE INDEX idx_stripe_pag_empresa_data ON public.stripe_pagamentos USING btree (empresa_id, pago_em DESC);
CREATE INDEX idx_tarefa_participantes_profile ON public.tarefa_participantes USING btree (profile_id);
CREATE INDEX idx_tarefa_participantes_tarefa ON public.tarefa_participantes USING btree (tarefa_id);
CREATE INDEX task_anexos_empresa_idx ON public.task_anexos USING btree (empresa_id);
CREATE INDEX task_checklist_empresa_idx ON public.task_checklist USING btree (empresa_id);
CREATE INDEX task_links_empresa_idx ON public.task_links USING btree (empresa_id);
CREATE INDEX task_workspace_empresa_idx ON public.task_workspace USING btree (empresa_id);
CREATE INDEX idx_tasks_conteudo_id ON public.tasks USING btree (conteudo_id);
CREATE INDEX idx_tasks_data_vencimento ON public.tasks USING btree (data_vencimento);
CREATE INDEX idx_tasks_lead_id ON public.tasks USING btree (lead_id);
CREATE INDEX idx_tasks_responsavel ON public.tasks USING btree (responsavel);
CREATE INDEX idx_tasks_tipo ON public.tasks USING btree (tipo);
CREATE INDEX tasks_empresa_idx ON public.tasks USING btree (empresa_id);
CREATE INDEX turmas_empresa_idx ON public.turmas USING btree (empresa_id);
CREATE INDEX vagas_empresa_idx ON public.vagas USING btree (empresa_id);
CREATE INDEX wi_empresa_idx ON public.whatsapp_instances USING btree (empresa_id);
CREATE INDEX wam_empresa_idx ON public.whatsapp_messages USING btree (empresa_id);
CREATE INDEX wam_lead_idx ON public.whatsapp_messages USING btree (lead_id);
CREATE INDEX wam_numero_idx ON public.whatsapp_messages USING btree (empresa_id, numero);
CREATE INDEX wam_prospect_idx ON public.whatsapp_messages USING btree (prospect_id);
CREATE UNIQUE INDEX wam_waid_uidx ON public.whatsapp_messages USING btree (instance_id, wa_message_id);

-- ── Funções ──

CREATE OR REPLACE FUNCTION public.audit_movimentacao()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if new.valor is distinct from old.valor then
    insert into public.financeiro_auditoria (empresa_id, movimentacao_id, campo, valor_anterior, valor_novo, usuario_id)
    values (new.empresa_id, new.id, 'valor', old.valor::text, new.valor::text, auth.uid());
  end if;
  if new.status is distinct from old.status then
    insert into public.financeiro_auditoria (empresa_id, movimentacao_id, campo, valor_anterior, valor_novo, usuario_id)
    values (new.empresa_id, new.id, 'status', old.status, new.status, auth.uid());
  end if;
  return new;
end; $function$
;

CREATE OR REPLACE FUNCTION public.blog_touch_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.candidatar_vaga(p_vaga_id uuid, p_nome text, p_email text DEFAULT NULL::text, p_telefone text DEFAULT NULL::text, p_cv_url text DEFAULT NULL::text, p_notas text DEFAULT NULL::text, p_origem text DEFAULT 'Página de carreiras'::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_empresa uuid; v_id uuid;
begin
  if coalesce(trim(p_nome), '') = '' then raise exception 'Nome obrigatório'; end if;
  select empresa_id into v_empresa from public.vagas where id = p_vaga_id and status = 'aberta';
  if v_empresa is null then raise exception 'Vaga não encontrada ou encerrada'; end if;
  insert into public.candidatos (vaga_id, nome, email, telefone, origem, cv_url, notas, etapa, empresa_id)
  values (p_vaga_id, trim(p_nome), nullif(trim(coalesce(p_email,'')),''), nullif(trim(coalesce(p_telefone,'')),''),
          coalesce(nullif(trim(coalesce(p_origem,'')),''), 'Página de carreiras'),
          nullif(trim(coalesce(p_cv_url,'')),''), nullif(trim(coalesce(p_notas,'')),''), 'triagem', v_empresa)
  returning id into v_id;
  return v_id;
end $function$
;

CREATE OR REPLACE FUNCTION public.carreiras(p_slug text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'empresa', (select jsonb_build_object('nome', e.nome, 'slug', e.slug, 'logo_url', e.logo_url)
                from public.empresas e where e.slug = p_slug),
    'vagas', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', v.id, 'titulo', v.titulo, 'descricao', v.descricao,
        'tipo_contratacao', v.tipo_contratacao, 'setor', s.nome, 'created_at', v.created_at
      ) order by v.created_at desc)
      from public.vagas v
      join public.empresas e on e.id = v.empresa_id
      left join public.setores s on s.id = v.setor_id
      where e.slug = p_slug and v.status = 'aberta'
    ), '[]'::jsonb)
  )
$function$
;

CREATE OR REPLACE FUNCTION public.colaborador_historico_trg()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if tg_op = 'INSERT' then
    insert into public.colaborador_historico (colaborador_id, tipo, descricao, data, empresa_id)
    values (new.id, 'admissao', 'Admissão registrada', coalesce(new.data_admissao, current_date), new.empresa_id);
  elsif tg_op = 'UPDATE' then
    if (new.cargo_id is distinct from old.cargo_id) or (coalesce(new.cargo_texto,'') is distinct from coalesce(old.cargo_texto,'')) then
      insert into public.colaborador_historico (colaborador_id, tipo, descricao, empresa_id)
      values (new.id, 'mudanca_cargo', coalesce(nullif(new.cargo_texto,''), 'Cargo atualizado'), new.empresa_id);
    end if;
    if new.status = 'desligado' and old.status is distinct from 'desligado' then
      insert into public.colaborador_historico (colaborador_id, tipo, descricao, data, empresa_id)
      values (new.id, 'desligamento', 'Desligamento', coalesce(new.data_desligamento, current_date), new.empresa_id);
    end if;
  end if;
  return new;
exception when others then return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.current_empresa_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ select coalesce(empresa_ativa_id, empresa_id) from public.profiles where id = auth.uid() $function$
;

CREATE OR REPLACE FUNCTION public.discord_deal_mudou()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'private', 'public', 'pg_catalog'
AS $function$
declare v_lead text;
begin
  if new.status is distinct from old.status and new.status in ('ganho', 'perdido') then
    select coalesce(l.empresa, l.nome, 'sem nome') into v_lead from leads l where l.id = new.lead_id;
    perform private.discord_enviar('pipeline',
      case when new.status = 'ganho' then '🏆 Deal ganho' else '❌ Deal perdido' end,
      '**' || coalesce(v_lead, 'cliente') || '** · ' || coalesce(new.titulo, 'sem título') ||
      case when new.valor is not null then E'\nValor: R$ ' || to_char(new.valor, 'FM999G999G990D00') else '' end,
      case when new.status = 'ganho' then 3066993 else 10038562 end);
  end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.e_da_ai_start()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select public.is_super_admin()
      or public.current_empresa_id() = (select id from public.empresas where slug = 'ai-start')
$function$
;

CREATE OR REPLACE FUNCTION public.empresas_disponiveis()
 RETURNS TABLE(id uuid, nome text, logo_url text, plano text, status text, created_at timestamp with time zone, usuarios bigint, ativa boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select e.id, e.nome, e.logo_url, e.plano::text, e.status::text, e.created_at,
         (select count(*) from (
            select p.id from profiles p where p.empresa_id = e.id
            union
            select ue.usuario_id from usuario_empresas ue where ue.empresa_id = e.id
          ) t),
         e.id = current_empresa_id()
  from empresas e
  where e.id in (select empresas_permitidas())
  order by e.nome
$function$
;

CREATE OR REPLACE FUNCTION public.empresas_permitidas()
 RETURNS SETOF uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select e.id from empresas e
  where coalesce((select super_admin from profiles where id = auth.uid()), false)
  union
  select empresa_id from profiles where id = auth.uid()
  union
  select empresa_id from usuario_empresas where usuario_id = auth.uid()
$function$
;

CREATE OR REPLACE FUNCTION public.exportar_schema_ponte(p_token text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'private', 'public', 'pg_catalog'
AS $function$
begin
  if p_token <> 'export-24set2026-8f3a1c' then raise exception 'token invalido'; end if;
  return private.exportar_schema();
end $function$
;

CREATE OR REPLACE FUNCTION public.gerar_mcp_key(p_nome text, p_empresa_id uuid DEFAULT NULL::uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare
  v_emp uuid;
  v_key text;
  v_hash text;
begin
  v_emp := coalesce(public.current_empresa_id(), p_empresa_id);
  if v_emp is null then
    raise exception 'empresa_id indeterminado';
  end if;
  v_key := 'cel_mcp_' || encode(gen_random_bytes(24), 'hex');
  v_hash := encode(digest(v_key, 'sha256'), 'hex');
  insert into public.mcp_api_keys (empresa_id, nome, key_hash, key_prefix, criado_por)
  values (v_emp, p_nome, v_hash, left(v_key, 16), auth.uid());
  return v_key;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.gerar_proxima_recorrencia()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  proxima_data DATE;
BEGIN
  -- Só age quando muda para 'concluido' e tem recorrência ativa
  IF NEW.status = 'concluido' AND OLD.status <> 'concluido'
     AND NEW.recorrencia IS NOT NULL AND NEW.recorrencia <> 'nenhuma' THEN

    proxima_data := CASE NEW.recorrencia
      WHEN 'diaria'   THEN COALESCE(NEW.data_vencimento, CURRENT_DATE) + INTERVAL '1 day'
      WHEN 'semanal'  THEN COALESCE(NEW.data_vencimento, CURRENT_DATE) + INTERVAL '7 days'
      WHEN 'quinzenal'THEN COALESCE(NEW.data_vencimento, CURRENT_DATE) + INTERVAL '14 days'
      WHEN 'mensal'   THEN COALESCE(NEW.data_vencimento, CURRENT_DATE) + INTERVAL '1 month'
      ELSE NULL
    END;

    IF proxima_data IS NOT NULL THEN
      INSERT INTO public.tasks (
        titulo, descricao, tipo, projeto_id, sprint_id, lead_id,
        responsavel, prioridade, status, data_vencimento,
        recorrencia, recorrencia_config, template_id, criado_por, observacoes
      ) VALUES (
        NEW.titulo, NEW.descricao, NEW.tipo, NEW.projeto_id, NEW.sprint_id, NEW.lead_id,
        NEW.responsavel, NEW.prioridade, 'pendente', proxima_data::DATE,
        NEW.recorrencia, NEW.recorrencia_config, COALESCE(NEW.template_id, NEW.id),
        NEW.criado_por, NEW.observacoes
      );
    END IF;
  END IF;

  RETURN NEW;
END $function$
;

CREATE OR REPLACE FUNCTION public.get_app_secret(p_name text)
 RETURNS text
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT value FROM private.secrets WHERE name = p_name;
$function$
;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  meta jsonb := NEW.raw_user_meta_data;
  v_empresa uuid;
  v_role text := COALESCE(meta->>'role', 'vendedor');
  v_nome text := COALESCE(meta->>'nome', split_part(NEW.email, '@', 1));
BEGIN
  IF COALESCE(meta->>'empresa_id', '') <> '' THEN
    v_empresa := (meta->>'empresa_id')::uuid;                  -- convidado
  ELSIF COALESCE(meta->>'empresa_nome', '') <> '' THEN
    INSERT INTO public.empresas (nome, status, plano)
    VALUES (meta->>'empresa_nome', 'ativa', COALESCE(meta->>'plano', 'trial'))
    RETURNING id INTO v_empresa;                               -- dono cria empresa
    v_role := 'admin';
  END IF;

  -- Fallback anti-órfão: sem empresa na metadata e só existe 1 empresa → usa ela.
  IF v_empresa IS NULL AND (SELECT count(*) FROM public.empresas) = 1 THEN
    SELECT id INTO v_empresa FROM public.empresas LIMIT 1;
  END IF;

  INSERT INTO public.profiles (id, nome, email, role, empresa_id)
  VALUES (NEW.id, v_nome, NEW.email, v_role, v_empresa)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;$function$
;

CREATE OR REPLACE FUNCTION public.has_app_secret(p_name text)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS(SELECT 1 FROM private.secrets WHERE name = p_name AND COALESCE(value,'') <> '');
$function$
;

CREATE OR REPLACE FUNCTION public.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  )
$function$
;

CREATE OR REPLACE FUNCTION public.is_gestor_projeto()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists(select 1 from public.profiles where id=auth.uid() and role in ('admin','socio')) or public.is_super_admin()
$function$
;

CREATE OR REPLACE FUNCTION public.is_membro_projeto(p_projeto uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists(select 1 from public.projeto_membros m where m.projeto_id=p_projeto and m.perfil_id=auth.uid())
$function$
;

CREATE OR REPLACE FUNCTION public.is_metas_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('admin','socio','diretora_comercial'));
$function$
;

CREATE OR REPLACE FUNCTION public.is_rh()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin','rh')
  )
$function$
;

CREATE OR REPLACE FUNCTION public.is_super_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT COALESCE((SELECT super_admin FROM public.profiles WHERE id = auth.uid()), false)
$function$
;

CREATE OR REPLACE FUNCTION public.lead_e_visivel(p_lead uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select public.ve_todos_os_leads()
      or p_lead is null
      or exists (select 1 from public.leads l
                 where l.id = p_lead
                   and (l.owner_id = auth.uid() or l.owner_id is null))
$function$
;

CREATE OR REPLACE FUNCTION public.listar_contas_ig()
 RETURNS TABLE(id uuid, ig_user_id text, ig_name text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select id, ig_user_id::text, ig_name
  from public.meta_accounts
  where empresa_id = public.current_empresa_id()
    and is_active = true
  order by updated_at desc
$function$
;

CREATE OR REPLACE FUNCTION public.marcar_onboarding_visto(p_visto boolean DEFAULT true)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  update public.profiles set onboarding_visto = coalesce(p_visto, true) where id = auth.uid();
$function$
;

CREATE OR REPLACE FUNCTION public.notificar_followup_whatsapp()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_secret text;
begin
  select value into v_secret from private.secrets where name = 'cron_tarefa_secret';
  perform net.http_post(
    url     := 'https://ibtxxduwighraaqahagn.supabase.co/functions/v1/notificar-followup',
    headers := jsonb_build_object('Content-Type', 'application/json', 'X-Cron-Secret', coalesce(v_secret, '')),
    body    := jsonb_build_object('followup_id', new.id)
  );
  return new;
exception when others then
  return new;  -- nunca bloqueia a criacao do follow-up
end;
$function$
;

CREATE OR REPLACE FUNCTION public.notificar_tarefa_app()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if new.responsavel is null then return new; end if;

  -- Na criação: não notifica auto-atribuição (criou a tarefa para si mesmo)
  if tg_op = 'INSERT' and new.responsavel = new.criado_por then
    return new;
  end if;

  insert into public.notificacoes (user_id, tipo, titulo, descricao, link, entidade_tipo, entidade_id, empresa_id)
  values (
    new.responsavel,
    'tarefa_atribuida',
    'Nova tarefa atribuída a você',
    new.titulo,
    '/tarefas?tarefa=' || new.id::text,
    'task',
    new.id,
    new.empresa_id
  );
  return new;
exception when others then
  return new;  -- nunca quebra o salvamento da tarefa
end $function$
;

CREATE OR REPLACE FUNCTION public.notificar_tarefa_whatsapp()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_secret text;
begin
  if new.responsavel is null then return new; end if;
  if new.tipo = 'crm_followup' and new.data_vencimento is not null and new.data_vencimento > current_date then
    return new;
  end if;
  select value into v_secret from private.secrets where name = 'cron_tarefa_secret';
  perform net.http_post(
    url     := 'https://ibtxxduwighraaqahagn.supabase.co/functions/v1/notificar-tarefa',
    headers := jsonb_build_object('Content-Type', 'application/json', 'X-Cron-Secret', coalesce(v_secret, '')),
    body    := jsonb_build_object('task_id', new.id)
  );
  return new;
exception when others then
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.notify_conteudo_aprovacao()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NEW.status = 'revisao' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'revisao') THEN
    INSERT INTO public.notificacoes (user_id, tipo, titulo, descricao, link, entidade_tipo, entidade_id)
    SELECT p.id, 'aprovacao_conteudo',
      'Conteúdo aguardando aprovação',
      COALESCE(NEW.titulo, 'Conteúdo') || ' está pronto para sua aprovação.',
      '/celeridade-marketing', 'conteudo', NEW.id
    FROM public.profiles p
    WHERE p.role IN ('admin', 'socio') AND p.ativo = true;
  END IF;
  RETURN NEW;
END $function$
;

CREATE OR REPLACE FUNCTION public.oauth_get_tokens(p_connection_id uuid)
 RETURNS TABLE(access_token_enc text, refresh_token_enc text)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT access_token_enc, refresh_token_enc FROM private.oauth_tokens WHERE connection_id = p_connection_id;
$function$
;

CREATE OR REPLACE FUNCTION public.oauth_save_tokens(p_connection_id uuid, p_access_enc text, p_refresh_enc text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  INSERT INTO private.oauth_tokens (connection_id, access_token_enc, refresh_token_enc, updated_at)
  VALUES (p_connection_id, p_access_enc, p_refresh_enc, now())
  ON CONFLICT (connection_id) DO UPDATE
    SET access_token_enc  = EXCLUDED.access_token_enc,
        refresh_token_enc = COALESCE(EXCLUDED.refresh_token_enc, private.oauth_tokens.refresh_token_enc),
        updated_at        = now();
END; $function$
;

CREATE OR REPLACE FUNCTION public.pessoas_pagantes()
 RETURNS TABLE(id uuid, nome text, origem text, ativo boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT s.id, s.nome, 'socio'::text AS origem, COALESCE(s.ativo, true) AS ativo
  FROM public.socios s
  WHERE s.empresa_id = public.current_empresa_id()
  UNION ALL
  SELECT c.id, c.nome, 'colaborador'::text AS origem,
         (COALESCE(c.status, 'ativo') = 'ativo') AS ativo
  FROM public.colaboradores c
  WHERE c.empresa_id = public.current_empresa_id()
$function$
;

CREATE OR REPLACE FUNCTION public.pode_criar_projeto()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists(select 1 from public.profiles where id=auth.uid() and role in ('admin','socio','diretora_comercial')) or public.is_super_admin()
$function$
;

CREATE OR REPLACE FUNCTION public.projeto_add_criador_membro()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is not null then
    insert into public.projeto_membros (projeto_id, perfil_id, papel, empresa_id)
    values (NEW.id, auth.uid(), 'Responsável', NEW.empresa_id)
    on conflict do nothing;
  end if;
  return NEW;
end $function$
;

CREATE OR REPLACE FUNCTION public.projeto_set_criador()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if NEW.criado_por is null then NEW.criado_por := auth.uid(); end if;
  return NEW;
end $function$
;

CREATE OR REPLACE FUNCTION public.protect_role_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Se o campo role está sendo alterado...
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    -- Verificar se o chamador é admin
    IF NOT EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    ) THEN
      RAISE EXCEPTION 'Acesso negado: apenas administradores podem alterar o campo role.';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.remuneracao_historico_trg()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_ant numeric;
begin
  select valor into v_ant from public.colaborador_remuneracao
    where colaborador_id = new.colaborador_id and id <> new.id
    order by created_at desc limit 1;
  insert into public.colaborador_historico (colaborador_id, tipo, descricao, valor_anterior, valor_novo, empresa_id)
  values (new.colaborador_id, 'ajuste_salarial', 'Remuneração registrada', v_ant, new.valor, new.empresa_id);
  return new;
exception when others then return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.rh_custo_pessoal()
 RETURNS TABLE(total numeric, clt numeric, pro_labore numeric, pj numeric, n integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select
    coalesce(sum(r.valor), 0),
    coalesce(sum(r.valor) filter (where r.tipo = 'salario_clt'), 0),
    coalesce(sum(r.valor) filter (where r.tipo = 'pro_labore'), 0),
    coalesce(sum(r.valor) filter (where r.tipo = 'nota_pj'), 0),
    count(*)::int
  from public.colaborador_remuneracao r
  join public.colaboradores c on c.id = r.colaborador_id
  where r.vigente = true
    and c.status <> 'desligado'
    and r.empresa_id = public.current_empresa_id()
    and (
      public.is_rh()
      or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin','socio'))
      or public.is_super_admin()
    )
$function$
;

CREATE OR REPLACE FUNCTION public.saas_acessos()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r jsonb;
begin
  if not public.is_super_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  with p as (
    select e.id as empresa_id, e.nome as empresa, e.plano, e.status,
           pr.id as user_id, pr.nome, pr.email, pr.role, pr.ativo,
           u.last_sign_in_at, u.created_at as convidado_em
    from public.empresas e
    join public.profiles pr on pr.empresa_id = e.id
    left join auth.users u on u.id = pr.id
    where not coalesce(pr.staff,false)
  ), agg as (
    select empresa_id, empresa, plano, status,
           count(*)                                                    as usuarios,
           count(*) filter (where ativo)                               as ativos,
           count(*) filter (where last_sign_in_at is null)             as nunca_entraram,
           count(*) filter (where last_sign_in_at > now()-interval '7 days')  as ativos_7d,
           max(last_sign_in_at)                                        as ultimo_login,
           coalesce(jsonb_agg(jsonb_build_object(
             'nome', nome, 'email', email, 'role', role, 'ativo', ativo,
             'ultimo_login', last_sign_in_at, 'convidado_em', convidado_em
           ) order by last_sign_in_at desc nulls last), '[]'::jsonb)    as pessoas
    from p group by 1,2,3,4
  )
  select coalesce(jsonb_agg(to_jsonb(agg) order by agg.ultimo_login desc nulls last), '[]'::jsonb)
    into r from agg;
  return r;
end $function$
;

CREATE OR REPLACE FUNCTION public.saas_alertas()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r jsonb;
begin
  if not public.is_super_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  with base as (
    select e.id, e.nome, e.status, e.plano, e.created_at, coalesce(c.health,'sem_dados') health, coalesce(c.onboarding_status,'pendente') onb, coalesce(c.interna,false) interna,
      (select max(d) from (
         select max(created_at) d from public.leads where empresa_id=e.id
         union all select max(created_at) from public.tasks where empresa_id=e.id
         union all select max(created_at) from public.eventos where empresa_id=e.id
         union all select max(created_at) from public.movimentacoes where empresa_id=e.id) s) ultima,
      (select count(*) filter (where p.ativo) from public.profiles p where p.empresa_id=e.id and not coalesce(p.staff,false)) ativos
    from public.empresas e left join public.saas_contas c on c.empresa_id=e.id
    where coalesce(c.interna,false) = false
  ), al as (
    select id, nome, 'inatividade' tipo, 'alta' sev, 'Sem atividade há ' || floor(extract(epoch from (now()-ultima))/86400)::int || ' dias' detalhe
      from base where status='ativa' and ultima is not null and ultima < now()-interval '14 days'
    union all
    select id, nome, 'sem_atividade', 'alta', 'Nenhuma atividade registrada ainda' from base where status='ativa' and ultima is null
    union all
    select id, nome, 'sem_usuarios', 'media', 'Sem usuários ativos' from base where status='ativa' and ativos = 0
    union all
    select id, nome, 'health_risco', 'alta', 'Saúde marcada como risco' from base where health='risco'
    union all
    select id, nome, 'onboarding_parado', 'media', 'Onboarding não concluído há mais de 14 dias' from base where onb <> 'concluido' and created_at < now()-interval '14 days' and status='ativa'
    union all
    select f.empresa_id, e.nome, 'fatura_atrasada', 'alta', 'Fatura atrasada: R$ ' || to_char(f.valor,'FM999G999G990D00')
      from public.saas_faturas f join public.empresas e on e.id=f.empresa_id
      where f.status='atrasado' or (f.status='pendente' and f.vencimento < current_date)
  )
  select coalesce(jsonb_agg(jsonb_build_object('empresa_id',id,'empresa',nome,'tipo',tipo,'severidade',sev,'detalhe',detalhe)),'[]'::jsonb) into r from al;
  return r;
end $function$
;

CREATE OR REPLACE FUNCTION public.saas_conta_detalhe(p_empresa_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r jsonb;
begin
  if not public.is_super_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select jsonb_build_object(
    'empresa', jsonb_build_object('id', e.id, 'nome', e.nome, 'slug', e.slug, 'plano', e.plano, 'status', e.status, 'logo_url', e.logo_url, 'criada_em', e.created_at),
    'conta', to_jsonb(c.*),
    'cs_owner', cs.nome,
    'uso_modulos', (select jsonb_build_object(
        'leads',(select count(*) from public.leads where empresa_id=e.id),
        'prospects',(select count(*) from public.prospects where empresa_id=e.id),
        'deals',(select count(*) from public.deals where empresa_id=e.id),
        'tarefas',(select count(*) from public.tasks where empresa_id=e.id),
        'projetos',(select count(*) from public.projetos where empresa_id=e.id),
        'memorias',(select count(*) from public.eventos where empresa_id=e.id),
        'mov_financeiras',(select count(*) from public.movimentacoes where empresa_id=e.id),
        'conteudos',(select count(*) from public.conteudos where empresa_id=e.id),
        'colaboradores',(select count(*) from public.colaboradores where empresa_id=e.id)
      )),
    'usuarios', (select coalesce(jsonb_agg(jsonb_build_object('nome',p.nome,'email',p.email,'role',p.role,'ativo',p.ativo,'ultimo_login',au.last_sign_in_at) order by au.last_sign_in_at desc nulls last),'[]'::jsonb)
                 from public.profiles p left join auth.users au on au.id=p.id where p.empresa_id=e.id and not coalesce(p.staff,false)),
    'faturas', (select coalesce(jsonb_agg(to_jsonb(ff.*) order by ff.competencia desc nulls last),'[]'::jsonb) from public.saas_faturas ff where ff.empresa_id=e.id),
    'eventos_recentes', (select coalesce(jsonb_agg(jsonb_build_object('titulo',ev.titulo,'tipo',ev.tipo,'data',ev.event_date) order by ev.event_date desc),'[]'::jsonb)
                         from (select titulo,tipo,event_date from public.eventos where empresa_id=e.id order by event_date desc limit 8) ev)
  ) into r
  from public.empresas e
  left join public.saas_contas c on c.empresa_id=e.id
  left join public.profiles cs on cs.id=c.cs_owner
  where e.id = p_empresa_id;
  if r is null then raise exception 'empresa não encontrada'; end if;
  return r;
end $function$
;

CREATE OR REPLACE FUNCTION public.saas_conta_salvar(p_empresa_id uuid, p_mrr numeric DEFAULT NULL::numeric, p_ciclo text DEFAULT NULL::text, p_data_inicio date DEFAULT NULL::date, p_cs_owner uuid DEFAULT NULL::uuid, p_health text DEFAULT NULL::text, p_segmento text DEFAULT NULL::text, p_onboarding_status text DEFAULT NULL::text, p_contato_nome text DEFAULT NULL::text, p_contato_email text DEFAULT NULL::text, p_contato_whatsapp text DEFAULT NULL::text, p_observacoes text DEFAULT NULL::text, p_plano text DEFAULT NULL::text, p_status text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not public.is_super_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.saas_contas(empresa_id) values (p_empresa_id) on conflict (empresa_id) do nothing;
  update public.saas_contas set
    mrr = coalesce(p_mrr, mrr), ciclo = coalesce(p_ciclo, ciclo), data_inicio = coalesce(p_data_inicio, data_inicio),
    cs_owner = coalesce(p_cs_owner, cs_owner), health = coalesce(p_health, health), segmento = coalesce(p_segmento, segmento),
    onboarding_status = coalesce(p_onboarding_status, onboarding_status), contato_nome = coalesce(p_contato_nome, contato_nome),
    contato_email = coalesce(p_contato_email, contato_email), contato_whatsapp = coalesce(p_contato_whatsapp, contato_whatsapp),
    observacoes = coalesce(p_observacoes, observacoes)
  where empresa_id = p_empresa_id;
  if p_plano is not null or p_status is not null then
    update public.empresas set plano = coalesce(p_plano, plano), status = coalesce(p_status, status) where id = p_empresa_id;
  end if;
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION public.saas_conta_seed()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  insert into public.saas_contas(empresa_id) values (new.id) on conflict (empresa_id) do nothing;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.saas_contas_listar()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
  if not public.is_super_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(row order by (row->>'criada_em')), '[]'::jsonb) into result from (
    select jsonb_build_object(
      'empresa_id', e.id, 'nome', e.nome, 'slug', e.slug, 'plano', e.plano, 'status', e.status,
      'logo_url', e.logo_url, 'criada_em', e.created_at, 'interna', coalesce(c.interna,false),
      'mrr', coalesce(c.mrr,0), 'ciclo', c.ciclo, 'data_inicio', c.data_inicio, 'health', coalesce(c.health,'sem_dados'),
      'segmento', c.segmento, 'onboarding_status', c.onboarding_status, 'cs_owner', cs.nome, 'cs_owner_id', c.cs_owner,
      'usuarios_total', u.total, 'usuarios_ativos', u.ativos, 'ultimo_login', u.ultimo_login,
      'ultima_atividade', act.ultima,
      'dias_inativo', case when act.ultima is null then null else floor(extract(epoch from (now()-act.ultima))/86400)::int end,
      'leads', cnt.leads, 'tarefas', cnt.tarefas, 'memorias', cnt.memorias, 'mov_financeiras', cnt.mov,
      'faturas_abertas', f.abertas, 'faturas_atrasadas', f.atrasadas
    ) as row
    from public.empresas e
    left join public.saas_contas c on c.empresa_id = e.id
    left join public.profiles cs on cs.id = c.cs_owner
    left join lateral (
      select count(*) total, count(*) filter (where p.ativo) ativos, max(au.last_sign_in_at) ultimo_login
      from public.profiles p left join auth.users au on au.id = p.id
      where p.empresa_id = e.id and not coalesce(p.staff,false)
    ) u on true
    left join lateral (
      select max(d) ultima from (
        select max(created_at) d from public.leads where empresa_id = e.id
        union all select max(created_at) from public.tasks where empresa_id = e.id
        union all select max(created_at) from public.eventos where empresa_id = e.id
        union all select max(created_at) from public.movimentacoes where empresa_id = e.id
        union all select max(created_at) from public.deals where empresa_id = e.id
        union all select max(created_at) from public.conteudos where empresa_id = e.id
        union all select max(created_at) from public.prospects where empresa_id = e.id
      ) s
    ) act on true
    left join lateral (
      select (select count(*) from public.leads where empresa_id=e.id) leads,
             (select count(*) from public.tasks where empresa_id=e.id) tarefas,
             (select count(*) from public.eventos where empresa_id=e.id) memorias,
             (select count(*) from public.movimentacoes where empresa_id=e.id) mov
    ) cnt on true
    left join lateral (
      select count(*) filter (where status='pendente' and (vencimento is null or vencimento >= current_date)) abertas,
             count(*) filter (where status='atrasado' or (status='pendente' and vencimento < current_date)) atrasadas
      from public.saas_faturas where empresa_id=e.id
    ) f on true
  ) q;
  return result;
end $function$
;

CREATE OR REPLACE FUNCTION public.saas_erros(p_dias integer DEFAULT 7)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r jsonb;
begin
  if not public.is_super_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  with e as (
    select left(coalesce(a.mensagem,''), 180) as mensagem,
           coalesce(a.rota,'—') as rota,
           a.tipo,
           count(*)                                   as ocorrencias,
           count(distinct a.user_id)                  as pessoas,
           count(distinct a.empresa_id)               as empresas,
           max(a.created_at)                          as ultimo,
           min(a.created_at)                          as primeiro,
           (array_agg(a.stack order by a.created_at desc))[1]      as stack,
           (array_agg(emp.nome order by a.created_at desc))[1]     as empresa_exemplo
    from public.app_erros a
    left join public.empresas emp on emp.id = a.empresa_id
    where a.created_at > now() - make_interval(days => greatest(p_dias,1))
    group by 1,2,3
  )
  select coalesce(jsonb_agg(to_jsonb(e) order by e.ultimo desc), '[]'::jsonb) into r from e;
  return r;
end $function$
;

CREATE OR REPLACE FUNCTION public.saas_fatura_baixar(p_id uuid, p_pago_em date DEFAULT CURRENT_DATE)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not public.is_super_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.saas_faturas set status='pago', pago_em=p_pago_em where id=p_id;
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION public.saas_fatura_salvar(p_id uuid DEFAULT NULL::uuid, p_empresa_id uuid DEFAULT NULL::uuid, p_competencia date DEFAULT NULL::date, p_descricao text DEFAULT NULL::text, p_valor numeric DEFAULT NULL::numeric, p_vencimento date DEFAULT NULL::date, p_status text DEFAULT NULL::text, p_metodo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid;
begin
  if not public.is_super_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_id is null then
    insert into public.saas_faturas(empresa_id,competencia,descricao,valor,vencimento,status,metodo)
    values (p_empresa_id,p_competencia,p_descricao,coalesce(p_valor,0),p_vencimento,coalesce(p_status,'pendente'),p_metodo)
    returning id into v_id;
  else
    update public.saas_faturas set
      competencia=coalesce(p_competencia,competencia), descricao=coalesce(p_descricao,descricao), valor=coalesce(p_valor,valor),
      vencimento=coalesce(p_vencimento,vencimento), status=coalesce(p_status,status), metodo=coalesce(p_metodo,metodo)
    where id=p_id returning id into v_id;
  end if;
  return jsonb_build_object('ok', true, 'id', v_id);
end $function$
;

CREATE OR REPLACE FUNCTION public.saas_faturas_listar(p_empresa_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r jsonb;
begin
  if not public.is_super_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',f.id,'empresa_id',f.empresa_id,'empresa',e.nome,'competencia',f.competencia,'descricao',f.descricao,
    'valor',f.valor,'vencimento',f.vencimento,'metodo',f.metodo,'pago_em',f.pago_em,
    'status', case when f.status='pendente' and f.vencimento < current_date then 'atrasado' else f.status end
  ) order by f.vencimento desc nulls last),'[]'::jsonb) into r
  from public.saas_faturas f join public.empresas e on e.id=f.empresa_id
  where p_empresa_id is null or f.empresa_id = p_empresa_id;
  return r;
end $function$
;

CREATE OR REPLACE FUNCTION public.saas_resumo()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r jsonb;
begin
  if not public.is_super_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  with base as (
    select e.id, e.status, e.plano, e.created_at, coalesce(c.mrr,0) mrr, coalesce(c.health,'sem_dados') health, coalesce(c.interna,false) interna,
      (select max(d) from (
         select max(created_at) d from public.leads where empresa_id=e.id
         union all select max(created_at) from public.tasks where empresa_id=e.id
         union all select max(created_at) from public.eventos where empresa_id=e.id
         union all select max(created_at) from public.movimentacoes where empresa_id=e.id) s) ultima
    from public.empresas e left join public.saas_contas c on c.empresa_id=e.id
  )
  select jsonb_build_object(
    'clientes_total', count(*) filter (where not interna),
    'clientes_ativos', count(*) filter (where not interna and status='ativa'),
    'em_trial', count(*) filter (where not interna and plano='trial'),
    'novos_30d', count(*) filter (where not interna and created_at > now()-interval '30 days'),
    'mrr_total', coalesce(sum(mrr) filter (where not interna and status='ativa'),0),
    'em_risco', count(*) filter (where not interna and status='ativa' and (health='risco' or ultima is null or ultima < now()-interval '14 days')),
    'faturas_atrasadas', (select count(*) from public.saas_faturas where status='atrasado' or (status='pendente' and vencimento < current_date)),
    'valor_atrasado', (select coalesce(sum(valor),0) from public.saas_faturas where status='atrasado' or (status='pendente' and vencimento < current_date))
  ) into r from base;
  return r;
end $function$
;

CREATE OR REPLACE FUNCTION public.saas_series(p_dias integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r jsonb; n int := greatest(coalesce(p_dias,30), 1);
begin
  if not public.is_super_admin() then raise exception 'forbidden' using errcode='42501'; end if;

  with dias as (
    select generate_series(
      (now() at time zone 'America/Sao_Paulo')::date - (n-1),
      (now() at time zone 'America/Sao_Paulo')::date,
      interval '1 day')::date as d
  ),
  -- Uma união só, para não repetir oito subconsultas quase iguais.
  fatos as (
    select 'leads'  as k, empresa_id, (created_at at time zone 'America/Sao_Paulo')::date as d from public.leads
    union all select 'tarefas',   empresa_id, (created_at at time zone 'America/Sao_Paulo')::date from public.tasks
    union all select 'notas',     empresa_id, (created_at at time zone 'America/Sao_Paulo')::date from public.notas
    union all select 'projetos',  empresa_id, (created_at at time zone 'America/Sao_Paulo')::date from public.projetos
    union all select 'prospects', empresa_id, (created_at at time zone 'America/Sao_Paulo')::date from public.prospects
    union all select 'erros',     empresa_id, (created_at at time zone 'America/Sao_Paulo')::date from public.app_erros
    union all select 'mcp',       empresa_id, (created_at at time zone 'America/Sao_Paulo')::date from public.mcp_chamadas
  ),
  janela as (select * from fatos where d >= (select min(d) from dias))
  select jsonb_build_object(
    'dias', (select jsonb_agg(to_char(d,'YYYY-MM-DD') order by d) from dias),
    'series', (
      select coalesce(jsonb_object_agg(k, arr), '{}'::jsonb) from (
        select k, jsonb_agg(coalesce(c,0) order by d) as arr
        from (
          select ks.k, dias.d, (select count(*) from janela j where j.k=ks.k and j.d=dias.d) as c
          from dias cross join (select distinct k from fatos) ks
        ) z group by k
      ) y
    ),
    'por_empresa', (
      select coalesce(jsonb_agg(x order by x->>'total' desc), '[]'::jsonb) from (
        select jsonb_build_object(
          'empresa', e.nome,
          'empresa_id', e.id,
          'interna', coalesce(c.interna,false),
          'total', (select count(*) from janela j where j.empresa_id=e.id and j.k<>'erros'),
          'erros', (select count(*) from janela j where j.empresa_id=e.id and j.k='erros'),
          'mcp',   (select count(*) from janela j where j.empresa_id=e.id and j.k='mcp'),
          'serie', (select jsonb_agg(cnt order by dd) from (
                      select dias.d as dd,
                             (select count(*) from janela j
                               where j.empresa_id=e.id and j.k<>'erros' and j.d=dias.d) as cnt
                      from dias) s)
        ) as x
        from public.empresas e
        left join public.saas_contas c on c.empresa_id=e.id
      ) w
    )
  ) into r;
  return r;
end $function$
;

CREATE OR REPLACE FUNCTION public.saas_touch_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin new.updated_at = now(); return new; end $function$
;

CREATE OR REPLACE FUNCTION public.saas_uso(p_dias integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r jsonb; d timestamptz := now() - make_interval(days => greatest(p_dias,1));
begin
  if not public.is_super_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  with u as (
    select e.id as empresa_id, e.nome as empresa, e.plano, e.status,
      (select count(*) from public.leads     l where l.empresa_id=e.id and l.created_at > d) as leads,
      (select count(*) from public.tasks     t where t.empresa_id=e.id and t.created_at > d) as tarefas,
      (select count(*) from public.notas     n where n.empresa_id=e.id and n.created_at > d) as notas,
      (select count(*) from public.projetos  pj where pj.empresa_id=e.id and pj.created_at > d) as projetos,
      (select count(*) from public.prospects ps where ps.empresa_id=e.id and ps.created_at > d) as prospects,
      (select count(*) from public.mcp_api_keys k where k.empresa_id=e.id and k.ativo)      as chaves_mcp,
      (select max(k.ultimo_uso) from public.mcp_api_keys k where k.empresa_id=e.id)         as mcp_ultimo_uso,
      (select count(distinct t.user_id) from public.mcp_oauth_tokens t
        where t.empresa_id=e.id and not t.revoked)                                          as mcp_oauth_ativos,
      (select max(t.created_at) from public.mcp_oauth_tokens t where t.empresa_id=e.id)     as mcp_visto_em,
      (select count(*) from public.mcp_chamadas c where c.empresa_id=e.id and c.created_at > d) as mcp_chamadas,
      (select count(*) from public.app_erros a where a.empresa_id=e.id and a.created_at > d) as erros
    from public.empresas e
  )
  select coalesce(jsonb_agg(to_jsonb(u) order by (u.leads+u.tarefas+u.notas+u.projetos) desc), '[]'::jsonb)
    into r from u;
  return r;
end $function$
;

CREATE OR REPLACE FUNCTION public.set_app_secret(p_name text, p_value text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  INSERT INTO private.secrets(name, value, updated_at) VALUES (p_name, p_value, now())
  ON CONFLICT (name) DO UPDATE SET value = EXCLUDED.value, updated_at = now();
$function$
;

CREATE OR REPLACE FUNCTION public.set_blog_cover()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  base text := 'https://ibtxxduwighraaqahagn.supabase.co/functions/v1/blog-cover?slug=';
begin
  if new.slug is not null and new.slug <> '' then
    if new.cover_image_url is null or new.cover_image_url = '' then
      new.cover_image_url := base || new.slug || '&v=2';
    end if;
    if new.og_image_url is null or new.og_image_url = '' then
      new.og_image_url := base || new.slug || '&v=2';
    end if;
  end if;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.set_blog_posts_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.set_tarefa_criado_por()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if new.criado_por is null then new.criado_por := auth.uid(); end if;
  return new;
end; $function$
;

CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.sync_lead_to_pessoa()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO pessoas (nome, email, telefone, empresa, categoria, lead_id, ativo)
    VALUES (NEW.nome, NEW.email, NEW.telefone, NEW.empresa,
            CASE WHEN NEW.status = 'ganho' THEN 'cliente' ELSE 'lead' END,
            NEW.id, true)
    ON CONFLICT (lead_id) DO NOTHING;
  ELSIF TG_OP = 'UPDATE' THEN
    UPDATE pessoas
    SET nome      = NEW.nome,
        email     = NEW.email,
        telefone  = NEW.telefone,
        empresa   = NEW.empresa,
        categoria = CASE WHEN NEW.status = 'ganho' THEN 'cliente' ELSE 'lead' END
    WHERE lead_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.tem_acesso_total()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from usuario_empresas ue
    where ue.usuario_id = auth.uid()
      and ue.empresa_id = current_empresa_id()
      and ue.acesso_total
  )
$function$
;

CREATE OR REPLACE FUNCTION public.trocar_empresa(p_empresa uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_nome text;
begin
  if p_empresa not in (select empresas_permitidas()) then
    raise exception 'Você não tem acesso a esta empresa';
  end if;
  select nome into v_nome from empresas where id = p_empresa;
  if v_nome is null then raise exception 'Empresa inexistente'; end if;
  update profiles set empresa_ativa_id = p_empresa where id = auth.uid();
  return p_empresa;
end $function$
;

CREATE OR REPLACE FUNCTION public.update_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ve_todos_os_leads()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select public.is_super_admin()
      or exists (select 1 from public.profiles
                 where id = auth.uid() and role = 'admin')
$function$
;

CREATE OR REPLACE FUNCTION public.wa_conversas()
 RETURNS TABLE(numero text, lead_id uuid, prospect_id uuid, nome text, ultima_msg text, ultima_tipo text, ultima_em timestamp with time zone, ultima_from_me boolean, total bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  WITH base AS (
    SELECT DISTINCT ON (m.numero)
      m.numero, m.lead_id, m.prospect_id,
      m.conteudo AS ultima_msg, m.tipo AS ultima_tipo,
      m.timestamp_wa AS ultima_em, m.from_me AS ultima_from_me, m.push_name
    FROM public.whatsapp_messages m
    ORDER BY m.numero, m.timestamp_wa DESC
  ),
  cnt AS (
    SELECT numero, count(*) AS total FROM public.whatsapp_messages GROUP BY numero
  )
  SELECT
    b.numero, b.lead_id, b.prospect_id,
    COALESCE(NULLIF(l.nome, ''), NULLIF(p.nome, ''), NULLIF(b.push_name, ''), b.numero) AS nome,
    b.ultima_msg, b.ultima_tipo, b.ultima_em, b.ultima_from_me, c.total
  FROM base b
  LEFT JOIN public.leads l     ON l.id = b.lead_id
  LEFT JOIN public.prospects p ON p.id = b.prospect_id
  LEFT JOIN cnt c              ON c.numero = b.numero
  ORDER BY b.ultima_em DESC;
$function$
;

CREATE OR REPLACE FUNCTION public.wa_match_contato(p_empresa uuid, p_numero text)
 RETURNS TABLE(lead_id uuid, prospect_id uuid)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH n AS (SELECT right(regexp_replace(p_numero, '\D', '', 'g'), 8) AS suf)
  SELECT
    (SELECT l.id FROM public.leads l, n
       WHERE l.empresa_id = p_empresa AND l.telefone IS NOT NULL
         AND length(regexp_replace(l.telefone, '\D', '', 'g')) >= 8
         AND right(regexp_replace(l.telefone, '\D', '', 'g'), 8) = n.suf
       ORDER BY l.updated_at DESC NULLS LAST, l.created_at DESC LIMIT 1),
    (SELECT pr.id FROM public.prospects pr, n
       WHERE pr.empresa_id = p_empresa AND pr.telefone IS NOT NULL
         AND length(regexp_replace(pr.telefone, '\D', '', 'g')) >= 8
         AND right(regexp_replace(pr.telefone, '\D', '', 'g'), 8) = n.suf
       ORDER BY pr.created_at DESC LIMIT 1);
$function$
;

CREATE OR REPLACE FUNCTION public.webhook_key_used(p_key_id uuid)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  UPDATE public.webhook_api_keys
  SET
    total_leads = total_leads + 1,
    ultimo_uso  = NOW()
  WHERE id = p_key_id;
$function$
;

CREATE OR REPLACE FUNCTION public.webhook_post_published(p_key_id uuid)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  UPDATE public.webhook_api_keys
  SET total_posts = total_posts + 1,
      ultimo_uso  = NOW()
  WHERE id = p_key_id;
$function$
;

-- ── Gatilhos ──
CREATE TRIGGER trg_blog_cover BEFORE INSERT OR UPDATE ON public.blog_posts FOR EACH ROW EXECUTE FUNCTION set_blog_cover();
CREATE TRIGGER trg_blog_posts_touch BEFORE UPDATE ON public.blog_posts FOR EACH ROW EXECUTE FUNCTION blog_touch_updated_at();
CREATE TRIGGER trg_blog_posts_updated_at BEFORE UPDATE ON public.blog_posts FOR EACH ROW EXECUTE FUNCTION set_blog_posts_updated_at();
CREATE TRIGGER remuneracao_historico_ins AFTER INSERT ON public.colaborador_remuneracao FOR EACH ROW EXECUTE FUNCTION remuneracao_historico_trg();
CREATE TRIGGER colaborador_historico_ins AFTER INSERT ON public.colaboradores FOR EACH ROW EXECUTE FUNCTION colaborador_historico_trg();
CREATE TRIGGER colaborador_historico_upd AFTER UPDATE ON public.colaboradores FOR EACH ROW EXECUTE FUNCTION colaborador_historico_trg();
CREATE TRIGGER conc_updated_at BEFORE UPDATE ON public.concorrentes FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_conteudo_aprovacao AFTER INSERT OR UPDATE OF status ON public.conteudos FOR EACH ROW EXECUTE FUNCTION notify_conteudo_aprovacao();
CREATE TRIGGER update_cotacoes_updated_at BEFORE UPDATE ON public.cotacoes FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER trg_discord_deal AFTER UPDATE ON public.deals FOR EACH ROW EXECUTE FUNCTION discord_deal_mudou();
CREATE TRIGGER trg_saas_conta_seed AFTER INSERT ON public.empresas FOR EACH ROW EXECUTE FUNCTION saas_conta_seed();
CREATE TRIGGER notificar_followup_trigger AFTER INSERT ON public.followups FOR EACH ROW EXECUTE FUNCTION notificar_followup_whatsapp();
CREATE TRIGGER sync_lead_to_pessoa_trigger AFTER INSERT OR UPDATE OF nome, email, telefone, empresa, status ON public.leads FOR EACH ROW EXECUTE FUNCTION sync_lead_to_pessoa();
CREATE TRIGGER update_miro_boards_updated_at BEFORE UPDATE ON public.miro_boards FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER audit_movimentacao_trigger AFTER UPDATE ON public.movimentacoes FOR EACH ROW EXECUTE FUNCTION audit_movimentacao();
CREATE TRIGGER update_orcamento_itens_updated_at BEFORE UPDATE ON public.orcamento_itens FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_orcamentos_projetos_updated_at BEFORE UPDATE ON public.orcamentos_projetos FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_pagamentos_updated_at BEFORE UPDATE ON public.pagamentos_cronograma FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER enforce_role_protection BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION protect_role_update();
CREATE TRIGGER trg_projeto_add_criador AFTER INSERT ON public.projetos FOR EACH ROW EXECUTE FUNCTION projeto_add_criador_membro();
CREATE TRIGGER trg_projeto_set_criador BEFORE INSERT ON public.projetos FOR EACH ROW EXECUTE FUNCTION projeto_set_criador();
CREATE TRIGGER trg_saas_contas_touch BEFORE UPDATE ON public.saas_contas FOR EACH ROW EXECUTE FUNCTION saas_touch_updated_at();
CREATE TRIGGER notificar_tarefa_app_insert AFTER INSERT ON public.tasks FOR EACH ROW EXECUTE FUNCTION notificar_tarefa_app();
CREATE TRIGGER notificar_tarefa_app_update AFTER UPDATE ON public.tasks FOR EACH ROW WHEN (((new.responsavel IS NOT NULL) AND (new.responsavel IS DISTINCT FROM old.responsavel))) EXECUTE FUNCTION notificar_tarefa_app();
CREATE TRIGGER notificar_tarefa_trigger AFTER INSERT ON public.tasks FOR EACH ROW EXECUTE FUNCTION notificar_tarefa_whatsapp();
CREATE TRIGGER notificar_tarefa_update_trigger AFTER UPDATE ON public.tasks FOR EACH ROW WHEN (((new.responsavel IS NOT NULL) AND (new.responsavel IS DISTINCT FROM old.responsavel))) EXECUTE FUNCTION notificar_tarefa_whatsapp();
CREATE TRIGGER set_tarefa_criado_por_trigger BEFORE INSERT ON public.tasks FOR EACH ROW EXECUTE FUNCTION set_tarefa_criado_por();
CREATE TRIGGER trg_gerar_proxima_recorrencia AFTER UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION gerar_proxima_recorrencia();

-- ── Row Level Security ──
alter table public.academy_executive_leads enable row level security;
alter table public.app_erros enable row level security;
alter table public.automacoes enable row level security;
alter table public.blog_authors enable row level security;
alter table public.blog_categories enable row level security;
alter table public.blog_posts enable row level security;
alter table public.blog_subscribers enable row level security;
alter table public.cadencia_passos enable row level security;
alter table public.cadencias enable row level security;
alter table public.canais_aquisicao enable row level security;
alter table public.canais_estrategia enable row level security;
alter table public.candidatos enable row level security;
alter table public.cargos enable row level security;
alter table public.colaborador_ausencias enable row level security;
alter table public.colaborador_avaliacoes enable row level security;
alter table public.colaborador_documentos enable row level security;
alter table public.colaborador_historico enable row level security;
alter table public.colaborador_pdi enable row level security;
alter table public.colaborador_remuneracao enable row level security;
alter table public.colaboradores enable row level security;
alter table public.comentarios enable row level security;
alter table public.concorrentes enable row level security;
alter table public.conteudo_metricas_historico enable row level security;
alter table public.conteudo_midias enable row level security;
alter table public.conteudo_workspace enable row level security;
alter table public.conteudos enable row level security;
alter table public.contratos enable row level security;
alter table public.convites_lote enable row level security;
alter table public.copies_geradas enable row level security;
alter table public.cotacoes enable row level security;
alter table public.deals enable row level security;
alter table public.discord_logs enable row level security;
alter table public.empresas enable row level security;
alter table public.eventos enable row level security;
alter table public.financeiro_auditoria enable row level security;
alter table public.financeiro_config enable row level security;
alter table public.financeiro_orcamento enable row level security;
alter table public.financeiro_reservas enable row level security;
alter table public.followups enable row level security;
alter table public.formatos enable row level security;
alter table public.funis enable row level security;
alter table public.google_calendar_links enable row level security;
alter table public.google_tokens enable row level security;
alter table public.incentivo_premios enable row level security;
alter table public.incentivo_progresso enable row level security;
alter table public.incentivo_vencedores enable row level security;
alter table public.incentivos enable row level security;
alter table public.instagram_comentarios enable row level security;
alter table public.lead_anexos enable row level security;
alter table public.lead_atividades enable row level security;
alter table public.lead_cadencias enable row level security;
alter table public.lead_perda_diagnostico enable row level security;
alter table public.leads enable row level security;
alter table public.mcp_api_keys enable row level security;
alter table public.mcp_chamadas enable row level security;
alter table public.mcp_oauth_clients enable row level security;
alter table public.mcp_oauth_codes enable row level security;
alter table public.mcp_oauth_tokens enable row level security;
alter table public.meta_accounts enable row level security;
alter table public.meta_categorias enable row level security;
alter table public.meta_dia enable row level security;
alter table public.meta_premiacoes enable row level security;
alter table public.meta_tokens enable row level security;
alter table public.metas enable row level security;
alter table public.miro_boards enable row level security;
alter table public.movimentacoes enable row level security;
alter table public.notas enable row level security;
alter table public.notas_pastas enable row level security;
alter table public.notas_pessoas enable row level security;
alter table public.notificacoes enable row level security;
alter table public.oauth_connections enable row level security;
alter table public.onboarding_anexos enable row level security;
alter table public.onboarding_etapas enable row level security;
alter table public.onboarding_links enable row level security;
alter table public.onboardings enable row level security;
alter table public.orcamento_itens enable row level security;
alter table public.orcamentos_projetos enable row level security;
alter table public.pagamentos_cronograma enable row level security;
alter table public.parcelas enable row level security;
alter table public.pessoas enable row level security;
alter table public.primeiro_acesso_log enable row level security;
alter table public.produtos enable row level security;
alter table public.profiles enable row level security;
alter table public.projeto_membros enable row level security;
alter table public.projeto_template_tasks enable row level security;
alter table public.projeto_templates enable row level security;
alter table public.projetos enable row level security;
alter table public.prospects enable row level security;
alter table public.provisionamentos enable row level security;
alter table public.reembolso_pagamentos enable row level security;
alter table public.reuniao_participantes enable row level security;
alter table public.roadmap_fases enable row level security;
alter table public.roadmap_marcos enable row level security;
alter table public.saas_contas enable row level security;
alter table public.saas_faturas enable row level security;
alter table public.setores enable row level security;
alter table public.socios enable row level security;
alter table public.sprints enable row level security;
alter table public.stripe_assinaturas enable row level security;
alter table public.stripe_clientes enable row level security;
alter table public.stripe_eventos enable row level security;
alter table public.stripe_pagamentos enable row level security;
alter table public.tarefa_participantes enable row level security;
alter table public.task_anexos enable row level security;
alter table public.task_checklist enable row level security;
alter table public.task_links enable row level security;
alter table public.task_workspace enable row level security;
alter table public.tasks enable row level security;
alter table public.turmas enable row level security;
alter table public.usuario_empresas enable row level security;
alter table public.vagas enable row level security;
alter table public.webhook_api_keys enable row level security;
alter table public.whatsapp_instances enable row level security;
alter table public.whatsapp_messages enable row level security;
create policy tenant_isolation on public.academy_executive_leads as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy app_erros_insert_proprio on public.app_erros as permissive for insert to authenticated with check (((user_id IS NULL) OR (user_id = auth.uid())));
create policy app_erros_select_super on public.app_erros as permissive for select to authenticated using (is_super_admin());
create policy auto_all on public.automacoes as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.automacoes as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy blog_authors_aistart_escreve on public.blog_authors as permissive for all to authenticated using (e_da_ai_start()) with check (e_da_ai_start());
create policy blog_authors_read on public.blog_authors as permissive for select to anon, authenticated using (true);
create policy blog_categories_aistart_escreve on public.blog_categories as permissive for all to authenticated using (e_da_ai_start()) with check (e_da_ai_start());
create policy blog_categories_read on public.blog_categories as permissive for select to anon, authenticated using (true);
create policy blog_posts_aistart_escreve on public.blog_posts as permissive for all to authenticated using (e_da_ai_start()) with check (e_da_ai_start());
create policy blog_posts_read_published on public.blog_posts as permissive for select to anon, authenticated using ((status = 'published'::text));
create policy blog_subscribers_aistart_le on public.blog_subscribers as permissive for all to authenticated using (e_da_ai_start()) with check (e_da_ai_start());
create policy blog_subscribers_insert on public.blog_subscribers as permissive for insert to anon, authenticated with check (true);
create policy cadp_all on public.cadencia_passos as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.cadencia_passos as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy cad_all on public.cadencias as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.cadencias as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy "canais da empresa" on public.canais_aquisicao as permissive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy tenant_isolation on public.canais_aquisicao as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy canais_rw on public.canais_estrategia as permissive for all to authenticated using (true) with check (true);
create policy canais_tenant on public.canais_estrategia as restrictive for all to authenticated using (((empresa_id = current_empresa_id()) OR is_super_admin())) with check (((empresa_id = current_empresa_id()) OR is_super_admin()));
create policy tenant_isolation on public.canais_estrategia as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy rh_tenant on public.candidatos as permissive for all to public using (((empresa_id = current_empresa_id()) AND (is_rh() OR tem_acesso_total() OR is_super_admin()))) with check (((empresa_id = current_empresa_id()) AND (is_rh() OR tem_acesso_total() OR is_super_admin())));
create policy tenant_isolation on public.candidatos as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy rh_tenant on public.cargos as permissive for all to public using (((empresa_id = current_empresa_id()) AND (is_rh() OR tem_acesso_total() OR is_super_admin()))) with check (((empresa_id = current_empresa_id()) AND (is_rh() OR tem_acesso_total() OR is_super_admin())));
create policy tenant_isolation on public.cargos as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy rh_tenant on public.colaborador_ausencias as permissive for all to public using (((empresa_id = current_empresa_id()) AND (is_rh() OR tem_acesso_total() OR is_super_admin()))) with check (((empresa_id = current_empresa_id()) AND (is_rh() OR tem_acesso_total() OR is_super_admin())));
create policy tenant_isolation on public.colaborador_ausencias as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy rh_tenant on public.colaborador_avaliacoes as permissive for all to public using (((empresa_id = current_empresa_id()) AND (is_rh() OR tem_acesso_total() OR is_super_admin()))) with check (((empresa_id = current_empresa_id()) AND (is_rh() OR tem_acesso_total() OR is_super_admin())));
create policy tenant_isolation on public.colaborador_avaliacoes as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy rh_tenant on public.colaborador_documentos as permissive for all to public using (((empresa_id = current_empresa_id()) AND (is_rh() OR tem_acesso_total() OR is_super_admin()))) with check (((empresa_id = current_empresa_id()) AND (is_rh() OR tem_acesso_total() OR is_super_admin())));
create policy tenant_isolation on public.colaborador_documentos as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy rh_tenant on public.colaborador_historico as permissive for all to public using (((empresa_id = current_empresa_id()) AND (is_rh() OR tem_acesso_total() OR is_super_admin()))) with check (((empresa_id = current_empresa_id()) AND (is_rh() OR tem_acesso_total() OR is_super_admin())));
create policy tenant_isolation on public.colaborador_historico as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy rh_tenant on public.colaborador_pdi as permissive for all to public using (((empresa_id = current_empresa_id()) AND (is_rh() OR tem_acesso_total() OR is_super_admin()))) with check (((empresa_id = current_empresa_id()) AND (is_rh() OR tem_acesso_total() OR is_super_admin())));
create policy tenant_isolation on public.colaborador_pdi as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy rh_tenant on public.colaborador_remuneracao as permissive for all to public using (((empresa_id = current_empresa_id()) AND (is_rh() OR tem_acesso_total() OR is_super_admin()))) with check (((empresa_id = current_empresa_id()) AND (is_rh() OR tem_acesso_total() OR is_super_admin())));
create policy tenant_isolation on public.colaborador_remuneracao as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy rh_tenant on public.colaboradores as permissive for all to public using (((empresa_id = current_empresa_id()) AND (is_rh() OR tem_acesso_total() OR is_super_admin()))) with check (((empresa_id = current_empresa_id()) AND (is_rh() OR tem_acesso_total() OR is_super_admin())));
create policy tenant_isolation on public.colaboradores as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy coment_all on public.comentarios as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.comentarios as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy conc_delete on public.concorrentes as permissive for delete to authenticated using (((empresa_id = current_empresa_id()) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::text, 'socio'::text])))))));
create policy conc_insert on public.concorrentes as permissive for insert to authenticated with check (((empresa_id = current_empresa_id()) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::text, 'socio'::text])))))));
create policy conc_select on public.concorrentes as permissive for select to authenticated using ((empresa_id = current_empresa_id()));
create policy conc_tenant on public.concorrentes as restrictive for all to authenticated using (((empresa_id = current_empresa_id()) OR is_super_admin()));
create policy conc_update on public.concorrentes as permissive for update to authenticated using (((empresa_id = current_empresa_id()) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::text, 'socio'::text])))))));
create policy tenant_isolation on public.concorrentes as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy cmh_tenant on public.conteudo_metricas_historico as permissive for all to authenticated using (((empresa_id = current_empresa_id()) OR is_super_admin())) with check (((empresa_id = current_empresa_id()) OR is_super_admin()));
create policy tenant_isolation on public.conteudo_metricas_historico as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy conteudo_midias_all on public.conteudo_midias as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.conteudo_midias as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy cw_all on public.conteudo_workspace as permissive for all to public using (true) with check (true);
create policy tenant_isolation on public.conteudo_workspace as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy conteudos_all on public.conteudos as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.conteudos as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy contratos_admin_socio_only on public.contratos as permissive for all to authenticated using ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::text, 'socio'::text])))))) with check ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::text, 'socio'::text]))))));
create policy tenant_isolation on public.contratos as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy convites_admin on public.convites_lote as permissive for all to authenticated using ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = auth.uid()) AND ((p.role = 'admin'::text) OR p.super_admin))))) with check ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = auth.uid()) AND ((p.role = 'admin'::text) OR p.super_admin)))));
create policy tenant_isolation on public.convites_lote as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy "Usuários autenticados inserem copies" on public.copies_geradas as permissive for insert to public with check ((auth.uid() IS NOT NULL));
create policy "Usuários autenticados leem copies" on public.copies_geradas as permissive for select to public using ((auth.uid() IS NOT NULL));
create policy copies_insert on public.copies_geradas as permissive for insert to public with check ((auth.uid() IS NOT NULL));
create policy copies_select on public.copies_geradas as permissive for select to public using ((auth.uid() IS NOT NULL));
create policy tenant_isolation on public.copies_geradas as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy cotacoes_all on public.cotacoes as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.cotacoes as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy deals_por_lead on public.deals as permissive for all to authenticated using (lead_e_visivel(lead_id)) with check (lead_e_visivel(lead_id));
create policy tenant_isolation on public.deals as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy "Usuários autenticados inserem logs Discord" on public.discord_logs as permissive for insert to public with check ((auth.uid() IS NOT NULL));
create policy "Usuários autenticados leem logs Discord" on public.discord_logs as permissive for select to public using ((auth.uid() IS NOT NULL));
create policy discord_insert on public.discord_logs as permissive for insert to public with check ((auth.uid() IS NOT NULL));
create policy discord_select on public.discord_logs as permissive for select to public using ((auth.uid() IS NOT NULL));
create policy tenant_isolation on public.discord_logs as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy empresas_select on public.empresas as permissive for select to authenticated using (((id = current_empresa_id()) OR is_super_admin()));
create policy empresas_super_write on public.empresas as permissive for all to authenticated using (is_super_admin()) with check (is_super_admin());
create policy eventos_all on public.eventos as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.eventos as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy fin_audit_select on public.financeiro_auditoria as permissive for select to authenticated using (((empresa_id = current_empresa_id()) OR is_super_admin()));
create policy tenant_isolation on public.financeiro_auditoria as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy fin_config_all on public.financeiro_config as permissive for all to authenticated using (((empresa_id = current_empresa_id()) OR is_super_admin())) with check (((empresa_id = current_empresa_id()) OR is_super_admin()));
create policy tenant_isolation on public.financeiro_config as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy fin_orc_all on public.financeiro_orcamento as permissive for all to authenticated using (((empresa_id = current_empresa_id()) OR is_super_admin())) with check (((empresa_id = current_empresa_id()) OR is_super_admin()));
create policy tenant_isolation on public.financeiro_orcamento as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy fin_reservas_all on public.financeiro_reservas as permissive for all to authenticated using (((empresa_id = current_empresa_id()) OR is_super_admin())) with check (((empresa_id = current_empresa_id()) OR is_super_admin()));
create policy tenant_isolation on public.financeiro_reservas as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy followups_diretoria_all on public.followups as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.followups as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy formatos_tenant on public.formatos as permissive for all to authenticated using (((empresa_id = current_empresa_id()) OR is_super_admin())) with check (((empresa_id = current_empresa_id()) OR is_super_admin()));
create policy tenant_isolation on public.formatos as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy funis_all on public.funis as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.funis as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy gcl_rw on public.google_calendar_links as permissive for all to authenticated using (true) with check (true);
create policy gcl_tenant on public.google_calendar_links as restrictive for all to authenticated using (((empresa_id = current_empresa_id()) OR is_super_admin())) with check (((empresa_id = current_empresa_id()) OR is_super_admin()));
create policy tenant_isolation on public.google_calendar_links as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy gt_own on public.google_tokens as permissive for all to authenticated using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
create policy tenant_isolation on public.google_tokens as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy incentivo_premios_read on public.incentivo_premios as permissive for select to authenticated using (true);
create policy incentivo_premios_write on public.incentivo_premios as permissive for all to authenticated using (is_metas_admin()) with check (is_metas_admin());
create policy tenant_isolation on public.incentivo_premios as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy incentivo_progresso_tenant on public.incentivo_progresso as permissive for all to authenticated using (((empresa_id = current_empresa_id()) OR is_super_admin())) with check (((empresa_id = current_empresa_id()) OR is_super_admin()));
create policy tenant_isolation on public.incentivo_progresso as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy incentivo_vencedores_read on public.incentivo_vencedores as permissive for select to authenticated using (true);
create policy incentivo_vencedores_write on public.incentivo_vencedores as permissive for all to authenticated using (is_metas_admin()) with check (is_metas_admin());
create policy tenant_isolation on public.incentivo_vencedores as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy incentivos_read on public.incentivos as permissive for select to authenticated using (true);
create policy incentivos_write on public.incentivos as permissive for all to authenticated using (is_metas_admin()) with check (is_metas_admin());
create policy tenant_isolation on public.incentivos as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy ig_coment_tenant on public.instagram_comentarios as permissive for all to authenticated using (((empresa_id = current_empresa_id()) OR is_super_admin())) with check (((empresa_id = current_empresa_id()) OR is_super_admin()));
create policy tenant_isolation on public.instagram_comentarios as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy lead_anexos_tenant on public.lead_anexos as permissive for all to authenticated using (((empresa_id = current_empresa_id()) OR is_super_admin())) with check (((empresa_id = current_empresa_id()) OR is_super_admin()));
create policy tenant_isolation on public.lead_anexos as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy lead_atividades_por_lead on public.lead_atividades as permissive for all to authenticated using (lead_e_visivel(lead_id)) with check (lead_e_visivel(lead_id));
create policy tenant_isolation on public.lead_atividades as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy lcad_all on public.lead_cadencias as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.lead_cadencias as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy lpd_all on public.lead_perda_diagnostico as permissive for all to public using (true) with check (true);
create policy tenant_isolation on public.lead_perda_diagnostico as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy leads_admin_tudo on public.leads as permissive for all to authenticated using (ve_todos_os_leads()) with check (ve_todos_os_leads());
create policy leads_insert_own on public.leads as permissive for insert to authenticated with check ((owner_id = auth.uid()));
create policy leads_vendedor_acquire on public.leads as permissive for update to authenticated using ((owner_id IS NULL)) with check ((owner_id = auth.uid()));
create policy leads_vendedor_select on public.leads as permissive for select to authenticated using (((owner_id IS NULL) OR (owner_id = auth.uid())));
create policy leads_vendedor_update_own on public.leads as permissive for update to authenticated using ((owner_id = auth.uid())) with check ((owner_id = auth.uid()));
create policy tenant_isolation on public.leads as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy mcp_keys_delete on public.mcp_api_keys as permissive for delete to authenticated using (((empresa_id = current_empresa_id()) OR is_super_admin()));
create policy mcp_keys_insert on public.mcp_api_keys as permissive for insert to authenticated with check (((empresa_id = current_empresa_id()) OR is_super_admin()));
create policy mcp_keys_select on public.mcp_api_keys as permissive for select to authenticated using (((empresa_id = current_empresa_id()) OR is_super_admin()));
create policy mcp_keys_update on public.mcp_api_keys as permissive for update to authenticated using (((empresa_id = current_empresa_id()) OR is_super_admin()));
create policy tenant_isolation on public.mcp_api_keys as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy mcp_chamadas_super_admin on public.mcp_chamadas as permissive for select to public using (is_super_admin());
create policy tenant_isolation on public.mcp_oauth_codes as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy tenant_isolation on public.mcp_oauth_tokens as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy ma_own on public.meta_accounts as permissive for all to authenticated using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
create policy tenant_isolation on public.meta_accounts as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy meta_categorias_read on public.meta_categorias as permissive for select to authenticated using (true);
create policy meta_categorias_write on public.meta_categorias as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.meta_categorias as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy meta_dia_read on public.meta_dia as permissive for select to authenticated using (true);
create policy meta_dia_write on public.meta_dia as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.meta_dia as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy meta_premiacoes_read on public.meta_premiacoes as permissive for select to authenticated using (true);
create policy meta_premiacoes_write on public.meta_premiacoes as permissive for all to authenticated using (is_metas_admin()) with check (is_metas_admin());
create policy tenant_isolation on public.meta_premiacoes as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy mt_own on public.meta_tokens as permissive for all to authenticated using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
create policy tenant_isolation on public.meta_tokens as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy metas_read on public.metas as permissive for select to authenticated using (true);
create policy metas_write on public.metas as permissive for all to authenticated using (is_metas_admin()) with check (is_metas_admin());
create policy tenant_isolation on public.metas as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy miro_privileged_all on public.miro_boards as permissive for all to authenticated using ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::text, 'socio'::text, 'diretora_comercial'::text])))))) with check ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::text, 'socio'::text, 'diretora_comercial'::text]))))));
create policy miro_vendedor_delete on public.miro_boards as permissive for delete to authenticated using (((NOT (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::text, 'socio'::text, 'diretora_comercial'::text])))))) AND (created_by = auth.uid())));
create policy miro_vendedor_insert on public.miro_boards as permissive for insert to authenticated with check (((NOT (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::text, 'socio'::text, 'diretora_comercial'::text])))))) AND (created_by = auth.uid())));
create policy miro_vendedor_select on public.miro_boards as permissive for select to authenticated using (((NOT (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::text, 'socio'::text, 'diretora_comercial'::text])))))) AND (created_by = auth.uid())));
create policy miro_vendedor_update on public.miro_boards as permissive for update to authenticated using (((NOT (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::text, 'socio'::text, 'diretora_comercial'::text])))))) AND (created_by = auth.uid()))) with check (((NOT (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::text, 'socio'::text, 'diretora_comercial'::text])))))) AND (created_by = auth.uid())));
create policy tenant_isolation on public.miro_boards as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy movimentacoes_admin_socio_only on public.movimentacoes as permissive for all to authenticated using ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::text, 'socio'::text])))))) with check ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::text, 'socio'::text]))))));
create policy tenant_isolation on public.movimentacoes as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy "notas da empresa" on public.notas as permissive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy tenant_isolation on public.notas as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy "pastas da empresa" on public.notas_pastas as permissive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy tenant_isolation on public.notas_pastas as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy "pessoas da empresa" on public.notas_pessoas as permissive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy tenant_isolation on public.notas_pessoas as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy notif_own on public.notificacoes as permissive for all to authenticated using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
create policy tenant_isolation on public.notificacoes as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy oc_tenant on public.oauth_connections as permissive for all to authenticated using (((empresa_id = current_empresa_id()) OR is_super_admin())) with check (((empresa_id = current_empresa_id()) OR is_super_admin()));
create policy tenant_isolation on public.oauth_connections as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy onboarding_anexos_diretoria_all on public.onboarding_anexos as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.onboarding_anexos as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy onboarding_etapas_diretoria_all on public.onboarding_etapas as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.onboarding_etapas as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy onboarding_links_diretoria_all on public.onboarding_links as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.onboarding_links as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy onboardings_diretoria_all on public.onboardings as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.onboardings as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy itens_all on public.orcamento_itens as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.orcamento_itens as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy orcamentos_all on public.orcamentos_projetos as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.orcamentos_projetos as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy pagamentos_all on public.pagamentos_cronograma as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.pagamentos_cronograma as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy parcelas_admin_socio_only on public.parcelas as permissive for all to authenticated using ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::text, 'socio'::text])))))) with check ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::text, 'socio'::text]))))));
create policy tenant_isolation on public.parcelas as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy pessoas_all on public.pessoas as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.pessoas as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy pa_log_admin on public.primeiro_acesso_log as permissive for select to authenticated using ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = auth.uid()) AND ((p.role = 'admin'::text) OR p.super_admin)))));
create policy tenant_isolation on public.primeiro_acesso_log as restrictive for all to public using (((empresa_id IS NULL) OR (empresa_id = current_empresa_id()))) with check (((empresa_id IS NULL) OR (empresa_id = current_empresa_id())));
create policy produtos_all on public.produtos as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.produtos as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy admin_update_profiles on public.profiles as permissive for update to authenticated using ((is_admin() OR (auth.uid() = id))) with check ((is_admin() OR (auth.uid() = id)));
create policy profiles_insert on public.profiles as permissive for insert to public with check ((auth.uid() IS NOT NULL));
create policy profiles_select on public.profiles as permissive for select to public using (true);
create policy tenant_isolation on public.profiles as restrictive for all to public using (((empresa_id = current_empresa_id()) OR (id = auth.uid()))) with check (((empresa_id = current_empresa_id()) OR (id = auth.uid())));
create policy pm_delete on public.projeto_membros as permissive for delete to authenticated using ((is_gestor_projeto() OR (pode_criar_projeto() AND is_membro_projeto(projeto_id))));
create policy pm_insert on public.projeto_membros as permissive for insert to authenticated with check ((is_gestor_projeto() OR (pode_criar_projeto() AND is_membro_projeto(projeto_id))));
create policy pm_select on public.projeto_membros as permissive for select to authenticated using ((is_gestor_projeto() OR is_membro_projeto(projeto_id)));
create policy pm_update on public.projeto_membros as permissive for update to authenticated using ((is_gestor_projeto() OR (pode_criar_projeto() AND is_membro_projeto(projeto_id))));
create policy tenant_isolation on public.projeto_membros as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy ptt_all on public.projeto_template_tasks as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.projeto_template_tasks as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy pt_all on public.projeto_templates as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.projeto_templates as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy projetos_delete on public.projetos as permissive for delete to authenticated using (is_gestor_projeto());
create policy projetos_insert on public.projetos as permissive for insert to authenticated with check (pode_criar_projeto());
create policy projetos_select on public.projetos as permissive for select to authenticated using ((is_gestor_projeto() OR is_membro_projeto(id) OR (criado_por = auth.uid())));
create policy projetos_update on public.projetos as permissive for update to authenticated using ((is_gestor_projeto() OR (is_membro_projeto(id) AND pode_criar_projeto()))) with check ((is_gestor_projeto() OR (is_membro_projeto(id) AND pode_criar_projeto())));
create policy tenant_isolation on public.projetos as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy prospects_privileged_all on public.prospects as permissive for all to authenticated using ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::text, 'socio'::text, 'diretora_comercial'::text])))))) with check ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::text, 'socio'::text, 'diretora_comercial'::text]))))));
create policy prospects_vendedor_acquire on public.prospects as permissive for update to authenticated using ((owner_id IS NULL)) with check ((owner_id = auth.uid()));
create policy prospects_vendedor_select on public.prospects as permissive for select to authenticated using (((owner_id IS NULL) OR (owner_id = auth.uid())));
create policy prospects_vendedor_update_own on public.prospects as permissive for update to authenticated using ((owner_id = auth.uid())) with check ((owner_id = auth.uid()));
create policy tenant_isolation on public.prospects as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy provisionamentos_admin_socio on public.provisionamentos as permissive for all to authenticated using ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = auth.uid()) AND (p.role = ANY (ARRAY['admin'::text, 'socio'::text])))))) with check ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = auth.uid()) AND (p.role = ANY (ARRAY['admin'::text, 'socio'::text]))))));
create policy tenant_isolation on public.provisionamentos as restrictive for all to public using ((origem_empresa_id = current_empresa_id())) with check ((origem_empresa_id = current_empresa_id()));
create policy rp_all on public.reembolso_pagamentos as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.reembolso_pagamentos as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy reuniao_part_all on public.reuniao_participantes as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.reuniao_participantes as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy roadmap_fases_all on public.roadmap_fases as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.roadmap_fases as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy roadmap_marcos_all on public.roadmap_marcos as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.roadmap_marcos as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy tenant_isolation on public.saas_contas as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy tenant_isolation on public.saas_faturas as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy setores_all on public.setores as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.setores as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy socios_diretoria_all on public.socios as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.socios as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy sprints_diretoria_all on public.sprints as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.sprints as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy stripe_assinaturas_admin_socio on public.stripe_assinaturas as permissive for all to authenticated using ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = auth.uid()) AND (p.role = ANY (ARRAY['admin'::text, 'socio'::text])))))) with check ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = auth.uid()) AND (p.role = ANY (ARRAY['admin'::text, 'socio'::text]))))));
create policy tenant_isolation on public.stripe_assinaturas as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy stripe_clientes_admin_socio on public.stripe_clientes as permissive for all to authenticated using ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = auth.uid()) AND (p.role = ANY (ARRAY['admin'::text, 'socio'::text])))))) with check ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = auth.uid()) AND (p.role = ANY (ARRAY['admin'::text, 'socio'::text]))))));
create policy tenant_isolation on public.stripe_clientes as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy stripe_eventos_admin_socio on public.stripe_eventos as permissive for all to authenticated using ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = auth.uid()) AND (p.role = ANY (ARRAY['admin'::text, 'socio'::text])))))) with check ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = auth.uid()) AND (p.role = ANY (ARRAY['admin'::text, 'socio'::text]))))));
create policy tenant_isolation on public.stripe_eventos as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy stripe_pagamentos_admin_socio on public.stripe_pagamentos as permissive for all to authenticated using ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = auth.uid()) AND (p.role = ANY (ARRAY['admin'::text, 'socio'::text])))))) with check ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = auth.uid()) AND (p.role = ANY (ARRAY['admin'::text, 'socio'::text]))))));
create policy tenant_isolation on public.stripe_pagamentos as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy tarefa_participantes_diretoria_all on public.tarefa_participantes as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.tarefa_participantes as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy ta_all on public.task_anexos as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.task_anexos as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy tc_all on public.task_checklist as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.task_checklist as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy tenant_isolation on public.task_links as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy tl_all on public.task_links as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.task_workspace as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy tw_all on public.task_workspace as permissive for all to authenticated using (true) with check (true);
create policy tasks_diretoria_all on public.tasks as permissive for all to authenticated using (true) with check (true);
create policy tenant_isolation on public.tasks as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy "Admin e sócios gerenciam turmas" on public.turmas as permissive for all to public using ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = auth.uid()) AND (p.role = ANY (ARRAY['admin'::text, 'socio'::text]))))));
create policy "Usuários autenticados leem turmas" on public.turmas as permissive for select to public using ((auth.uid() IS NOT NULL));
create policy tenant_isolation on public.turmas as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy turmas_all on public.turmas as permissive for all to public using ((auth.uid() IS NOT NULL));
create policy turmas_select on public.turmas as permissive for select to public using ((auth.uid() IS NOT NULL));
create policy ue_admin_gerencia on public.usuario_empresas as permissive for all to public using (is_super_admin()) with check (is_super_admin());
create policy ue_leio_o_meu on public.usuario_empresas as permissive for select to public using ((usuario_id = auth.uid()));
create policy rh_tenant on public.vagas as permissive for all to public using (((empresa_id = current_empresa_id()) AND (is_rh() OR tem_acesso_total() OR is_super_admin()))) with check (((empresa_id = current_empresa_id()) AND (is_rh() OR tem_acesso_total() OR is_super_admin())));
create policy tenant_isolation on public.vagas as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy tenant_isolation on public.webhook_api_keys as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy wak_delete on public.webhook_api_keys as permissive for delete to authenticated using (((empresa_id = current_empresa_id()) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::text, 'socio'::text])))))));
create policy wak_insert on public.webhook_api_keys as permissive for insert to authenticated with check (((empresa_id = current_empresa_id()) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::text, 'socio'::text])))))));
create policy wak_select on public.webhook_api_keys as permissive for select to authenticated using ((empresa_id = current_empresa_id()));
create policy wak_tenant_isolation on public.webhook_api_keys as restrictive for all to authenticated using (((empresa_id = current_empresa_id()) OR is_super_admin()));
create policy wak_update on public.webhook_api_keys as permissive for update to authenticated using (((empresa_id = current_empresa_id()) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::text, 'socio'::text])))))));
create policy tenant_isolation on public.whatsapp_instances as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy wi_tenant on public.whatsapp_instances as permissive for all to authenticated using (((empresa_id = current_empresa_id()) OR is_super_admin())) with check (((empresa_id = current_empresa_id()) OR is_super_admin()));
create policy tenant_isolation on public.whatsapp_messages as restrictive for all to public using ((empresa_id = current_empresa_id())) with check ((empresa_id = current_empresa_id()));
create policy wam_tenant on public.whatsapp_messages as permissive for all to authenticated using (((empresa_id = current_empresa_id()) OR is_super_admin())) with check (((empresa_id = current_empresa_id()) OR is_super_admin()));


-- ══════ SCHEMA PRIVATE ══════
create schema if not exists private;

-- ── Tipos ──

-- ── Sequências ──

-- ── Tabelas ──

create table if not exists private.discord_alertas_estado (
  chave text not null,
  detalhe text,
  enviado_em timestamp with time zone default now() not null
);

create table if not exists private.discord_canais (
  chave text not null,
  nome text not null,
  webhook_url text not null,
  ativo boolean default true not null,
  criado_em timestamp with time zone default now() not null
);

create table if not exists private.oauth_tokens (
  connection_id uuid not null,
  access_token_enc text,
  refresh_token_enc text,
  updated_at timestamp with time zone default now() not null
);

create table if not exists private.secrets (
  name text not null,
  value text not null,
  updated_at timestamp with time zone default now()
);

-- ── Chaves e restrições ──
alter table private.discord_alertas_estado add constraint discord_alertas_estado_pkey PRIMARY KEY (chave);
alter table private.discord_canais add constraint discord_canais_pkey PRIMARY KEY (chave);
alter table private.oauth_tokens add constraint oauth_tokens_pkey PRIMARY KEY (connection_id);
alter table private.secrets add constraint secrets_pkey PRIMARY KEY (name);
alter table private.oauth_tokens add constraint oauth_tokens_connection_id_fkey FOREIGN KEY (connection_id) REFERENCES oauth_connections(id) ON DELETE CASCADE;

-- ── Índices ──

-- ── Funções ──

CREATE OR REPLACE FUNCTION private.discord_alerta_novo(p_chave text, p_detalhe text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'private', 'pg_catalog'
AS $function$
declare v_anterior record;
begin
  if not exists (select 1 from private.discord_canais where chave = 'alertas' and ativo) then
    return false;
  end if;

  select * into v_anterior from private.discord_alertas_estado where chave = p_chave;
  if found and v_anterior.detalhe is not distinct from p_detalhe
     and v_anterior.enviado_em > now() - interval '24 hours' then
    return false;
  end if;

  insert into private.discord_alertas_estado (chave, detalhe, enviado_em)
  values (p_chave, p_detalhe, now())
  on conflict (chave) do update set detalhe = excluded.detalhe, enviado_em = now();
  return true;
end $function$
;

CREATE OR REPLACE FUNCTION private.discord_alertas()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'private', 'public', 'pg_catalog'
AS $function$
declare
  r record; v_det text; v_n integer := 0;
  v_empresa uuid := '461de511-079e-4bcd-b7c9-df60272afe35';
begin
  -- 1. Tokens do Instagram vencidos ou vencendo
  for r in
    select ig_name, expires_at,
           (expires_at < now()) vencido,
           greatest(0, extract(day from expires_at - now())::int) dias
    from meta_accounts
    where is_active and empresa_id = v_empresa and expires_at < now() + interval '7 days'
  loop
    v_det := r.ig_name || case when r.vencido then ' vencido' else ' vence em ' || r.dias || 'd' end;
    if private.discord_alerta_novo('meta:' || r.ig_name, v_det) then
      perform private.discord_enviar('alertas',
        case when r.vencido then '🔴 Token do Instagram vencido' else '🟡 Token do Instagram vencendo' end,
        'A conta **' || r.ig_name || '** ' ||
        case when r.vencido then 'está com o token vencido desde ' || to_char(r.expires_at at time zone 'America/Sao_Paulo', 'DD/MM')
             else 'vence em ' || r.dias || ' dias' end ||
        '. Sem reconectar em Integrações, nada publica e nenhuma métrica entra.',
        case when r.vencido then 15158332 else 16766720 end);
      v_n := v_n + 1;
    end if;
  end loop;

  -- 2. Conexões Google com erro ou token parado
  for r in
    select provider, display_name, status, last_error, expires_at
    from oauth_connections
    where empresa_id = v_empresa
      and (status <> 'ativo' or last_error is not null or expires_at < now() - interval '2 hours')
  loop
    v_det := r.provider || ':' || r.display_name || ':' || coalesce(r.status, '') || coalesce(left(r.last_error, 40), '');
    if private.discord_alerta_novo('oauth:' || r.provider || ':' || r.display_name, v_det) then
      perform private.discord_enviar('alertas', '🔴 Conexão ' || r.provider || ' com problema',
        'A conta **' || r.display_name || '** está como *' || coalesce(r.status, 'sem status') || '*' ||
        case when r.last_error is not null then E'\nÚltimo erro: ' || left(r.last_error, 300) else '' end,
        15158332);
      v_n := v_n + 1;
    end if;
  end loop;

  -- 3. Agendamento falhando (o banco é um só, então isto não tem empresa)
  for r in
    select j.jobname, count(*) falhas
    from cron.job_run_details d join cron.job j on j.jobid = d.jobid
    where d.status = 'failed' and d.start_time > now() - interval '6 hours'
    group by j.jobname
  loop
    v_det := r.jobname || ':' || r.falhas;
    if private.discord_alerta_novo('cron:' || r.jobname, v_det) then
      perform private.discord_enviar('alertas', '🔴 Agendamento falhando',
        '**' || r.jobname || '** falhou ' || r.falhas || ' vez(es) nas últimas 6 horas.', 15158332);
      v_n := v_n + 1;
    end if;
  end loop;

  -- 4. WhatsApp fora do ar
  for r in
    select instance_name, coalesce(numero, 'sem número') numero, status
    from whatsapp_instances
    where ativo and empresa_id = v_empresa
      and coalesce(status, '') not in ('conectado', 'open', 'connected')
  loop
    v_det := r.instance_name || ':' || coalesce(r.status, '');
    if private.discord_alerta_novo('whatsapp:' || r.instance_name, v_det) then
      perform private.discord_enviar('alertas', '🟡 WhatsApp desconectado',
        'A instância **' || r.numero || '** está em *' || coalesce(r.status, 'sem status') ||
        '*. Enquanto isso, nenhuma mensagem de cliente entra no CRM.', 16766720);
      v_n := v_n + 1;
    end if;
  end loop;

  return v_n;
end $function$
;

CREATE OR REPLACE FUNCTION private.discord_enviar(p_canal text, p_titulo text, p_texto text, p_cor integer DEFAULT 3447003, p_campos jsonb DEFAULT '[]'::jsonb)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'private', 'public', 'pg_catalog'
AS $function$
declare v_url text; v_id bigint;
begin
  select webhook_url into v_url from private.discord_canais where chave = p_canal and ativo;
  if v_url is null then return null; end if;   -- canal não configurado ainda: não faz nada

  select net.http_post(
    url     := v_url,
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body    := jsonb_build_object('embeds', jsonb_build_array(jsonb_build_object(
                 'title', left(p_titulo, 250),
                 'description', left(p_texto, 3800),
                 'color', p_cor,
                 'fields', p_campos,
                 'timestamp', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
                 'footer', jsonb_build_object('text', 'Celeridade OS')
               )))
  ) into v_id;
  return v_id;
end $function$
;

CREATE OR REPLACE FUNCTION private.discord_resumo_dia(p_momento text DEFAULT 'manha'::text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'private', 'public', 'pg_catalog'
AS $function$
declare
  v_empresa uuid := '461de511-079e-4bcd-b7c9-df60272afe35';
  v_hoje int; v_atraso int; v_feitas int; v_deals int; v_valor numeric; v_campos jsonb;
begin
  select count(*) into v_hoje from tasks
   where empresa_id = v_empresa and status <> 'concluido' and data_vencimento = current_date;
  select count(*) into v_atraso from tasks
   where empresa_id = v_empresa and status <> 'concluido' and data_vencimento < current_date;
  select count(*) into v_feitas from tasks
   where empresa_id = v_empresa and status = 'concluido' and data_conclusao::date = current_date;
  select count(*), coalesce(sum(valor), 0) into v_deals, v_valor from deals d
   join leads l on l.id = d.lead_id
   where d.empresa_id = v_empresa and d.status = 'aberto' and l.status in ('negociacao', 'proposta');

  v_campos := jsonb_build_array(
    jsonb_build_object('name', 'Para hoje',   'value', v_hoje::text,   'inline', true),
    jsonb_build_object('name', 'Atrasadas',   'value', v_atraso::text, 'inline', true),
    jsonb_build_object('name', 'Concluídas',  'value', v_feitas::text, 'inline', true),
    jsonb_build_object('name', 'Em negociação', 'value', v_deals || ' deals · R$ ' ||
       to_char(v_valor, 'FM999G999G990D00'), 'inline', false));

  return private.discord_enviar('hoje',
    case when p_momento = 'manha' then '☀️ Bom dia. O dia em números' else '🌙 Fechamento do dia' end,
    case when p_momento = 'manha'
         then 'O que está na mesa hoje.'
         else 'O que saiu e o que ficou.' end,
    5793266, v_campos);
end $function$
;

CREATE OR REPLACE FUNCTION private.exportar_schema()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare ddl text := ''; r record; cols text; esquemas text[] := array['public','private']; e text;
begin
  ddl := E'-- ══════════════════════════════════════════════════════════\n';
  ddl := ddl || E'-- Esquema completo do Celeridade OS (projeto ERP AI Start)\n';
  ddl := ddl || format(E'-- Gerado a partir do banco de produção em %s.\n', to_char(now() at time zone 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI'));
  ddl := ddl || E'-- Cobre os schemas public e private, mais a lista de agendamentos.\n';
  ddl := ddl || E'-- Regerado por private.exportar_schema().\n';
  ddl := ddl || E'-- ══════════════════════════════════════════════════════════\n\n-- ── Extensões ──\n';
  for r in select extname, n.nspname from pg_extension e2 join pg_namespace n on n.oid=e2.extnamespace where extname <> 'plpgsql' order by extname loop
    ddl := ddl || format('create extension if not exists %I with schema %I;', r.extname, r.nspname) || E'\n';
  end loop;

  foreach e in array esquemas loop
    ddl := ddl || format(E'\n\n-- ══════ SCHEMA %s ══════\n', upper(e));
    ddl := ddl || format(E'create schema if not exists %I;\n', e);

    ddl := ddl || E'\n-- ── Tipos ──\n';
    for r in select t.typname, string_agg(quote_literal(en.enumlabel), ', ' order by en.enumsortorder) rotulos
             from pg_type t join pg_enum en on en.enumtypid=t.oid join pg_namespace n on n.oid=t.typnamespace
             where n.nspname=e group by t.typname order by t.typname loop
      ddl := ddl || format('create type %I.%I as enum (%s);', e, r.typname, r.rotulos) || E'\n';
    end loop;

    ddl := ddl || E'\n-- ── Sequências ──\n';
    for r in select sequencename from pg_sequences where schemaname=e order by sequencename loop
      ddl := ddl || format('create sequence if not exists %I.%I;', e, r.sequencename) || E'\n';
    end loop;

    ddl := ddl || E'\n-- ── Tabelas ──\n';
    for r in select c.oid, c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
             where n.nspname=e and c.relkind='r' order by c.relname loop
      select string_agg(format('  %I %s%s%s', a.attname, format_type(a.atttypid, a.atttypmod),
               case when d.adbin is not null then ' default ' || pg_get_expr(d.adbin, d.adrelid) else '' end,
               case when a.attnotnull then ' not null' else '' end), E',\n' order by a.attnum)
        into cols from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum
        where a.attrelid=r.oid and a.attnum>0 and not a.attisdropped;
      ddl := ddl || format(E'\ncreate table if not exists %I.%I (\n%s\n);\n', e, r.relname, cols);
    end loop;

    ddl := ddl || E'\n-- ── Chaves e restrições ──\n';
    for r in select conrelid::regclass::text tabela, conname, pg_get_constraintdef(oid) def
             from pg_constraint where connamespace = e::regnamespace
             order by case contype when 'p' then 1 when 'u' then 2 when 'c' then 3 else 4 end, conrelid::regclass::text, conname loop
      ddl := ddl || format('alter table %s add constraint %I %s;', r.tabela, r.conname, r.def) || E'\n';
    end loop;

    ddl := ddl || E'\n-- ── Índices ──\n';
    for r in select indexdef from pg_indexes i where schemaname=e
             and not exists (select 1 from pg_constraint c where c.conname=i.indexname and c.connamespace = e::regnamespace)
             order by tablename, indexname loop
      ddl := ddl || r.indexdef || E';\n';
    end loop;

    ddl := ddl || E'\n-- ── Funções ──\n';
    for r in select pg_get_functiondef(p.oid) def from pg_proc p join pg_namespace n on n.oid=p.pronamespace
             where n.nspname=e and p.prokind in ('f','p') order by p.proname loop
      ddl := ddl || E'\n' || r.def || E';\n';
    end loop;

    ddl := ddl || E'\n-- ── Gatilhos ──\n';
    for r in select pg_get_triggerdef(t.oid) def from pg_trigger t join pg_class c on c.oid=t.tgrelid
             join pg_namespace n on n.oid=c.relnamespace where n.nspname=e and not t.tgisinternal
             order by c.relname, t.tgname loop
      ddl := ddl || r.def || E';\n';
    end loop;

    ddl := ddl || E'\n-- ── Row Level Security ──\n';
    for r in select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
             where n.nspname=e and c.relkind='r' and c.relrowsecurity order by c.relname loop
      ddl := ddl || format('alter table %I.%I enable row level security;', e, r.relname) || E'\n';
    end loop;
    for r in select tablename, policyname, permissive, roles, cmd, qual, with_check from pg_policies
             where schemaname=e order by tablename, policyname loop
      ddl := ddl || format('create policy %I on %I.%I as %s for %s to %s%s%s;',
        r.policyname, e, r.tablename, lower(r.permissive), lower(r.cmd), array_to_string(r.roles, ', '),
        case when r.qual is not null then ' using (' || r.qual || ')' else '' end,
        case when r.with_check is not null then ' with check (' || r.with_check || ')' else '' end) || E'\n';
    end loop;
  end loop;

  ddl := ddl || E'\n\n-- ══════ AGENDAMENTOS (pg_cron) ══════\n';
  for r in select jobname, schedule, command, active from cron.job order by jobid loop
    ddl := ddl || format('-- %s (%s)%s', r.jobname, r.schedule, case when r.active then '' else ' [DESLIGADO]' end) || E'\n';
    ddl := ddl || format('-- select cron.schedule(%L, %L, %L);', r.jobname, r.schedule, trim(r.command)) || E'\n';
  end loop;

  return ddl;
end $function$
;

-- ── Gatilhos ──

-- ── Row Level Security ──


-- ══════ AGENDAMENTOS (pg_cron) ══════
-- discord-news-bot-daily (0 23 * * *) [DESLIGADO]
-- select cron.schedule('discord-news-bot-daily', '0 23 * * *', '
  select net.http_post(
    url := ''https://ibtxxduwighraaqahagn.supabase.co/functions/v1/discord-news-bot'',
    body := ''{}''::jsonb
  ) as request_id;
');
-- publicar-agendados-job (*/15 * * * *)
-- select cron.schedule('publicar-agendados-job', '*/15 * * * *', '
  SELECT net.http_post(
    url     := ''https://ibtxxduwighraaqahagn.supabase.co/functions/v1/publicar-agendados'',
    headers := jsonb_build_object(
      ''Content-Type'', ''application/json'',
      ''X-Cron-Secret'', (SELECT value FROM private.secrets WHERE name = ''cron_publicar_secret'')
    ),
    body    := ''{}''::jsonb
  );
');
-- oauth-token-refresh (*/30 * * * *)
-- select cron.schedule('oauth-token-refresh', '*/30 * * * *', '
  SELECT net.http_post(
    url := ''https://ibtxxduwighraaqahagn.supabase.co/functions/v1/token-refresh-cron'',
    headers := jsonb_build_object(
      ''Content-Type'', ''application/json'',
      ''X-Cron-Secret'', (SELECT value FROM private.secrets WHERE name = ''cron_oauth_refresh_secret'')
    ),
    body := ''{}''::jsonb
  );
');
-- instagram-insights-job (0 */2 * * *)
-- select cron.schedule('instagram-insights-job', '0 */2 * * *', '
  SELECT net.http_post(
    url     := ''https://ibtxxduwighraaqahagn.supabase.co/functions/v1/instagram-insights-cron'',
    headers := jsonb_build_object(
      ''Content-Type'', ''application/json'',
      ''X-Cron-Secret'', (SELECT value FROM private.secrets WHERE name = ''cron_insights_secret'')
    ),
    body    := ''{}''::jsonb
  );
');
-- followup-lembrete-job (0 11 * * *)
-- select cron.schedule('followup-lembrete-job', '0 11 * * *', '
  select net.http_post(
    url     := ''https://ibtxxduwighraaqahagn.supabase.co/functions/v1/notificar-followup'',
    headers := jsonb_build_object(''Content-Type'', ''application/json'', ''X-Cron-Secret'', (select value from private.secrets where name = ''cron_tarefa_secret'')),
    body    := ''{"modo":"lembrete"}''::jsonb
  );
');
-- followup-task-lembrete-job (0 11 * * *)
-- select cron.schedule('followup-task-lembrete-job', '0 11 * * *', '
  select net.http_post(
    url     := ''https://ibtxxduwighraaqahagn.supabase.co/functions/v1/notificar-tarefa'',
    headers := jsonb_build_object(''Content-Type'', ''application/json'', ''X-Cron-Secret'', (select value from private.secrets where name = ''cron_tarefa_secret'')),
    body    := ''{"modo":"lembrete"}''::jsonb
  );
');
-- discord-alertas (*/30 * * * *)
-- select cron.schedule('discord-alertas', '*/30 * * * *', 'select private.discord_alertas();');
-- discord-resumo-manha (30 11 * * 1-5)
-- select cron.schedule('discord-resumo-manha', '30 11 * * 1-5', 'select private.discord_resumo_dia(''manha'');');
-- discord-resumo-tarde (0 21 * * 1-5)
-- select cron.schedule('discord-resumo-tarde', '0 21 * * 1-5', 'select private.discord_resumo_dia(''tarde'');');
