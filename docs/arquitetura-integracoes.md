# Arquitetura de Integrações — Celeridade OS

> Mapeamento de arquitetura (lente: backend-architect) para integrar com robustez:
> **Instagram (Meta Graph)**, **WhatsApp open-source (Evolution API)** e **Google (Calendar, Gmail, Drive)**.
> Base atual: React 18 + Vite (Vercel) · Supabase (Postgres + Auth + Storage + Edge Functions) · multi-tenant por `empresa_id` + RLS.
> Data: 2026-06-10.

---

## 1. Diagnóstico — o problema-raiz comum

As três integrações hoje seguem o mesmo padrão: **o OAuth acontece no navegador e o token expira sem renovação no servidor.**

| Integração | Onde o token nasce | Onde fica | Renova sozinho? | Opera sem usuário logado? |
|---|---|---|---|---|
| Instagram (Meta) | Browser (PKCE) | `meta_tokens` / `meta_accounts` | ❌ (long-lived ~60d, refresh manual) | Parcial (`publicar-agendados` lê o token, mas morre quando expira) |
| Google Calendar | Browser (GIS implicit) | `google_tokens` (só `access_token`, 1h) | ❌ (GIS implicit **não dá** refresh_token) | ❌ |
| WhatsApp (Evolution) | — (API key fixa) | `private.secrets` + `whatsapp_instances` | ✅ (credencial estática, sessão na VPS) | ✅ |

**Consequência:** funciona em demo (usuário presente, clica e usa na hora), mas falha em:
- **Operação de fundo** (cron publicando post, criando evento, enviando e-mail) — o token já expirou.
- **Gmail e Drive** — exigem `access_type=offline` + refresh token, impossível pelo fluxo implicit do browser.
- **Escala multi-empresa** — cada tenant precisa do próprio token, criptografado, renovado automaticamente, sem o Pedro reconectar toda hora.

> O WhatsApp (feito agora) já está no padrão "certo": credencial no servidor, operação de fundo via Edge Function. **A meta é trazer Meta e Google para esse mesmo padrão.**

---

## 2. Recomendação central — Camada unificada de OAuth + Cofre de Tokens

Criar **um serviço de identidade de provedores** (server-side, em Edge Functions) que centraliza: iniciar OAuth, trocar code→token **com `offline`**, **guardar criptografado**, e **renovar automaticamente** antes de cada uso. Todas as features (Calendário, Posts IG, Gmail, Drive, WhatsApp) consomem token desse cofre — nunca do browser.

```
                          ┌──────────────────────────────────────────┐
                          │            FRONTEND (Vercel)             │
                          │  Marketing · CRM · Tarefas · Config      │
                          │  (só dispara ações; NÃO guarda token)    │
                          └───────────────┬──────────────────────────┘
                                          │ supabase.functions.invoke (JWT do usuário)
                                          ▼
        ┌─────────────────────────────────────────────────────────────────────┐
        │                 SUPABASE EDGE FUNCTIONS (Deno)                      │
        │                                                                     │
        │  oauth-start ──▶ redireciona p/ Google/Meta (state assinado)        │
        │  oauth-callback ─▶ troca code→token (offline) ─▶ grava no cofre      │
        │  token-broker  ──▶ devolve access_token válido (renova se expirou)   │
        │                                                                     │
        │  google-calendar · gmail-send · drive-upload                        │
        │  instagram-publish (já: publicar-agendados) · instagram-insights    │
        │  whatsapp-send/-instance/-webhook (já existem)                      │
        └───────────────┬───────────────────────────┬─────────────────────────┘
                        │ service_role              │ get_app_secret (RPC)
                        ▼                           ▼
        ┌───────────────────────────┐   ┌────────────────────────────────────┐
        │ oauth_connections (cofre) │   │ private.secrets                    │
        │ token cifrado por empresa │   │ client_secrets, evolution key, etc │
        └───────────────────────────┘   └────────────────────────────────────┘
                        ▲                                   ▲
        ┌───────────────┴───────────────┐    ┌──────────────┴─────────────────┐
        │ pg_cron → token-refresh-cron  │    │   VPS Hostinger (Evolution API) │
        │ renova tokens a expirar       │    │   WhatsApp (Baileys) + n8n      │
        └───────────────────────────────┘    └────────────────────────────────┘
```

