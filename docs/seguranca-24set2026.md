# Achado de segurança — 24/09/2026

Apareceu durante a arrumação do bloco 2, ao revisar quem pode executar cada função.

## O que estava aberto

`public.get_app_secret(name)` é `SECURITY DEFINER`, lê a tabela `private.secrets` e **não
conferia permissão nenhuma**. O papel `authenticated` tinha permissão de execução. Na
prática, qualquer pessoa logada no Celeridade, de qualquer empresa, podia chamar:

```
POST /rest/v1/rpc/get_app_secret   {"p_name": "evolution_api_key"}
```

e receber o segredo em texto puro. O mesmo valia para:

| Função | O que dava para fazer |
|---|---|
| `get_app_secret` | Ler qualquer segredo: chaves do Google, Meta, Stripe, Evolution, Anthropic e a chave que criptografa os tokens |
| `set_app_secret` | **Escrever** por cima de qualquer segredo |
| `has_app_secret` | Descobrir quais segredos existem |
| `oauth_get_tokens` | Ler os tokens OAuth guardados, criptografados |
| `oauth_save_tokens` | Gravar tokens |

Quem tem login hoje: os três sócios e usuários de empresas-cliente dentro do mesmo banco.

## O que foi feito

Execução revogada de `public`, `anon` e `authenticated`. Só `service_role` continua, que é
o que as funções de borda usam. Conferido depois da mudança:

- chamada anônima responde `permission denied for function get_app_secret`;
- o agendamento de renovação de token roda e responde `{"ok":true}`, ou seja, as funções de
  borda seguem lendo o segredo normalmente.

## O que ainda vale fazer

**Não há sinal de que alguém tenha usado.** A função não é chamada pelo app, só pelas
funções de borda, então descobrir o nome exigiria inspecionar o código do servidor. Ainda
assim, a porta ficou aberta por meses, e trocar segredo é barato:

| Segredo | Prioridade | Observação |
|---|---|---|
| `evolution_api_key` | Alta | Já ia ser trocada quando a VPS voltar |
| `instagram_app_secret` | Alta | Troca no painel da Meta |
| `google_client_secret` | Alta | Troca no Google Cloud Console |
| `ANTHROPIC_API_KEY` | Média | Pouco usada, troca barata |
| `STRIPE_SECRET_KEY` | Média | O Stripe está parado; dá para apagar o segredo |
| `token_encryption_key` | Avaliar | Trocar invalida os tokens guardados e obriga a reconectar as três contas Google |

## A lição que fica

O Postgres concede execução a **todo mundo** em função nova. Toda função `SECURITY DEFINER`
criada daqui para frente nasce com `revoke all ... from public, anon, authenticated` e um
`grant` explícito para quem precisa.
