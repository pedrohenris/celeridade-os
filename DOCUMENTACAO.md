# Celeridade OS — Documentação Completa

> **Executive OS by AI Start** · Versão atual em produção: https://frontend-iota-lovat-53.vercel.app
>
> _Última atualização: 2026-05-26_

---

## Índice

1. [Visão Geral do Produto](#1-visão-geral-do-produto)
2. [Stack Tecnológica](#2-stack-tecnológica)
3. [Arquitetura do Sistema](#3-arquitetura-do-sistema)
4. [Banco de Dados](#4-banco-de-dados)
5. [Módulos — Guia de Uso](#5-módulos--guia-de-uso)
6. [Integrações Externas](#6-integrações-externas)
7. [Controle de Acesso e Roles](#7-controle-de-acesso-e-roles)
8. [Estrutura de Arquivos](#8-estrutura-de-arquivos)
9. [Variáveis de Ambiente](#9-variáveis-de-ambiente)
10. [Deploy e Infraestrutura](#10-deploy-e-infraestrutura)
11. [Decisões Técnicas](#11-decisões-técnicas)
12. [Próximos Passos](#12-próximos-passos)

---

## 1. Visão Geral do Produto

O **Celeridade OS** é um ERP (Enterprise Resource Planning) operacional desenvolvido sob medida para a **AI Start** — empresa de treinamento e consultoria em Inteligência Artificial. O sistema centraliza operações comerciais, gestão de projetos, marketing de conteúdo, finanças, memória organizacional e rotina da equipe em uma única interface.

### Problema que resolve

Antes do sistema, a AI Start operava com ferramentas desconectadas: CRM no Notion, tarefas no WhatsApp, finanças em planilhas, conteúdo no Trello, histórico na cabeça do Pedro. O Celeridade OS unifica tudo com automações entre módulos — ex.: fechar um deal cria automaticamente o projeto, onboarding, contrato e parcelas.

### Público principal

- **Pedro Henrique** (CEO/Admin) — acesso total a todos os módulos
- **Sócios** — acesso a todos os módulos exceto configuração de usuários
- **Diretora Comercial** — acesso ao CRM completo de todos os vendedores, Ranking, Tarefas, Prospecção e Boards. Cria tarefas para a equipe comercial e gerencia pipelines.
- **Vendedores** — acesso apenas a CRM (apenas leads próprios), Prospecção, Tarefas e Boards próprios

---

## 2. Stack Tecnológica

### Frontend
| Tecnologia | Versão | Uso |
|---|---|---|
| **React** | 18 | Framework principal |
| **Vite** | 5.4 | Build tool + dev server |
| **Tailwind CSS** | 3 | Estilização (tema customizado dark) |
| **React Router** | v6 | Roteamento SPA |
| **@hello-pangea/dnd** | 18 | Drag-and-drop (Kanban) |
| **Chart.js + react-chartjs-2** | 4 | Gráficos de performance |
| **TipTap** | 3 | Editor rich-text (task workspace) |
| **React Big Calendar** | — | Calendário de conteúdo |
| **React Flow** | — | Mapas mentais |
| **react-konva** | — | Canvas dos Celeridade Boards (estilo Miro) |

### Backend (BaaS)
| Tecnologia | Uso |
|---|---|
| **Supabase** | Banco PostgreSQL + Auth + Storage + Edge Functions |
| **Supabase Auth** | Autenticação com email/senha |
| **Supabase Storage** | Arquivos de tasks (`task-files`), imagens dos boards (`board-images`) |
| **Supabase Edge Functions** | Funções privilegiadas com `service_role` (ex: `create-user`) |
| **PostgreSQL** | Banco principal com 35+ tabelas |
| **Row Level Security (RLS)** | Segurança por role no banco |

### Integrações Externas
| Integração | Autenticação | Uso |
|---|---|---|
| **Instagram Graph API** | OAuth 2.0 PKCE | Insights, posts, métricas |
| **Google Calendar API** | Google Identity Services | Sincronizar conteúdos |
| **Meta Business API** | App Token | Publicação de posts |

### Hospedagem
| Serviço | Uso |
|---|---|
| **Vercel** | Deploy do frontend (produção) |
| **Supabase Cloud** | Banco + Auth (região us-west-2) |

---

## 3. Arquitetura do Sistema

```
┌─────────────────────────────────────────────────────────────────┐
│                        BROWSER (SPA)                            │
│                                                                 │
│  React 18 + Vite + Tailwind                                     │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐        │
│  │ Sidebar  │  │  Topbar  │  │  Layout  │  │  Router  │        │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘        │
│                                                                 │
│  PÁGINAS: Dashboard · CRM · Projetos · Tarefas · Marketing     │
│           Memória · Financeiro · Onboarding · Prospecção        │
│           MeuPerfil · GerenciarUsuários                         │
│                                                                 │
│  ESTADO GLOBAL: useAuth (Context API)                           │
│  → user, profile, role, loading, signIn, signOut               │
│                                                                 │
└────────────────────────┬────────────────────────────────────────┘
                         │ supabase-js (REST + Realtime)
                         │
┌────────────────────────▼────────────────────────────────────────┐
│                      SUPABASE CLOUD                              │
│                                                                 │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐  │
│  │ PostgreSQL   │  │     Auth     │  │   Storage            │  │
│  │ 30+ tabelas  │  │ (email/pass) │  │   task-files bucket  │  │
│  └──────────────┘  └──────────────┘  └──────────────────────┘  │
│                                                                 │
│  Row Level Security ativo em todas as tabelas                   │
│  Triggers automáticos:                                          │
│    · on_auth_user_created → cria profiles                       │
│    · sync_lead_to_pessoa → sincroniza leads ↔ pessoas           │
│    · trg_gerar_proxima_recorrencia → replica tasks recorrentes  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
                         │
          ┌──────────────┼──────────────┐
          │              │              │
   ┌──────▼──────┐ ┌────▼─────┐ ┌─────▼──────┐
   │  Instagram  │ │  Google  │ │    Meta    │
   │  Graph API  │ │ Calendar │ │ Business   │
   └─────────────┘ └──────────┘ └────────────┘
```

### Fluxo de Autenticação

1. Usuário acessa `/login` → preenche email e senha
2. `supabase.auth.signInWithPassword()` retorna `session` + `user`
3. `useAuth` busca `profiles` pelo `user.id` → carrega `role` (admin/sócio/vendedor)
4. `ProtectedRoute` verifica se há sessão ativa; `RoleRoute` verifica se o role tem acesso à rota
5. Sidebar filtra os itens de navegação pelo `MENU_PERMISSIONS[role]`

### Automação em Cascata (ao fechar deal)

```
fechar deal (status=ganho)
  └→ cria projetos (tabela projetos)
      └→ cria onboarding (tabela onboardings + etapas)
          └→ cria contrato (tabela contratos)
              └→ cria parcelas mensais (tabela parcelas)
                  └→ registra evento na Memória (tabela eventos, tipo=venda_ganha)
```

---

## 4. Banco de Dados

### Visão geral das tabelas

#### Comercial / CRM
| Tabela | Descrição |
|---|---|
| `leads` | Leads do pipeline comercial. Campos principais: nome, empresa, status, temperatura, owner_id, funi_id, **`pipeline`** (nome do pipeline; default `'Principal'`) |
| `deals` | Oportunidades vinculadas a leads. Campos: lead_id, produto, valor, status, data_fechamento |
| `funis` | Etapas customizáveis do pipeline (nome, ordem, cor, tipo, **`pipeline`**). Cada pipeline tem seu próprio conjunto de etapas |
| `produtos` | Catálogo de produtos/serviços (nome, descrição, preço_base, emoji, cor) |
| `prospects` | Prospecção pré-CRM (sem pipeline). Convertidos em leads pelo vendedor |
| `followups` | Follow-ups agendados vinculados a leads/prospects |

#### Projetos / Tarefas
| Tabela | Descrição |
|---|---|
| `projetos` | Projetos ativos. Campos: nome, cliente, deal_id, status, data_inicio, data_fim |
| `sprints` | Sprints de cada projeto com datas e status |
| `tasks` | Tarefas unificadas (projeto/follow-up CRM/avulsa). Suporte a recorrência e template |
| `task_workspace` | Conteúdo da área de trabalho de cada task (documento JSON, mapa mental, checklist) |
| `task_anexos` | Arquivos anexados a tasks (storage path no Supabase Storage) |
| `task_links` | Links externos vinculados a tasks |
| `task_checklist` | Itens de checklist drag-and-drop por task |
| `projeto_membros` | Equipe de cada projeto (projeto_id, perfil_id, papel) |

#### Financeiro
| Tabela | Descrição |
|---|---|
| `contratos` | Contratos vinculados a deals (cliente, valor_total, produto, status) |
| `parcelas` | Parcelas mensais de contratos (número, valor, vencimento, status de pagamento) |
| `movimentacoes` | Movimentações financeiras gerais (entrada/saída, categoria, forma de pagamento, `pago_por` aceita UUIDs de sócios ou string especial `'aistart'`) |

#### Boards (Celeridade Boards — canvas estilo Miro)
| Tabela | Descrição |
|---|---|
| `miro_boards` | Boards (quadros) com canvas em JSON (`canvas_data`). Campos: titulo, projeto_id (opcional), created_by, canvas_data, created_at |

#### Marketing
| Tabela | Descrição |
|---|---|
| `conteudos` | Peças de conteúdo (título, tipo, canal, pilar, status, datas, KPIs, roteiro, copy, legenda) |
| `conteudo_midias` | Arquivos de mídia vinculados a conteúdos |
| `copies_geradas` | Copies geradas por IA para produtos |

#### Memória Organizacional
| Tabela | Descrição |
|---|---|
| `eventos` | Timeline unificada da empresa. Tipos: sessao_ia, projeto_pausado, duvida_aberta, reuniao, venda_ganha, etc. |
| `pessoas` | Contatos/pessoas da empresa. Categorias: interno, lead, cliente, parceiro, mentor, fornecedor |
| `setores` | Setores da organização (vinculados a pessoas e eventos) |

#### Autenticação / Usuários
| Tabela | Descrição |
|---|---|
| `profiles` | Perfis dos usuários. Campos: nome, email, **role** (`admin`/`socio`/`diretora_comercial`/`vendedor`), cargo, bio, metas, avatar_url, ativo. Constraint `profiles_role_check` controla valores aceitos |
| `google_tokens` | Tokens de acesso ao Google Calendar por usuário |
| `meta_tokens` | Tokens de acesso ao Instagram Graph API por usuário |
| `meta_accounts` | Contas Instagram conectadas por usuário |

#### Onboarding / Educação
| Tabela | Descrição |
|---|---|
| `onboardings` | Processos de onboarding vinculados a deals |
| `onboarding_etapas` | Etapas do onboarding com status de conclusão |
| `turmas` | Turmas de treinamento (SHIFT, IGNITE, etc.) |

### Triggers automáticos do banco

```sql
-- 1. Cria profile automaticamente ao criar usuário no Auth
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- 2. Sincroniza leads ↔ pessoas (ao criar/atualizar lead, cria/atualiza pessoa)
CREATE TRIGGER sync_lead_to_pessoa_trigger
  AFTER INSERT OR UPDATE ON leads
  FOR EACH ROW EXECUTE FUNCTION sync_lead_to_pessoa();
  -- Ao fechar lead como ganho: pessoa.categoria = 'cliente'

-- 3. Gera próxima ocorrência de task recorrente ao concluir
CREATE TRIGGER trg_gerar_proxima_recorrencia
  AFTER UPDATE ON tasks
  FOR EACH ROW EXECUTE FUNCTION gerar_proxima_recorrencia();
  -- diária: +1 dia | semanal: +7 dias | quinzenal: +14 dias | mensal: +1 mês
```

### Políticas de Row Level Security

Todas as tabelas têm RLS ativo. Padrão geral:
- **Admin/Sócio**: acesso total (SELECT/INSERT/UPDATE/DELETE)
- **Vendedor em leads**: vê apenas `owner_id = auth.uid()` ou `owner_id IS NULL`
- **Profiles**: qualquer autenticado lê, só o próprio usuário edita o seu
- **Dados públicos** (funis, produtos, setores, etc.): qualquer autenticado tem acesso total

---

## 5. Módulos — Guia de Uso

### 5.1 Dashboard

**Rota:** `/dashboard` · **Roles:** Admin, Sócio

Painel de visão rápida com KPIs do mês:
- Leads ativos no pipeline
- Valor total em negociação
- Deals fechados no mês + receita gerada
- Taxa de conversão (fechados ÷ finalizados)
- Tarefas pendentes e atrasadas

**Como usar:** O Dashboard é somente leitura — os dados são calculados automaticamente das demais tabelas.

---

### 5.2 CRM / Vendas

**Rota:** `/crm` · **Roles:** Todos

#### Pipeline de vendas

O CRM usa um board Kanban horizontal com as etapas do funil (personalizáveis). Cada coluna mostra:
- Número de leads
- Soma de valor dos deals em aberto

**Mover leads:** Arraste o card do lead para outra coluna. Soltar em "Fechado" abre o modal de fechamento de deal. Soltar em "Perdido" pede o motivo.

#### Múltiplos pipelines

O CRM suporta **vários pipelines simultâneos** (ex: "Principal", "Educação", "Parcerias"), cada um com seu próprio conjunto de etapas e leads isolados.

- **Tabs de pipeline** aparecem no topo do board quando existe mais de um pipeline
- Cada lead pertence a um pipeline específico (campo `pipeline` na tabela `leads`)
- Ao arrastar um lead, a coluna define o `status` e o pipeline ativo define o campo `pipeline`
- **Criar/renomear/excluir pipelines:** botão **⚙️ Pipelines** abre o modal `GerenciarFunisModal` (acessível a admin, sócio e diretora comercial)
- O pipeline `"Principal"` é protegido contra exclusão

#### Criar / editar lead

1. Botão **"+ Novo lead"** ou clicar em qualquer card existente
2. Preencher: nome, empresa, email, telefone, origem, temperatura, status
3. Opcionalmente: produto de interesse e valor estimado → cria deal vinculado
4. **Agendar follow-up**: dentro do modal de edição, seção "📞 Follow-ups" → "+ Agendar novo"

#### Filtros disponíveis
- Busca por nome/empresa/email
- Temperatura: Frio / Morno / Quente
- Produto: filtro por produto do catálogo
- Vendedor (Admin/Sócio/Diretora Comercial): ver todos, meus, ou por vendedor específico

#### Gerenciar Pipelines / Funis (Admin/Sócio/Diretora Comercial)

Botão **"⚙️ Pipelines"** no header (`GerenciarFunisModal`):
- **Criar/renomear/excluir pipelines** inteiros
- Dentro de cada pipeline, gerenciar etapas: criar com nome e cor, reordenar com ↑↓, excluir
- Excluir uma etapa: leads nela ficam sem status válido — cuidado
- Renomear pipeline também atualiza o campo `pipeline` em todos os leads vinculados

#### Gerenciar Produtos (Admin/Sócio)

Botão **"📦 Produtos"** no header:
- CRUD completo: nome, descrição, preço base, emoji, cor
- Ativar/desativar produto (inativo não aparece nos filtros)

---

### 5.3 Prospecção

**Rota:** `/prospeccao` · **Roles:** Todos

Lista de prospects pré-pipeline. Diferença de lead: prospect ainda não entrou no funil.

- **Admin/Sócio:** pode cadastrar novos prospects
- **Vendedor:** vê lista pública (sem dono) e pode **"Adquirir"** → vira lead no CRM com `owner_id = user.id`

---

### 5.4 Projetos

**Rota:** `/projetos` · **Roles:** Admin, Sócio

#### Três visualizações

**⊞ Cards** (padrão)
- Grade de cards por projeto
- Cada card mostra: cliente, nome, status, barra de progresso das tasks, datas, contagem de tasks/abertas/atrasadas
- Clique → entra no detalhe do projeto

**⬛ Kanban**
- Projetos em 4 colunas por status: 🟢 Ativo · 🟡 Pausado · 🔵 Concluído · 🔴 Cancelado
- Arrastar projeto de coluna → muda o status automaticamente

**📋 Scrum Unificado**
- Board Kanban com **todas as tasks de todos os projetos** ao mesmo tempo
- 4 colunas: Pendente · Em andamento · Bloqueado · Concluído
- Filtro por projeto no topo
- Cada card mostra de qual projeto pertence, data e aviso de atraso

#### Detalhe de um projeto (`/projetos/:id`)

- Gestão de sprints (criar, editar, definir datas)
- Kanban de tasks por sprint
- Clicar numa task → TaskDrawer com aba **Detalhes** e aba **Área de trabalho** (documento, mapa mental, checklist)
- Anexos e links por task
- Progresso automático baseado em tasks concluídas

---

### 5.5 Tarefas

**Rota:** `/tarefas` · **Roles:** Todos

Visão unificada de toda a produção do dia. Agrega:
- Tasks de projetos (Scrum)
- Follow-ups agendados do CRM
- Tarefas avulsas e recorrentes

#### KPIs no topo
- **☀️ Hoje** — tasks com vencimento hoje
- **📅 Semana** — próximos 7 dias
- **⚠️ Atrasadas** — passaram da data (destaca em vermelho)
- **📞 Follow-ups** — contatos pendentes com leads
- **📋 Total** — todas as abertas

#### Duas visualizações

**☰ Lista**
- Agrupa por data: "Hoje · segunda-feira", "Amanhã · terça", "2 dias atrás", etc.
- Abas: Hoje / Esta semana / Atrasadas / Todas / Concluídas

**⬛ Kanban**
- 4 colunas: ⚪ Pendente · 🔵 Em andamento · 🔴 Bloqueado · 🟢 Concluído
- Drag-and-drop muda o status instantaneamente
- Botão `+` em cada coluna cria task já com aquele status

#### Criar tarefa
Botão **"+ Nova tarefa"**:
- Tipo: Avulsa / Follow-up (CRM)
- Prioridade: Baixa / Média / Alta / Urgente
- Status inicial, data de vencimento, responsável
- **Recorrência**: Diária / Semanal / Quinzenal / Mensal
  - Ao concluir uma task recorrente, o banco cria automaticamente a próxima

#### Marcar como concluída
- Checkbox grande no lado esquerdo de cada card
- Toggle instantâneo (otimistic update)

---

### 5.6 Marketing

**Rota:** `/marketing` · **Roles:** Admin, Sócio

#### Abas principais

**📋 Kanban**
Conteúdos em colunas por status: Ideia → Roteiro → Produção → Revisão → Agendado → Publicado

**📅 Calendário**
Vista mensal/semanal com conteúdos no dia de publicação (usa react-big-calendar)

**📊 Tabela**
Lista detalhada com KPIs (alcance, engajamento, visualizações, etc.)

**📡 Canais**
Dashboard de canais conectados + Instagram Insights (reach, plays, likes, comments, engagement)

#### Integração Google Calendar

1. Botão **"Conectar Google Agenda"** no header do Marketing
2. Popup OAuth do Google → autorizar scope `calendar.events`
3. Badge verde "✓ Google Agenda conectado"
4. Ao salvar conteúdo com `data_publicacao`: evento criado automaticamente no Google Calendar com título, cor por canal e link para o ERP
5. Editar/excluir conteúdo → atualiza/remove evento no Google Calendar

#### Integração Instagram

1. Botão **"Conectar Instagram"** na aba Canais
2. OAuth PKCE via popup → autoriza acesso
3. Insights aparecem automaticamente: alcance, plays, engajamento, top posts
4. Posts do Instagram são cruzados com conteúdos do calendário pela data

#### Criar conteúdo

Clicar em qualquer card ou botão "+ Novo" abre o **ConteudoDrawer**:
- Título, tipo (video/carrossel/reels/stories/post), canal, pilar, formato
- Roteiro, copy, legenda, hashtags, CTA
- Data de publicação (sincroniza com Google Calendar)
- Notas de produção
- Upload de mídias (vídeo, imagens)
- KPIs pós-publicação

---

### 5.7 Memória Organizacional

**Rota:** `/memoria` · **Roles:** Admin, Sócio

Registro histórico da empresa — todas as decisões, aprendizados, vendas, eventos e sessões de IA em uma timeline.

#### Timeline

Eventos agrupados por mês com sticky header. Cada evento tem:
- Ícone colorido por tipo
- Título, descrição, badge de impacto
- Data, valor (se comercial), cliente, tags
- Responsável com avatar

#### Tipos de evento

**IA & Projetos** 🤖
- Sessão com IA, Projeto pausado, Dúvida em aberto, Experimento

**Operacionais** ⚙️
- Reunião, Decisão, Aprendizado, Marco, Problema, Vitória, Ideia

**Comerciais** 💼
- Venda ganha, Venda perdida, Lead qualificado, Cliente perdido, Contrato fechado

**Pessoas** 👥
- Contratação, Demissão, Promoção, Saída voluntária, Feedback

#### Pessoas

Aba lateral que mostra todos os contatos da empresa agrupados por categoria:
- 👔 Interno (time AI Start)
- 💎 Cliente (fecharam negócio)
- 🎯 Lead (em processo comercial) — sincronizado automaticamente do CRM
- 🤝 Parceiro · 🧙 Mentor · 📦 Fornecedor · 👤 Outro

> **Automação:** Quando um lead é criado no CRM, ele aparece automaticamente como "Lead" na Memória. Quando o deal é fechado como ganho, muda automaticamente para "Cliente".

#### Filtros
- Busca por texto
- Por categoria de evento (Operacional / Comercial / Pessoas / IA)
- Por tipo específico (ex: só "Reunião" ou só "Venda ganha")
- Por pessoa responsável, setor e tag

---

### 5.8 Financeiro

**Rota:** `/financeiro` · **Roles:** Admin, Sócio

Visão financeira com 4 abas:

- **Entradas**: receitas esperadas e realizadas
- **Movimentações**: despesas, reembolsos, categorias
- **Contratos**: contratos ativos vinculados a deals
- **Parcelas**: cronograma de pagamentos por contrato

#### Categorias de movimentação

**Entrada:** `Receita` · `Pessoal` · `Impostos` · `Outros`

**Saída:** `Ferramentas` · `Marketing` · `Infraestrutura` · `Pessoal` · `Impostos` · `Outros` · `Pró-labore` · `Distribuição de Lucros`

#### Pagante (despesas)

Campo "Pagante" (antigo "Sócio") aceita:
- **Sócios cadastrados** — gera reembolso pendente quando forma = `Dinheiro próprio` ou `Cartão pessoal`
- **"AI Start"** — força forma = `Caixa` e **não gera reembolso** (despesa direta da empresa)

#### Regra automática — Pró-labore / Distribuição de Lucros

Quando a categoria é `Pró-labore` ou `Distribuição de Lucros`, os campos **Pagante** e **Forma de pagamento** são bloqueados automaticamente em `AI Start / Caixa` (sem opção de gerar reembolso).

---

### 5.9 Onboarding

**Rota:** `/onboarding` · **Roles:** Admin, Sócio

Acompanhamento do processo de onboarding de clientes. Cada onboarding é criado automaticamente quando um deal é fechado como ganho. Contém etapas configuráveis com status de conclusão e SLA em dias.

---

### 5.10 Meu Perfil

**Rota:** `/perfil` · **Roles:** Todos

- Foto, nome, cargo, role (badge colorido)
- Editar dados pessoais (nome, WhatsApp, foto)
- Atribuições e metas configuradas pelo admin
- Histórico de performance pessoal

---

### 5.11 Gerenciar Usuários

**Rota:** `/config/usuarios` · **Roles:** Admin apenas

- Tabela com todos os profiles (foto, nome, cargo, role, status)
- Editar role, cargo, atribuições, metas de qualquer usuário
- Ativar/desativar acesso

#### Criar usuário diretamente pelo ERP

Botão **"+ Criar usuário"** abre modal com campos:
- E-mail (obrigatório)
- Senha (obrigatória, mínimo 6 caracteres, com toggle mostrar/ocultar)
- Nome completo
- Cargo
- Role: Admin / Sócio / Diretora Comercial / Vendedor

Chama a **Edge Function `create-user`** com a `service_role` key (privilegiada). A função é idempotente: se o email já existir, atualiza a senha e o profile. O trigger `on_auth_user_created` garante que o profile é criado automaticamente.

---

### 5.12 Ranking Comercial

**Rota:** `/ranking` · **Roles:** Admin, Sócio, Diretora Comercial

Dashboard de performance individual do time de vendas.

#### Filtros de período
- Este mês · Trimestre · Este ano · Tudo

#### Critérios de ordenação
- ⭐ Score · 🎯 Leads · 📋 Prospects · 💬 Follow-ups · ✅ Fechamentos · 📈 Conversão

#### Métricas por vendedor
- Leads adquiridos (`leads.owner_id = user.id`)
- Prospects subidos (`prospects.subido_por = user.id`)
- Follow-ups por tipo: 💬 Mensagens · 📞 Calls · ✉️ Emails (`followups.criado_por`)
- Deals fechados (status = `ganho`)
- Receita total e taxa de conversão (%)

#### Fórmula de score
```
score = leads×3 + prospects×2 + deals_fechados×10 + followups×0.5
```
Top 3 recebem medalhas 🥇🥈🥉.

---

### 5.13 Celeridade Boards

**Rota:** `/celeridade-boards` · **Roles:** Todos (com restrição de visibilidade)

Quadros estilo Miro com canvas infinito (powered by react-konva).

#### Visibilidade por role
- **Admin/Sócio/Diretora Comercial:** veem todos os boards
- **Vendedor:** vê apenas os boards onde `created_by = user.id`

#### Ferramentas
- Select · Conector/Seta · Pencil · Retângulo · Círculo · Texto · Sticky · Imagem
- Fontes: Inter normal, Inter bold, Caveat (handwritten)
- 3 níveis de fonte: tamanho selecionável + alinhamento (esquerda/centro/direita)
- Setas ancoradas: arrastar do anchor azul (N/S/L/O) para conectar formas

#### Atalhos
- `⌘+Scroll` zoom · `Espaço+Drag` pan
- `⌘C` copiar · `⌘V` colar · `⌘D` duplicar · `⌘A` selecionar tudo
- `⌘G` agrupar · `⌘⇧G` desagrupar
- `⌘]` trazer p/ frente · `⌘[` enviar p/ trás
- `⌘Z` desfazer · `⌘⇧Z` refazer · `F11` tela cheia
- `Delete` excluir · `Shift+Click` multi-select · botão direito: menu de contexto

#### Funcionalidades
- Multi-select (rubber-band lasso ou Shift+Click)
- Camadas (trazer frente, enviar trás, avançar, recuar)
- Alinhamento entre múltiplos elementos (esquerda/centro/direita/topo/meio/base)
- Bloquear/desbloquear elementos
- Setas com **handles de resize nos dois endpoints** quando selecionadas
- Auto-save com debounce de 2s + indicador "Salvando…/Salvo"
- Exportar canvas como PNG
- Paste de imagens do clipboard direto no canvas
- Upload de imagens via Storage `board-images`

---

## 6. Integrações Externas

### 6.1 Instagram Graph API

**App:** Celeridade OS-IG · **App ID:** `2453255411782172`

**Fluxo de autenticação (PKCE):**
1. Gerar `code_verifier` (64 bytes random) + `code_challenge` (SHA-256 base64url)
2. Abrir popup OAuth: `instagram.com/oauth/authorize?...&code_challenge=...`
3. Usuário autoriza → redirect para `/oauth/meta?code=...`
4. MetaOAuthCallback troca `code` por `access_token` via `instagram.com/oauth/access_token`
5. Token salvo em `meta_tokens` no Supabase

**Métricas por tipo de mídia:**
- **REELS**: reach, plays, likes, comments, shares, saved
- **CAROUSEL_ALBUM**: impressions, reach, likes, comments, shares, saved
- **IMAGE/VIDEO**: impressions, reach, likes, comments, shares, saved
- Fallback em cascata: se o conjunto completo retornar 400, tenta progressivamente menor

**Campos necessários (OAuth scopes):**
`instagram_business_basic,instagram_business_content_publish,instagram_business_manage_insights`

---

### 6.2 Google Calendar API

**Autenticação:** Google Identity Services (GIS) — token no browser, sem backend

**Configuração necessária:**
1. Google Cloud Console → Criar projeto → Ativar Calendar API
2. Criar OAuth 2.0 Client ID (tipo: Web Application)
3. Adicionar origens autorizadas: `http://localhost:5173`, `https://ai-start-erp.vercel.app`
4. Env var: `VITE_GOOGLE_CLIENT_ID=...`
5. Conta `pedro.sk82.ph@gmail.com` adicionada como usuário de teste

**Operações:**
- `createEvent()` → POST `/calendars/primary/events`
- `updateEvent()` → PUT `/calendars/primary/events/:eventId`
- `deleteEvent()` → DELETE `/calendars/primary/events/:eventId`

**Mapeamento de cores por canal:**
- Instagram → 6 (banana)
- LinkedIn → 9 (blueberry)
- YouTube → 11 (tomato)
- TikTok → 8 (graphite)
- Blog → 5 (sage)

**Token expira em 1h.** Ao expirar, banner amarelo aparece: "Sessão do Google expirada — Reconectar".

---

### 6.3 Supabase Edge Functions

#### `create-user`

Função privilegiada (usa `SUPABASE_SERVICE_ROLE_KEY`) chamada por `/config/usuarios` ao criar novo usuário.

**Endpoint:** `https://ibtxxduwighraaqahagn.supabase.co/functions/v1/create-user`

**Payload:**
```json
{
  "email": "novo@exemplo.com",
  "password": "minimo6chars",
  "nome": "Nome Completo",
  "cargo": "Vendedora",
  "role": "vendedor"
}
```

**Comportamento:**
- Se o email **não existe**: cria novo usuário no `auth.users` com `email_confirm: true`
- Se o email **já existe**: atualiza senha via `admin.updateUserById()`
- Sempre faz `upsert` em `profiles` (nome, cargo, role, ativo)
- Retorna `{ id, email, message }` ou `{ error }` em erros

**Por que Edge Function?** O `service_role` key não pode ficar no frontend. A função roda no Supabase e expõe um endpoint público autenticado que valida e cria.

---

## 7. Controle de Acesso e Roles

### Roles disponíveis

| Role | Badge | Descrição |
|---|---|---|
| `admin` | 🔵 Azul | Acesso total — Pedro Henrique |
| `socio` | 🟣 Roxo | Acesso a operações, sem gerenciar usuários |
| `diretora_comercial` | 🟠 Laranja | Gestão completa do time comercial: CRM de todos, Ranking, criação de tarefas para subordinadas |
| `vendedor` | 🟢 Verde | Acesso apenas a CRM (próprios leads), Prospecção, Tarefas e Boards próprios |

> Os valores aceitos para `profiles.role` são controlados pelo CHECK constraint `profiles_role_check`. Adicionar um novo role exige atualizar a constraint via SQL.

### Permissões por módulo

| Rota | Admin | Sócio | Diretora | Vendedor |
|---|---|---|---|---|
| `/dashboard` | ✅ | ✅ | ❌ | ❌ |
| `/tarefas` | ✅ | ✅ | ✅ | ✅ |
| `/crm` | ✅ | ✅ | ✅ | ✅ |
| `/projetos` | ✅ | ✅ | ❌ | ❌ |
| `/onboarding` | ✅ | ✅ | ❌ | ❌ |
| `/financeiro` | ✅ | ✅ | ❌ | ❌ |
| `/marketing` | ✅ | ✅ | ❌ | ❌ |
| `/memoria` | ✅ | ✅ | ❌ | ❌ |
| `/contexto` | ✅ | ✅ | ❌ | ❌ |
| `/celeridade-boards` | ✅ | ✅ | ✅ | ✅ |
| `/prospeccao` | ✅ | ✅ | ✅ | ✅ |
| `/ranking` | ✅ | ✅ | ✅ | ❌ |
| `/perfil` | ✅ | ✅ | ✅ | ✅ |
| `/config/usuarios` | ✅ | ❌ | ❌ | ❌ |

### RLS no banco de dados

Além do controle de rota no frontend, o Supabase aplica RLS:

- **Leads**: admin/sócio/diretora_comercial têm acesso total; vendedor só lê/edita onde `owner_id = auth.uid()`
- **Prospects**: vendedor só lê/edita onde `owner_id = auth.uid()` ou `owner_id IS NULL` (lista pública)
- **Profiles**: qualquer autenticado lê todos, só o próprio edita o seu (admin pode editar todos via Edge Function)
- **`miro_boards`**: vendedor só vê/edita boards onde `created_by = auth.uid()`; demais roles veem tudo

### Como criar um usuário

> A criação agora é feita **direto pelo ERP** (Admin apenas), via Edge Function `create-user`.

**Fluxo padrão:**
1. Em **Gerenciar Usuários** (`/config/usuarios`), clicar em **"+ Criar usuário"**
2. Preencher: email, senha (mín. 6 caracteres), nome, cargo, role
3. A Edge Function `create-user`:
   - Cria o usuário no `auth.users` com `email_confirm: true` (sem confirmação por email)
   - Faz `upsert` no `profiles` com nome, cargo e role
   - É **idempotente**: se o email já existir, atualiza senha e profile
4. Trigger `on_auth_user_created` garante criação de profile mesmo em fluxos legados

**Fluxo manual (legado, via Supabase Dashboard):**
1. Supabase → Authentication → Users → "Add user"
2. O trigger cria o profile com `role = 'vendedor'` por padrão
3. Em `/config/usuarios`, alterar o role manualmente

---

## 8. Estrutura de Arquivos

```
frontend/
├── src/
│   ├── App.jsx                    # Rotas da aplicação
│   ├── main.jsx                   # Entry point React
│   │
│   ├── pages/                     # Uma pasta por rota
│   │   ├── Dashboard.jsx
│   │   ├── CRM.jsx
│   │   ├── Projetos.jsx
│   │   ├── ProjetoDetalhe.jsx
│   │   ├── Tarefas.jsx
│   │   ├── Marketing.jsx
│   │   ├── Memoria.jsx
│   │   ├── Financeiro.jsx
│   │   ├── Onboarding.jsx
│   │   ├── Prospeccao.jsx
│   │   ├── MeuPerfil.jsx
│   │   ├── GerenciarUsuarios.jsx
│   │   ├── Ranking.jsx                # Dashboard performance comercial
│   │   ├── CelerBoards.jsx            # Lista de boards
│   │   ├── CelerBoardDetalhe.jsx      # Canvas individual
│   │   ├── Contexto.jsx               # Hub estratégico (Blueprint, SWOT, OKRs, KPIs, BMC)
│   │   ├── NotFound.jsx
│   │   ├── Login.jsx
│   │   └── MetaOAuthCallback.jsx
│   │
│   ├── components/                # Componentes reutilizáveis
│   │   ├── Layout.jsx             # Wrapper (Sidebar + Topbar + Outlet)
│   │   ├── Sidebar.jsx            # Navegação lateral
│   │   ├── Icons.jsx              # SVG icons
│   │   ├── Modal.jsx              # Modal genérico
│   │   ├── MetricCard.jsx         # Card de KPI
│   │   ├── ProtectedRoute.jsx     # Guard: requer auth
│   │   ├── RoleRoute.jsx          # Guard: requer role
│   │   │
│   │   ├── PipelineBoard.jsx      # CRM Kanban board
│   │   ├── LeadCard.jsx           # Card de lead
│   │   ├── LeadModal.jsx          # Modal criar/editar lead
│   │   ├── FecharDealModal.jsx    # Modal fechar deal
│   │   ├── GerenciarFunisModal.jsx
│   │   ├── GerenciarProdutosModal.jsx
│   │   ├── AgendarFollowupModal.jsx
│   │   │
│   │   ├── KanbanBoard.jsx        # Kanban de tasks de projeto
│   │   ├── TaskDrawer.jsx         # Painel lateral da task
│   │   ├── TaskModal.jsx          # Modal de task (legado)
│   │   ├── TarefaCard.jsx         # Card de tarefa
│   │   ├── TarefaModal.jsx        # Modal criar/editar tarefa
│   │   ├── TarefasKanban.jsx      # Kanban de tarefas unificado
│   │   ├── TaskAnexos.jsx
│   │   ├── TaskLinks.jsx
│   │   ├── DocumentoEditor.jsx    # TipTap rich-text
│   │   │
│   │   ├── CalendarioConteudo.jsx
│   │   ├── ConteudoBoard.jsx
│   │   ├── ConteudoCard.jsx
│   │   ├── ConteudoDrawer.jsx
│   │   ├── InstagramInsights.jsx
│   │   ├── GoogleCalendarButton.jsx
│   │   ├── MetaConnectButton.jsx
│   │   │
│   │   ├── memoria/               # Componentes do módulo Memória
│   │   │   ├── EventoCard.jsx
│   │   │   ├── EventoModal.jsx
│   │   │   ├── TimelineUnificada.jsx
│   │   │   ├── SidebarFacetas.jsx
│   │   │   ├── PessoaCard.jsx
│   │   │   ├── PessoaModal.jsx
│   │   │   ├── PessoasGrid.jsx
│   │   │   └── MemoriaAI.jsx
│   │   │
│   │   ├── miroBoard/             # Celeridade Boards (canvas Konva)
│   │   │   ├── MiroBoardCanvas.jsx
│   │   │   ├── ContextMenu.jsx
│   │   │   └── boardConstants.js
│   │   │
│   │   └── roadmap/               # Roadmap visual de projetos
│   │       ├── RoadmapTimeline.jsx
│   │       ├── RoadmapFaseModal.jsx
│   │       └── RoadmapMarcoModal.jsx
│   │
│   ├── hooks/
│   │   └── useAuth.jsx            # Context + hook de autenticação
│   │
│   └── lib/
│       ├── supabase.js            # Cliente Supabase
│       ├── dealAutomation.js      # Automação cascata ao fechar deal
│       ├── eventoTipos.js         # Config tipos de eventos da Memória
│       ├── tarefaTipos.js         # Config tipos/status/prioridades de tarefas
│       ├── googleCalendar.js      # Integração Google Calendar API
│       ├── metaGraph.js           # Integração Instagram Graph API
│       ├── prospectToLead.js      # Converter prospect em lead
│       └── useAutoSave.jsx        # Hook de auto-save com debounce
│
├── public/
├── .env                           # Variáveis de ambiente (não commitar)
├── .vercel/project.json           # Configuração do projeto Vercel
├── vite.config.js
├── tailwind.config.js
└── package.json
```

---

## 9. Variáveis de Ambiente

Arquivo `.env` na raiz do `frontend/`:

```env
# Supabase
VITE_SUPABASE_URL=https://ibtxxduwighraaqahagn.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_...

# Google Calendar
VITE_GOOGLE_CLIENT_ID=216503073254-...apps.googleusercontent.com

# Meta / Instagram
VITE_META_APP_ID=2401655437006162
VITE_META_IG_APP_ID=2453255411782172
```

> ⚠️ Todas as variáveis `VITE_` ficam expostas no bundle do browser. São chaves públicas (anon key / client ID) — isso é esperado para apps frontend-only.

Todas as variáveis foram adicionadas no Vercel via `vercel env add ... production`.

---

## 10. Deploy e Infraestrutura

### Deploy de produção (Vercel)

```bash
# Instalar Vercel CLI
npm i -g vercel

# Login
vercel login

# Na pasta frontend/
cd frontend/
vercel --prod
```

**URL de produção (alias fixo):** https://frontend-iota-lovat-53.vercel.app

> O Vercel também gera URLs únicas por deploy (`frontend-XXXXX-pedrohenris-projects.vercel.app`). O alias acima sempre aponta para o último deploy de produção.

**Projeto no Vercel:** `pedrohenris-projects/frontend` (ID: `prj_qxL7VY9tjNlSp8cRY1pw8K2HBRKJ`)

**Deploy automático:** push para a branch `main` no GitHub dispara deploy automático no Vercel.

### Dev local

```bash
cd frontend/
npm install
npm run dev
# Servidor em http://localhost:5173 (strictPort — falha se ocupada)
```

### Build de produção local

```bash
npm run build
# Output em dist/
```

### Configurações de deploy importantes

**Vite config** (`vite.config.js`):
- `build.outDir: 'dist'` — output da build
- `server.port: 5173` + `strictPort: true` — porta fixa

**Vercel** — o Vercel detecta automaticamente que é um projeto Vite e configura:
- Build command: `npm run build`
- Output directory: `dist`
- Framework: Vite

### Supabase

- **Projeto:** ERP AI Start
- **Região:** us-west-2 (Oregon)
- **Project ID:** `ibtxxduwighraaqahagn`
- **URL:** `https://ibtxxduwighraaqahagn.supabase.co`

Para autenticação em produção, confirmar no Supabase:
- Authentication → URL Configuration → Site URL: `https://frontend-iota-lovat-53.vercel.app`
- Redirect URLs: `https://frontend-iota-lovat-53.vercel.app/**`

---

## 11. Decisões Técnicas

### Por que Supabase e não Firebase ou backend próprio?

O Supabase oferece PostgreSQL real com SQL completo, triggers, Row Level Security e cliente JavaScript direto — sem precisar de um backend Node.js. Para o tamanho atual da AI Start, isso elimina uma camada inteira de complexidade. Se o produto crescer, o banco PostgreSQL facilita migração para um backend próprio.

### Por que sem servidor Node.js / API própria?

O sistema é 100% frontend + BaaS. Toda lógica de negócio que precisaria de "backend" está em:
- **Triggers PostgreSQL** (ex: criar próxima ocorrência de task recorrente, sincronizar lead ↔ pessoa)
- **`dealAutomation.js`** no frontend (create cascata ao fechar deal)
- **Row Level Security** no Supabase (segurança dos dados por role)

Essa decisão acelera o desenvolvimento drasticamente para um time de 1 pessoa.

### Por que Tailwind com tema customizado dark?

O projeto usa uma configuração invertida no Tailwind onde `white: '#0F172A'` (navy escuro) e `black: '#F1F5F9'` (claro). Isso foi herdado de uma iteração anterior e está documentado aqui para evitar confusão: **use `text-surface` para branco verdadeiro, não `text-white`**.

### Por que não usar um component library (Radix, shadcn)?

Os componentes são todos inline no Tailwind + SVG icons customizados. Isso garante identidade visual única (Monday.com-inspired) sem dependências externas de UI que trazem estilos padrão difíceis de sobrescrever.

### Por que @hello-pangea/dnd e não dnd-kit?

`@hello-pangea/dnd` é um fork mantido ativamente do `react-beautiful-dnd` (abandonado pelo Atlassian). Já estava no projeto para o Kanban de projetos e foi reutilizado para Tarefas.

---

## 12. Próximos Passos

### Concluídos recentemente (2026-05-26)
- [x] **Role Diretora Comercial** — gestão completa do time comercial
- [x] **Ranking Comercial** — dashboard de performance individual (`/ranking`)
- [x] **Multi-pipeline no CRM** — vários pipelines simultâneos com etapas próprias
- [x] **Criação de usuário pelo ERP** — Edge Function `create-user` (email + senha direto)
- [x] **Boards isolados por usuário** — vendedores só veem boards próprios
- [x] **Categorias financeiras revisadas** — Pró-labore, Distribuição de Lucros, Pagante AI Start
- [x] **Bug do modal fechando ao arrastar texto** — fix em `Modal.jsx`
- [x] **Boards: ghost box, clipboard stale, context menu, arrow resize handles**

### Alta prioridade
- [ ] **Notificações no Topbar** — contador de tarefas vencendo hoje/atrasadas em tempo real
- [ ] **Refresh token Google Calendar** — hoje o token expira em 1h e requer login manual; evoluir para Authorization Code + Edge Function
- [ ] **Membros por projeto** — UI para adicionar equipe a um projeto (tabela `projeto_membros` já existe no banco)
- [ ] **Feriados brasileiros nos date pickers** — destacar datas não úteis nos calendários

### Médio prazo
- [ ] **Notificações push** — alertar follow-ups vencendo, tarefas atrasadas
- [ ] **Exportar PDF** — relatórios financeiros, pipeline, Business Model Canvas
- [ ] **Integração com WhatsApp Business** — notificar leads via API
- [ ] **Dashboard analítico** — burndown chart por projeto, funil de conversão visual
- [ ] **Mobile responsivo** — melhorar UX em smartphones

### Infraestrutura
- [ ] **Code splitting adicional** — bundles atuais já lazy-loaded, mas Marketing (600KB) e ProjetoDetalhe (414KB) ainda podem ser fatiados
- [ ] **Mais Edge Functions** — mover automações críticas do frontend para o banco (mais seguro)
- [ ] **Backup automático** — Supabase Pro inclui PITR (Point-in-Time Recovery)
- [ ] **Domínio customizado** — `os.aistartbrasil.com.br` apontando para Vercel

---

## Apêndice A — Prompt de Registro de Sessões de IA

Para registrar sessões de trabalho com IA na Memória automaticamente, use o arquivo `PROMPT_MEMORIA_IA.md` na raiz do projeto. O prompt instrui qualquer IA com acesso ao Supabase a:

1. Fazer 5 perguntas de fechamento de sessão
2. Identificar o que foi concluído vs. o que ficou pela metade
3. Registrar eventos com tipo `sessao_ia`, `projeto_pausado`, `duvida_aberta` ou `experimento`
4. Preencher `metadados.onde_parou`, `metadados.proximo_passo` e `metadados.contexto_retomada`

---

## Apêndice B — IDs e Referências

| Recurso | ID / Valor |
|---|---|
| Supabase Project ID | `ibtxxduwighraaqahagn` |
| Vercel Project ID | `prj_qxL7VY9tjNlSp8cRY1pw8K2HBRKJ` |
| Meta App ID (Facebook) | `2401655437006162` |
| Instagram App ID | `2453255411782172` |
| Google OAuth Client ID | `216503073254-an5bqsduajptk5q51v96d9pva5eijfnq.apps.googleusercontent.com` |
| URL de produção (alias fixo) | `https://frontend-iota-lovat-53.vercel.app` |
| Dev server | `http://localhost:5173` |
| Email admin | `pedro.sk82.ph@gmail.com` |
| Edge Function `create-user` | `https://ibtxxduwighraaqahagn.supabase.co/functions/v1/create-user` |

---

*Documentação gerada em 2026-05-16. Última revisão: 2026-05-26. Para atualizar, edite este arquivo e faça commit.*
