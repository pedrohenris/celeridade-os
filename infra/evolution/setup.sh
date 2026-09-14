#!/usr/bin/env bash
# ════════════════════════════════════════════════════════════════════
# setup.sh — prepara a VPS (Ubuntu 22/24) e sobe a Evolution API.
# Rode como root:  bash setup.sh
# Pré-requisito: editar o .env ANTES (copie de .env.example).
# ════════════════════════════════════════════════════════════════════
set -euo pipefail

DOMAIN="${DOMAIN:-evo.aistart.com.br}"
EMAIL="${EMAIL:-pedro.sk82.ph@gmail.com}"
APP_DIR="/opt/evolution"

echo "▶ 1/6 — Atualizando o sistema…"
apt-get update -y && apt-get upgrade -y

echo "▶ 2/6 — Instalando Docker + Nginx + Certbot…"
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
fi
apt-get install -y nginx certbot python3-certbot-nginx ufw

echo "▶ 3/6 — Firewall (SSH + HTTP/HTTPS)…"
ufw allow OpenSSH || true
ufw allow 'Nginx Full' || true
ufw --force enable || true

echo "▶ 4/6 — Copiando arquivos para ${APP_DIR}…"
mkdir -p "${APP_DIR}"
cp docker-compose.yml "${APP_DIR}/"
cp .env "${APP_DIR}/" 2>/dev/null || { echo "✗ Falta o arquivo .env (copie de .env.example e preencha)"; exit 1; }

echo "▶ 5/6 — Subindo os containers…"
cd "${APP_DIR}"
docker compose pull
docker compose up -d

echo "▶ 6/6 — Nginx + SSL para ${DOMAIN}…"
cp - /etc/nginx/sites-available/evolution < nginx-evolution.conf 2>/dev/null || \
  cp "$(dirname "$0")/nginx-evolution.conf" /etc/nginx/sites-available/evolution
sed -i "s/evo.aistart.com.br/${DOMAIN}/g" /etc/nginx/sites-available/evolution
ln -sf /etc/nginx/sites-available/evolution /etc/nginx/sites-enabled/evolution
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx
certbot --nginx -d "${DOMAIN}" --non-interactive --agree-tos -m "${EMAIL}" --redirect

echo ""
echo "✅ Pronto! Evolution disponível em https://${DOMAIN}"
echo "   Teste:  curl https://${DOMAIN}  (deve responder com a versão da API)"
