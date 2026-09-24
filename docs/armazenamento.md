# Armazenamento: o que é público e por quê

Conferido em 24/09/2026, item do bloco 2 do plano de arrumação. Bucket público significa
que **qualquer pessoa com o endereço abre o arquivo, sem login**. Isso não é erro por si só:
alguns precisam ser públicos para funcionar. O que não pode é ser público sem motivo.

| Bucket | Público | Arquivos | Por quê |
|---|---|---|---|
| `blog-media` | Sim | 71 | **Precisa.** O blog é um site separado e lê as imagens pela URL |
| `conteudo-midias` | Sim | 88 | **Precisa.** A Meta busca a imagem pelo endereço na hora de publicar no Instagram. Fechar quebra a publicação |
| `avatars` | Sim | 9 | Foto de perfil. Padrão de mercado, risco baixo |
| `board-images` | Sim | 21 | **O único que incomoda.** É imagem colada nos boards internos, que pode conter print de cliente |
| `task-files` | Não | 31 | Anexo de tarefa, com URL assinada |
| `whatsapp-midia` | Não | 19 | Mídia recebida de cliente |
| `financeiro-anexos` | Não | 0 | Comprovante e nota |
| `onboarding-anexos` | Não | 0 | Organograma e portfólio enviados pelo cliente |

## Sobre o `board-images`

Ele é público e guarda conteúdo interno. O endereço tem identificador aleatório, então
ninguém acha por tentativa, mas **um link vazado abre para qualquer um, para sempre**.

Não fechei agora por um motivo prático: o Excalidraw guarda a URL pública dentro do próprio
board. Virar privado sem migrar quebra toda imagem já colada. A correção certa é fazer o
board passar a pedir URL assinada, e migrar as 21 imagens existentes na mesma mexida.

**Enquanto isso não acontece, a regra é simples: nada de documento de cliente colado em
board.** Documento de cliente vai para a tarefa, que usa bucket privado.
