# Funções de servidor (Edge Functions)

Inventário conferido contra a produção em **24/09/2026**. O que está aqui é a fonte;
o que está publicado e não está aqui é risco, e a lista de baixo diz o que fazer com cada caso.

## Como publicar

O deploy sai daqui, nunca do GitHub. Passe o arquivo **inteiro**: o deploy substitui o
conteúdo, e enviar um trecho derruba a função. Função pública precisa de `verify_jwt: false`,
senão o gateway barra antes do código rodar.

## Resgatadas em 24/09 (estavam publicadas sem fonte em lugar nenhum)

| Função | Situação |
|---|---|
| `blog-cover` | Em uso. Gera a capa dos posts do blog |
| `primeiro-acesso` | Em uso. Colaborador define a própria senha, com janela de 48h |
| `criar-colaborador` | Em uso. Admin cadastra pessoa sem senha |
| `webhook-leads` | Em uso. Entrada de prospect por agente externo, autenticada por chave |
| `gerar-senha-cliente` | Em uso pelo console. Só super-admin |
| `memoria-ai` | **Quebrada e com pendência de segurança.** Ver abaixo |

### memoria-ai: duas pendências

1. A versão publicada trazia uma **chave da Groq escrita no código**, como fallback do
   secret. O arquivo aqui está sem ela. **A chave publicada precisa ser rotacionada na
   Groq** e configurada como secret `GROQ_API_KEY`.
2. O `ALLOWED_ORIGIN` publicado aponta para `ai-start-erp.vercel.app`, domínio antigo.
   O app hoje é `app.celeridadeos.com.br`, então o navegador bloqueia por CORS. É por isso
   que a função não registra tráfego.

Enquanto os dois pontos não forem resolvidos, **não republicar**.

## Publicadas e descartáveis

Sem fonte, sem uso registrado e sem dono. A recomendação é apagar pelo painel do Supabase:

| Função | Por quê |
|---|---|
| `swift-endpoint` | Nome padrão de template do Supabase, criado em abril e nunca chamado |
| `hyper-service` | Idem |
| `create-teens-table` | Script de criação de tabela, de uso único, já executado |
| `academy-teens-lead` | Captação de landing da Academy, encerrada |
| `academy-executive-lead` | Idem |
| `discord-news-bot` | Bot de notícias. Falhava em 34% das execuções; o agendamento foi desligado em 24/09 |
| `discord-news-scheduler` | Par do anterior |
| `discord-webhook` | Será substituída pelo novo desenho de integração com o Discord |

## Removidas em 24/09

`cakto-webhook`, `cakto-config` e `cakto-sync`, junto da tabela, dos segredos e da tela.
Decisão do Pedro: a Cakto não será mais usada. **Falta apagar as três no painel do Supabase.**
