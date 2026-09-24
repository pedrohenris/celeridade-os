# Discord como camada de comunicação

Construído em 24/09/2026, bloco 1 do plano de arrumação. A saída está pronta e desligada:
ela só começa a falar quando os endereços de webhook forem cadastrados.

## Como funciona

O envio sai do **próprio banco**, por `pg_net`, sem servidor novo e sem função de borda.
Os endereços de webhook ficam no schema `private`, que **não é exposto pela API**: nem o
app nem o navegador conseguem lê-los. Só as funções `security definer` abaixo.

| Peça | O que faz |
|---|---|
| `private.discord_canais` | Um endereço de webhook por canal. Chaves: `alertas`, `hoje`, `pipeline` |
| `private.discord_enviar(canal, título, texto, cor, campos)` | Manda a mensagem, no formato de embed do Discord |
| `private.discord_alertas()` | O vigia. Roda de 30 em 30 minutos |
| `private.discord_alerta_novo(chave, detalhe)` | Evita repetir o mesmo alerta antes de 24h |
| `private.discord_resumo_dia(momento)` | Placar do dia, 8h30 e 18h em dias úteis |
| `trg_discord_deal` em `deals` | Deal ganho ou perdido cai no `#pipeline` |

**Nada é marcado como "já avisado" enquanto não houver canal configurado.** No dia em que
o webhook entrar, tudo que estiver quebrado aparece na hora.

## O que o vigia observa

| Situação | Onde olha | Como aparece |
|---|---|---|
| Token do Instagram vencido ou vencendo em 7 dias | `meta_accounts` | 🔴 ou 🟡, com o nome da conta e a data |
| Conexão Google com erro, status estranho ou token parado | `oauth_connections` | 🔴 com o último erro |
| Agendamento falhando nas últimas 6 horas | `cron.job_run_details` | 🔴 com o nome e a contagem |
| WhatsApp fora de "conectado" | `whatsapp_instances` | 🟡 com o número e o status |

Esse vigia existe por causa de 21/09: o token do Instagram venceu e a operação só descobriu
três dias depois, lendo o banco na mão.

## Passo a passo para ligar

**1. No Discord**, criar o servidor (ou usar o que já existe) e três canais de texto:
`#alertas`, `#hoje` e `#pipeline`.

**2. Em cada canal**: Editar canal → Integrações → Webhooks → Novo webhook → Copiar URL.
São três endereços, um por canal.

**3. No SQL Editor do Supabase**, colar e rodar, trocando só os endereços:

```sql
insert into private.discord_canais (chave, nome, webhook_url) values
  ('alertas',  '#alertas',  'COLE_AQUI_O_WEBHOOK_DO_ALERTAS'),
  ('hoje',     '#hoje',     'COLE_AQUI_O_WEBHOOK_DO_HOJE'),
  ('pipeline', '#pipeline', 'COLE_AQUI_O_WEBHOOK_DO_PIPELINE')
on conflict (chave) do update
  set webhook_url = excluded.webhook_url, nome = excluded.nome, ativo = true;
```

> Rode isso você mesmo, no painel. Endereço de webhook é credencial: quem tem, posta no
> canal. Não precisa passar por conversa nenhuma.

**4. Testar na hora:**

```sql
select private.discord_enviar('alertas', 'Teste', 'Se você está lendo isso, funcionou.');
select private.discord_alertas();      -- deve disparar o do Instagram e o do WhatsApp
select private.discord_resumo_dia();   -- placar do dia no #hoje
```

## Como desligar

```sql
update private.discord_canais set ativo = false;                 -- cala tudo
select cron.unschedule('discord-alertas');                       -- desliga o vigia
select cron.unschedule('discord-resumo-manha');
select cron.unschedule('discord-resumo-tarde');
drop trigger if exists trg_discord_deal on public.deals;         -- desliga o pipeline
```

## O que ainda não existe

A **entrada** (Discord → Celeridade), com comandos de barra como `/tarefa` e `/lead`, exige
uma aplicação do Discord e uma função de borda que confira a assinatura de cada requisição.
Está desenhada no relatório de arquitetura de 24/09 e vale construir **depois** que a saída
provar que você usa.

A tabela `discord_usuarios`, que liga pessoa do Discord a perfil do Celeridade, também é
parte dessa segunda fase. Sem ela, ninguém executa comando pelo chat.