---

## 3. Mudanças de banco (schema)

### 3.1 Cofre unificado de conexões (novo)
Substitui/unifica `google_tokens`, `meta_tokens`, `meta_accounts` por uma tabela genérica por provedor — mais simples de operar e de adicionar provedores novos.

```sql
CREATE TABLE public.oauth_connections (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id      uuid NOT NULL DEFAULT public.current_empresa_id() REFERENCES public.empresas(id) ON DELETE CASCADE,
  provider        text NOT NULL,            -- 'google' | 'meta_instagram'
  external_id     text,                     -- ig_user_id / google sub / e-mail da conta
  display_name    text,                     -- @perfil ou e-mail (exibição)
  scopes          text[],                   -- escopos concedidos
  access_token    text,                     -- CIFRADO (pgsodium/Vault), nunca em claro
  refresh_token   text,                     -- CIFRADO
  expires_at      timestamptz,              -- validade do access_token
  status          text DEFAULT 'ativo',     -- ativo | expirado | revogado | erro
  last_error      text,
  conectado_por   uuid REFERENCES auth.users(id),
  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now(),
  UNIQUE (empresa_id, provider, external_id)
);
ALTER TABLE public.oauth_connections ENABLE ROW LEVEL SECURITY;
CREATE POLICY oc_tenant ON public.oauth_connections FOR ALL TO authenticated
  USING (empresa_id = public.current_empresa_id() OR public.is_super_admin())
  WITH CHECK (empresa_id = public.current_empresa_id() OR public.is_super_admin());
CREATE INDEX oc_refresh_idx ON public.oauth_connections (expires_at) WHERE status = 'ativo';
```

> **Criptografia:** usar `pgsodium`/Vault do Supabase (TDE de colunas) ou cifrar na Edge Function com uma chave em `private.secrets`. O frontend (anon key) **nunca** deve ler `access_token`/`refresh_token` — expor só via RLS uma *view* sem as colunas de token, ou bloquear `SELECT` dessas colunas.

### 3.2 Tabelas de conteúdo (Gmail/Drive — novas, opcionais por feature)
```sql
-- Anexos de Drive vinculados a tarefas/contratos/conteúdos (referência, não cópia)
CREATE TABLE public.drive_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL DEFAULT public.current_empresa_id() REFERENCES public.empresas(id) ON DELETE CASCADE,
  entidade_tipo text, entidade_id uuid,     -- 'tarefa' | 'contrato' | 'conteudo' ...
  drive_file_id text NOT NULL, nome text, mime text, web_view_link text,
  created_at timestamptz DEFAULT now()
);
-- Log de e-mails enviados pelo sistema (Gmail) p/ auditoria + timeline do lead
CREATE TABLE public.email_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL DEFAULT public.current_empresa_id() REFERENCES public.empresas(id) ON DELETE CASCADE,
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  para text, assunto text, status text, provider_msg_id text,
  enviado_por uuid REFERENCES auth.users(id), created_at timestamptz DEFAULT now()
);
```

### 3.3 Migração dos tokens atuais
- Copiar `meta_tokens`/`meta_accounts` → `oauth_connections` (provider `meta_instagram`).
- `google_tokens` → `oauth_connections` (provider `google`), porém **re-consentir** (o token atual não tem refresh_token).
- Manter as tabelas antigas só durante a transição (strangler-fig), depois remover.

---

## 4. Edge Functions necessárias

