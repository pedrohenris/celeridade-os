#!/usr/bin/env bash
# verificar-deploy.sh — conferência rápida depois de publicar.
#
# Existe por causa de 24/09/2026: um deploy subiu sem as variáveis de ambiente,
# o bundle passou a lançar erro no carregamento e o app ficou com tela branca.
# O service worker escondeu isso por horas, servindo a versão antiga do cache.
# Nenhum alerta disparou porque ninguém estava olhando.
#
# Uso: ./verificar-deploy.sh [url]

set -u
URL="${1:-https://app.celeridadeos.com.br}"
falhou=0

echo "Conferindo $URL"

html=$(curl -fsS --max-time 20 "$URL/") || { echo "✗ a página não respondeu"; exit 1; }

bundle=$(printf '%s' "$html" | grep -o '/assets/index-[^"]*\.js' | head -1)
if [ -z "$bundle" ]; then
  echo "✗ o index.html não referencia nenhum bundle"
  exit 1
fi
echo "· bundle: $bundle"

tipo=$(curl -fsS -o /tmp/_bundle.js -w '%{content_type}' --max-time 30 "$URL$bundle") || {
  echo "✗ o bundle não baixou"; exit 1; }

case "$tipo" in
  *javascript*) echo "· tipo servido: $tipo" ;;
  *) echo "✗ o bundle voltou como '$tipo' em vez de JavaScript (reescrita do vercel.json)"; falhou=1 ;;
esac

# A URL do Supabase é injetada no build. Se não estiver aqui, faltou variável de
# ambiente no projeto da Vercel e o app quebra no carregamento.
if grep -q 'supabase\.co' /tmp/_bundle.js; then
  echo "· configuração do Supabase embutida: ok"
else
  echo "✗ o bundle saiu SEM a configuração do Supabase — confira 'vercel env ls'"
  falhou=1
fi

rm -f /tmp/_bundle.js
[ "$falhou" -eq 0 ] && echo "tudo certo" || echo "deploy com problema, não avise que subiu"
exit "$falhou"
