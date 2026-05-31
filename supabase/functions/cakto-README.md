# Integração Cakto (gateway de pagamento)

Integração do gateway **Cakto** com o módulo Financeiro do Celeridade OS.
Docs oficiais: https://docs.cakto.com.br

## Arquitetura (segura)

```
Cakto (vendas)  ──webhook──►  Edge Function cakto-webhook ──► movimentacoes (entrada) + cakto_transacoes
Frontend (admin) ──invoke──►  cakto-config  (salva credenciais em private.secrets)
Frontend (admin) ──invoke──►  cakto-sync    (puxa pedidos via API REST e reconcilia)
```

As credenciais **nunca** ficam no frontend nem no git. Vivem em `private.secrets`
(schema não exposto na API REST), lidas só pelas Edge Functions via `service_role`
através dos RPCs `get_app_secret` / `set_app_secret` / `has_app_secret`.

## Secrets usados (private.secrets)
- `CAKTO_CLIENT_ID` — client_id da Cakto API
- `CAKTO_CLIENT_SECRET` — client_secret da Cakto API
- `CAKTO_WEBHOOK_SECRET` — secret configurado no webhook da Cakto (validação)

Configuráveis pelo ERP: **Financeiro → aba 💳 Cakto → ⚙️ Configurar** (admin/sócio).

## Edge Functions (deployadas)
| Função | verify_jwt | Papel |
|---|---|---|
| `cakto-webhook` | **false** | Recebe eventos da Cakto. Valida `payload.secret` == `CAKTO_WEBHOOK_SECRET`. Eventos aprovados viram **entrada** (categoria Receita); estornos/chargebacks viram **saída**. Tudo é gravado em `cakto_transacoes`. |
| `cakto-config` | true | Admin/sócio salvam credenciais e consultam status (sem expor valores). |
| `cakto-sync` | true | Admin/sócio: pega token OAuth2 (`POST /public_api/token/`), busca `GET /api/orders` e reconcilia. |

## API Cakto (referência)
- **Token:** `POST https://api.cakto.com.br/public_api/token/` (form-urlencoded: client_id, client_secret) → `access_token` (Bearer, ~10h)
- **Pedidos:** `GET https://api.cakto.com.br/api/orders?page=&limit=&status=&ordering=-created_at`
- **Webhook payload:** `{ event, secret, data:{ id, amount, baseAmount, fees, customer:{name,email,...}, product:{name,...}, payment:{status, paidAt, paymentMethod} } }`
- **Eventos:** purchase_approved, purchase_refused, pix_gerado, boleto_gerado, refund, chargeback, subscription_created/renewed/canceled, etc.

## URL do webhook (configurar no painel Cakto)
```
https://ibtxxduwighraaqahagn.supabase.co/functions/v1/cakto-webhook
```

## Dedupe / contabilidade
- `movimentacoes.cakto_order_id` (índice único parcial) evita lançamento duplicado.
- Entrada de venda: `cakto_order_id = <id do pedido>`.
- Estorno: `cakto_order_id = <id>:estorno` (não colide com a entrada).

## ⚠️ Atenção a verificar com vendas reais
- **Unidade do valor:** assumido em **reais** (decimal). Se a Cakto enviar **centavos**,
  trocar `VALOR_EM_CENTAVOS = true` em `cakto-webhook` e `cakto-sync`.
- **Nomes de status** considerados "pago" no sync: paid/approved/aprovado/pago/completed.
  Ajustar se a Cakto usar outro rótulo.
- **Aninhamento de campos** do payload: o código tenta nested (`data.customer`,
  `data.product`, `data.payment`) e também campos achatados — validar com 1 venda real.
