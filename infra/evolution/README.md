# WhatsApp no Celeridade OS — Evolution API na VPS Hostinger

Guia completo para conectar o WhatsApp ao CRM. Tempo estimado: **~30 minutos**.

```
┌──────────────┐   webhook    ┌─────────────────┐   grava   ┌──────────────┐
│  WhatsApp    │ ───────────▶ │  Evolution API   │ ────────▶ │   Supabase   │
│  (celular)   │              │   (sua VPS)      │  (Edge Fn) │ whatsapp_msgs│
└──────────────┘ ◀─────────── └─────────────────┘ ◀──────── └──────────────┘
                   envia                    whatsapp-send        CRM (chat)
```

A Evolution API roda **na sua VPS**. O ERP fala com ela por 3 Edge Functions já publicadas
(`whatsapp-instance`, `whatsapp-send`, `whatsapp-webhook`). A chave da Evolution e a URL ficam
guardadas como **secrets no Supabase** — nunca no frontend.

---

## Passo 1 — Apontar o subdomínio para a VPS

No painel da Hostinger (ou onde gerencia o DNS de `aistart.com.br`), crie um registro **A**:

| Tipo | Nome  | Valor                |
|------|-------|----------------------|
| A    | `evo` | `IP_DA_SUA_VPS`      |

Resultado: `evo.aistart.com.br` → sua VPS. (Espere o DNS propagar, ~5–30 min. Teste com `ping evo.aistart.com.br`.)

---

## Passo 2 — Subir a Evolution na VPS

Conecte por SSH na VPS (`ssh root@IP_DA_VPS`) e envie esta pasta `infra/evolution` para ela.
Forma rápida — copie os 4 arquivos via `scp` da sua máquina:

```bash
scp -r "infra/evolution" root@IP_DA_VPS:/root/evolution-setup
ssh root@IP_DA_VPS
cd /root/evolution-setup
```

Agora gere as chaves e crie o `.env`:

```bash
cp .env.example .env
echo "Chave da API:    $(openssl rand -hex 32)"
echo "Senha do Postgres: $(openssl rand -hex 16)"
nano .env   # cole as duas chaves geradas + confirme SERVER_URL=https://evo.aistart.com.br
```

> ⚠️ **Guarde a `EVOLUTION_API_KEY`** — você vai colá-la no Supabase no Passo 3.

Rode o setup (instala Docker + Nginx + SSL e sobe tudo):

```bash
chmod +x setup.sh
DOMAIN=evo.aistart.com.br EMAIL=pedro.sk82.ph@gmail.com bash setup.sh
```

Ao final, teste:

```bash
curl https://evo.aistart.com.br
# deve responder algo como {"status":200,"message":"Welcome to the Evolution API ...","version":"2.x.x"}
```

---

## Passo 3 — Guardar as credenciais no Supabase

As Edge Functions leem a URL e a chave de `private.secrets`. Atualize os dois valores
(SQL Editor do Supabase ou peça ao Claude para rodar):

```sql
UPDATE private.secrets SET value = 'https://evo.aistart.com.br' WHERE name = 'evolution_api_url';
UPDATE private.secrets SET value = 'A_CHAVE_QUE_VOCE_GEROU'     WHERE name = 'evolution_api_key';
```

(As linhas já existem, vazias. É só preencher.)

---

## Passo 4 — Conectar o número no ERP

1. Abra o **CRM** no Celeridade OS.
2. Clique no botão **💬 WhatsApp** (no topo, visível para admin/sócio).
3. Clique **Conectar WhatsApp** → vai aparecer um **QR code**.
4. No celular: **WhatsApp → Aparelhos conectados → Conectar um aparelho** → escaneie.
5. O status vira **● Conectado** sozinho em alguns segundos. Pronto. ✅

> Use um **número dedicado ao atendimento** (chip da empresa), não o pessoal.
> O WhatsApp permite só um "aparelho web" por número.

---

## Passo 5 — Usar

- **Conversar:** abra um lead no CRM → aba **💬 WhatsApp** → digite e envie. As respostas
  do cliente aparecem ali ao vivo.
- **Vínculo automático:** quando alguém manda mensagem para o número, o sistema acha o lead
  pelo telefone (compara os últimos 8 dígitos) e anexa a conversa. Se não existir lead com
  aquele número, a mensagem fica guardada e aparece assim que você cadastrar o contato.

---

## Manutenção

```bash
cd /opt/evolution
docker compose logs -f evolution-api   # ver logs
docker compose restart evolution-api   # reiniciar
docker compose pull && docker compose up -d   # atualizar versão
```

O certificado SSL renova sozinho (certbot timer). Backups da Evolution: o volume
`evolution_pgdata` guarda as sessões; o histórico “oficial” das conversas fica no Supabase.

---

## Resolução de problemas

| Sintoma | Causa provável | Solução |
|---|---|---|
| Botão diz "Evolution API não configurada" | Secrets vazios | Passo 3 |
| QR não aparece | Evolution fora do ar | `docker compose logs -f` / `curl https://evo.aistart.com.br` |
| Conecta mas mensagens recebidas não chegam | Webhook não configurado | Reclique "Conectar" (reconfigura o webhook) e veja os logs da função `whatsapp-webhook` no Supabase |
| "WhatsApp desconectado" ao enviar | Sessão caiu | Reabra 💬 WhatsApp → Conectar e escaneie de novo |
| Mensagem não vincula ao lead | Telefone diferente do cadastrado | Confirme o telefone no lead (DDD + número) |

---

## Segurança

- A Evolution só escuta em `127.0.0.1:8080`; o acesso externo é **só via HTTPS pelo Nginx**.
- A `EVOLUTION_API_KEY` protege toda a API e vive só no `.env` da VPS + `private.secrets` do Supabase.
- O webhook é autenticado por um `webhook_token` único por instância (na query string) — só a
  Evolution configurada por você consegue gravar mensagens.
- Tudo é isolado por empresa (`empresa_id` + RLS): cada tenant só vê o próprio WhatsApp.