| Função | verify_jwt | Papel |
|---|---|---|
| `oauth-start` | ✅ | Monta a URL de consentimento (Google/Meta) com `state` assinado (HMAC + empresa_id + user). Para Google: `access_type=offline&prompt=consent`. |
| `oauth-callback` | ❌ (valida `state`) | Recebe `?code`, troca por tokens **com refresh_token**, cifra e grava em `oauth_connections`. Redireciona de volta ao ERP. |
| `token-broker` (interno) | — | Função/RPC chamada pelas demais: dado (empresa, provider), devolve `access_token` válido; se `expires_at` passou, usa o refresh_token, renova e regrava. **Ponto único de renovação.** |
| `token-refresh-cron` | ❌ (X-Cron-Secret) | `pg_cron` a cada 30 min: renova tokens que expiram em <15 min. Mantém tudo "quente" para os jobs de fundo. |
| `google-calendar` | ✅ | CRUD de eventos (cria/atualiza/remove) usando token do broker. Substitui o `googleCalendar.js` do browser. |
| `gmail-send` | ✅ | Envia e-mail via Gmail API (`users.messages.send`), grava em `email_log`. Usado para follow-up de lead e convites. |
| `drive-upload` / `drive-list` | ✅ | Sobe/lista arquivos no Drive da empresa; grava referência em `drive_files`. |
| `instagram-publish` | já existe (`publicar-agendados`) | Refatorar para ler token do broker (renovado), não do `meta_tokens` cru. |
| `instagram-insights` | ✅ | KPIs de posts (hoje no browser via `metaGraph.js`) → mover para server. |
| `whatsapp-*` | já existem | Sem mudança estrutural. |

Padrão de segurança já usado no projeto e que se mantém: segredos em `private.secrets`, lidos via `get_app_secret` (SECURITY DEFINER); `service_role` só dentro das functions; CORS travado no domínio.

---

## 5. Específico por API

### 5.1 Instagram (Meta Graph) — migrar de browser-PKCE para server-OAuth
**Hoje:** `metaGraph.js` faz PKCE no browser; token long-lived (~60d) em `meta_tokens`; `publicar-agendados` publica agendados. Reconexão exige URI manual no Meta Console.

**Mudar:**
1. Mover a troca `code→token` para `oauth-callback` (server) e **trocar pelo long-lived token lá**, guardando no cofre cifrado.
2. **Cron de renovação** do long-lived token (Meta permite refresh do long-lived antes de 60d) → nunca mais "reconectar Instagram".
3. `publicar-agendados` e `instagram-insights` passam a usar o `token-broker`.
4. Resolver o ponto manual: documentar/automatizar os **redirect URIs** por ambiente (localhost, Vercel, domínio final) no app "Celeridade OS-IG".

**Gargalo/risco:** rate limit da Graph API por usuário; publicação de Reels é assíncrona (status `IN_PROGRESS`) — já tratado parcialmente; falta retry/backoff + status persistido.

### 5.2 WhatsApp open-source (Evolution API) — já no padrão certo, falta operar
**Hoje:** Edge Functions `whatsapp-instance/-send/-webhook`, tabelas `whatsapp_instances`/`whatsapp_messages`, credencial em `private.secrets`. **Pendente:** subir a Evolution na VPS + DNS + preencher secrets (ver `infra/evolution/README.md`).

**Aprimorar (fase 2):**
- **n8n na VPS** como orquestrador de automações (lead respondeu → cria follow-up; deal mudou de etapa → dispara template) — evita codar cada automação em Edge Function.
- Fila/retry no envio (hoje é fire-and-forget); idempotência já existe por `wa_message_id`.
- Webhook autenticado por `webhook_token` por instância (já feito) — manter.

**Risco:** é WhatsApp não-oficial (Baileys) → risco de ban com uso agressivo. Usar número dedicado, sem disparo em massa.

### 5.3 Google — Calendar + Gmail + Drive sob um único consentimento
**Hoje:** só Calendar, via GIS implicit no browser (`googleCalendar.js`) + deep-link sem OAuth (`gcalLink.js`). Gmail e Drive: inexistentes. `google_tokens` tem colunas de refresh mas o fluxo atual não as preenche.

