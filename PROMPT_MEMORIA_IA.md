# Prompt Padrão — Registro de Sessões de IA na Memória (AI Start ERP)

Copie e envie este prompt ao final de qualquer sessão de trabalho com uma IA.

---

## PROMPT PARA COPIAR

```
Você tem acesso ao banco de dados Supabase do ERP da AI Start (projeto: mxjvjwbinbpmdpvxnuub).

Antes de encerrarmos esta sessão, preciso que você registre na tabela `eventos` o que fizemos hoje — em especial o que ficou incompleto, as dúvidas que surgiram e os próximos passos.

---

### PERGUNTAS PARA FECHAR A SESSÃO

Me responda (ou eu te respondo se souber):

1. **O que estávamos construindo?** Qual era o objetivo desta sessão?
2. **O que foi concluído?** O que realmente funcionou ou ficou pronto?
3. **O que ficou pela metade?** Onde exatamente paramos? Que passo falta?
4. **Que dúvidas ficaram em aberto?** O que não ficou claro ou não foi resolvido?
5. **Qual é o próximo passo concreto?** O que devo fazer ou perguntar da próxima vez?

---

### TIPOS DE EVENTO PARA USAR NESTA SESSÃO

Use exclusivamente estes tipos para registrar sessões de IA:

| tipo             | quando usar                                                        |
|------------------|--------------------------------------------------------------------|
| `sessao_ia`      | Sessão que chegou a um resultado — algo funcionou ou foi entregue  |
| `projeto_pausado`| Projeto ou feature iniciado mas não concluído — ficou pela metade  |
| `duvida_aberta`  | Dúvida técnica ou conceitual que surgiu e não foi resolvida         |
| `experimento`    | Testamos algo novo (lib, abordagem, prompt) — resultado parcial    |

Pode registrar mais de um evento se a sessão teve partes distintas.
Ex: uma `sessao_ia` (o que entregamos) + um `projeto_pausado` (o que ficou pendente).

---

### SCHEMA DA TABELA `eventos`

```sql
eventos (
  titulo              TEXT NOT NULL,     -- Nome curto do que foi feito/ficou pendente
  descricao           TEXT,              -- O que aconteceu nesta sessão — contexto completo
  tipo                TEXT NOT NULL,     -- sessao_ia | projeto_pausado | duvida_aberta | experimento
  event_date          DATE NOT NULL,     -- Data de hoje (YYYY-MM-DD)
  impacto             TEXT,              -- 'positivo' | 'neutro' | 'negativo'
  impacto_descricao   TEXT,              -- Por que isso importa ou qual o risco de não terminar
  tags                TEXT[],            -- Palavras-chave: tecnologia, módulo, tema (ex: ['supabase','rls','auth'])
  metadados           JSONB DEFAULT '{}' -- Dados estruturados da sessão (ver abaixo)
)
```

**Campo `metadados` — sempre preencha para sessões de IA:**
```json
{
  "onde_parou": "Descrição exata de onde a sessão travou ou foi pausada",
  "proximo_passo": "O que precisa ser feito na próxima sessão para continuar",
  "ferramenta_ia": "Claude | ChatGPT | Gemini | Cursor | outro",
  "arquivos_tocados": ["caminho/do/arquivo.js", "outro/arquivo.tsx"],
  "contexto_retomada": "O que a IA precisa saber para retomar sem perder contexto"
}
```

---

### EXEMPLOS DE INSERT

**Sessão concluída:**
```sql
INSERT INTO eventos (titulo, descricao, tipo, event_date, impacto, impacto_descricao, tags, metadados)
VALUES (
  'Integração Google Calendar no Marketing concluída',
  'Implementamos createEvent, updateEvent e deleteEvent via Google Identity Services. Token salvo em localStorage. Badge de conexão funcionando.',
  'sessao_ia',
  '2026-05-14',
  'positivo',
  'Marketing agora sincroniza automaticamente com Google Calendar ao salvar conteúdo.',
  ARRAY['google-calendar', 'marketing', 'oauth', 'javascript'],
  '{"ferramenta_ia": "Claude", "arquivos_tocados": ["src/lib/googleCalendar.js", "src/components/GoogleCalendarButton.jsx"], "contexto_retomada": "Token expira em 1h — próxima versão precisa de refresh token via Edge Function"}'
);
```

**Projeto pausado:**
```sql
INSERT INTO eventos (titulo, descricao, tipo, event_date, impacto, impacto_descricao, tags, metadados)
VALUES (
  'Task Workspace — modo Mapa Mental parado na metade',
  'Instalamos React Flow e criamos o componente MapaMental.jsx. Nodes criam e conectam, mas o auto-save no Supabase ainda não funciona — o JSON do React Flow não está sendo serializado corretamente.',
  'projeto_pausado',
  '2026-05-14',
  'neutro',
  'A aba "Área de trabalho" do Projetos está bloqueada enquanto isso não resolver.',
  ARRAY['react-flow', 'projetos', 'task-workspace', 'supabase'],
  '{"onde_parou": "O problema está em MapaMental.jsx linha ~90 — onNodesChange salva mas ao recarregar os nodes voltam para posição inicial", "proximo_passo": "Debugar o serializeGraph() e verificar se o JSON está chegando certo no Supabase", "ferramenta_ia": "Claude", "arquivos_tocados": ["src/components/MapaMental.jsx", "src/lib/useAutoSave.js"]}'
);
```

**Dúvida em aberto:**
```sql
INSERT INTO eventos (titulo, descricao, tipo, event_date, impacto, impacto_descricao, tags, metadados)
VALUES (
  'Como usar RLS com múltiplos vendedores sem vazar dados?',
  'Não entendi se a política de RLS que criamos realmente impede um vendedor de ver leads de outro via chamada direta à API. Testamos superficialmente mas não validamos com dois usuários reais.',
  'duvida_aberta',
  '2026-05-14',
  'negativo',
  'Se a RLS estiver errada, qualquer vendedor pode ver todos os leads via API — risco de segurança.',
  ARRAY['rls', 'supabase', 'segurança', 'multi-vendedor'],
  '{"contexto_retomada": "Ver policies leads_vendedor_select e leads_vendedor_update no Supabase. Criar usuário de teste Frabetti e validar que ele não vê leads do Pedro.", "ferramenta_ia": "Claude"}'
);
```

---

### INSTRUÇÃO FINAL

Após eu responder suas perguntas de fechamento:
1. Monte os registros de evento com base no que discutimos
2. Exiba um resumo formatado para minha revisão
3. Aguarde minha confirmação antes de inserir
4. Execute os INSERTs e confirme quantos registros foram criados

Priorize registrar o que ficou **incompleto** — isso é mais valioso do que registrar o que funcionou.
```

---

## COMO USAR

1. **Ao final de qualquer sessão com IA** — seja aqui no Claude, no Cursor, ChatGPT, ou qualquer outro
2. Cole o prompt + deixe a IA fazer as perguntas de fechamento
3. Responda o que foi feito, o que parou, as dúvidas
4. Confirme os registros antes de inserir
5. Da próxima vez que for retomar um projeto, acesse **Memória → Timeline → filtre por tag** para ver exatamente onde parou

## TIPOS DISPONÍVEIS

| Tipo             | Emoji | Cor      | Quando usar                           |
|------------------|-------|----------|---------------------------------------|
| `sessao_ia`      | 🤖    | Índigo   | Sessão com resultado entregue         |
| `projeto_pausado`| ⏸️    | Âmbar    | Projeto que ficou pela metade         |
| `duvida_aberta`  | ❓    | Rosa     | Dúvida técnica/conceitual em aberto   |
| `experimento`    | 🧪    | Ciano    | Teste de abordagem nova, resultado parcial |

## PROJETO SUPABASE

- **Project ID:** `mxjvjwbinbpmdpvxnuub`
- **Tabela:** `eventos`
- **URL:** `https://mxjvjwbinbpmdpvxnuub.supabase.co`
