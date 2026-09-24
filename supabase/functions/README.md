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
| `memoria-ai` | **Groq encerrado por decisão de 24/09.** O chat da Memória saiu do app junto. A chave da Groq que estava escrita no código publicado precisa ser REVOGADA |

## Removidas em 24/09

`cakto-webhook`, `cakto-config` e `cakto-sync`, junto da tabela, dos segredos e da tela.
Decisão do Pedro: a Cakto não será mais usada. **Falta apagar as três no painel do Supabase.**