**Mudar para um OAuth server-side único** que peça os 3 escopos de uma vez (o usuário consente uma vez só):
```
scopes = [
  'https://www.googleapis.com/auth/calendar.events',   // Calendar
  'https://www.googleapis.com/auth/gmail.send',         // Gmail (só enviar)
  'https://www.googleapis.com/auth/drive.file'          // Drive (só arquivos criados pelo app)
]
access_type = offline   prompt = consent   →  refresh_token garantido
```
- **Calendar:** `google-calendar` cria evento ao salvar conteúdo/tarefa com data; mantém o deep-link `gcalLink.js` como fallback zero-config.
- **Gmail:** `gmail-send` para follow-ups de lead e convites de usuário (resolve também o SMTP quebrado de convites). Grava em `email_log` → aparece na timeline do lead.
- **Drive:** `drive-upload` para anexos pesados de tarefas/contratos sem ocupar o Storage do Supabase; guarda só o `web_view_link`.

**Setup Google Cloud (1x):** OAuth Consent Screen (modo Externo) + Client ID Web; habilitar Calendar API, Gmail API, Drive API; redirect URI = `…/functions/v1/oauth-callback`. Verificação do app só é exigida para escopos sensíveis em produção pública — em modo "Testing" funciona com usuários autorizados (suficiente para começar).

**Escopo mínimo (boa prática OWASP):** `gmail.send` (não `gmail.modify`), `drive.file` (não `drive` total). Reduz superfície e facilita a aprovação do Google.

---

## 6. Segurança por camada

- **Gateway (Edge):** `verify_jwt` nas funções de ação; `oauth-callback` valida `state` HMAC (anti-CSRF); CORS no domínio.
- **Serviço:** `service_role` só dentro da function; segredos via `get_app_secret`; nunca logar token.
- **Dados:** `access_token`/`refresh_token` **cifrados** (pgsodium/Vault); RLS por `empresa_id`; frontend lê só metadados (status, display_name) por uma view sem as colunas de token.
- **Multi-tenant:** toda nova tabela com `empresa_id` + `DEFAULT current_empresa_id()` + policy `tenant_isolation` (padrão já estabelecido).

---

## 7. Roadmap em fases (incremental, sem big-bang)

| Fase | Entrega | Destrava |
|---|---|---|
| **0 — agora** | Subir Evolution na VPS + secrets (WhatsApp ao vivo) | WhatsApp no CRM |
| **1** | `oauth_connections` (cofre) + `oauth-start`/`oauth-callback`/`token-broker` + cron de refresh | Base de todas as integrações server-side |
| **2** | Migrar **Google Calendar** para o broker + re-consentir com `offline` | Eventos confiáveis, inclusive em jobs de fundo |
| **3** | **Gmail send** (follow-up de lead + convites de usuário) | Resolve SMTP de convites + e-mail no CRM |
| **4** | Migrar **Instagram** para o broker + cron de renovação do long-lived | Fim do "reconectar Instagram" |
| **5** | **Drive** (anexos pesados de tarefa/contrato) | Storage mais barato + colaboração |
| **6** | **n8n na VPS** orquestrando WhatsApp + Google + IG | Automações sem código novo |

---

## 8. Gargalos e modos de falha a vigiar

- **Renovação de token** é o ponto único de falha → cron + alerta quando `status='erro'` numa conexão.
- **Rate limits** (Graph API, Gmail 250 quota-units/user/s, Drive) → backoff exponencial + fila.
- **Reels assíncrono** (IG) → persistir `creation_id` e fazer polling do status antes de publicar.
- **Evolution/Baileys** → sessão pode cair (relogar via QR); risco de ban (sem disparo em massa).
- **Expiração de consentimento Google** (modo Testing: refresh token expira em 7 dias) → publicar o app ou manter contas como "Production/verified".
- **Observabilidade:** logs estruturados com `empresa_id` + `provider` + `request_id`; painel de saúde das conexões em `Config`.

---

## 9. Resumo executivo (1 parágrafo)

O Celeridade já tem a fundação certa (Supabase + Edge Functions + multi-tenant + segredos no servidor) e o WhatsApp já nasceu nesse padrão. O que falta para Instagram e Google é **parar de fazer OAuth no browser** e criar **uma camada única de OAuth + cofre de tokens cifrado + renovação automática por cron**. Com essa camada (Fase 1), Calendar/Gmail/Drive/Instagram viram "só mais um consumidor do token-broker", todos operáveis em segundo plano e em escala multi-empresa — e o n8n na VPS passa a orquestrar automações sem exigir código novo a cada regra.
```
