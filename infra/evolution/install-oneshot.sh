#!/usr/bin/env bash
# ════════════════════════════════════════════════════════════════════════
# Evolution API — instalador TUDO-EM-UM para a VPS (Ubuntu 22/24)
# Cole este bloco inteiro no terminal da VPS (como root) e dê Enter.
# Pré-requisito: o DNS de evo.celeridadeos.com.br já apontando para o IP da VPS.
# Ao final, ele imprime a URL e a EVOLUTION_API_KEY (guarde a chave!).
# ════════════════════════════════════════════════════════════════════════
set -e

DOMAIN="${DOMAIN:-evo.celeridadeos.com.br}"
EMAIL="${EMAIL:-pedro.sk82.ph@gmail.com}"

echo "▶ Gerando chaves…"
EVOLUTION_API_KEY=$(openssl rand -hex 32)
POSTGRES_PASSWORD=$(openssl rand -hex 16)

echo "▶ Instalando Docker, Nginx e Certbot…"
command -v docker >/dev/null 2>&1 || curl -fsSL https://get.docker.com | sh
apt-get update -y -qq
apt-get install -y -qq nginx certbot python3-certbot-nginx ufw

echo "▶ Firewall…"
ufw allow OpenSSH >/dev/null 2>&1 || true
ufw allow 'Nginx Full' >/dev/null 2>&1 || true
ufw --force enable >/dev/null 2>&1 || true

echo "▶ Escrevendo arquivos em /opt/evolution…"
mkdir -p /opt/evolution && cd /opt/evolution

cat > .env <<EOF
SERVER_URL=https://${DOMAIN}
EVOLUTION_API_KEY=${EVOLUTION_API_KEY}
POSTGRES_PASSWORD=${POSTGRES_PASSWORD}
EOF

cat > docker-compose.yml <<'EOF'
services:
  evolution-api:
    image: atendai/evolution-api:v2.1.1
    container_name: evolution_api
    restart: always
    depends_on: [evolution-postgres, evolution-redis]
    ports: ["127.0.0.1:8080:8080"]
    environment:
      SERVER_URL: ${SERVER_URL}
      AUTHENTICATION_API_KEY: ${EVOLUTION_API_KEY}
      DATABASE_ENABLED: "true"
      DATABASE_PROVIDER: postgresql
      DATABASE_CONNECTION_URI: postgresql://evolution:${POSTGRES_PASSWORD}@evolution-postgres:5432/evolution?schema=public
      DATABASE_SAVE_DATA_INSTANCE: "true"
      DATABASE_SAVE_DATA_NEW_MESSAGE: "true"
      DATABASE_SAVE_MESSAGE_UPDATE: "true"
      DATABASE_SAVE_DATA_CONTACTS: "true"
      DATABASE_SAVE_DATA_CHATS: "true"
      CACHE_REDIS_ENABLED: "true"
      CACHE_REDIS_URI: redis://evolution-redis:6379/0
      CACHE_REDIS_PREFIX_KEY: evolution
      CACHE_LOCAL_ENABLED: "false"
      WEBHOOK_GLOBAL_ENABLED: "false"
      LOG_LEVEL: ERROR
      DEL_INSTANCE: "false"
      QRCODE_LIMIT: "30"
      CONFIG_SESSION_PHONE_CLIENT: "Celeridade OS"
      CONFIG_SESSION_PHONE_NAME: Chrome
    volumes: ["evolution_instances:/evolution/instances"]
    networks: [evolution-net]
  evolution-postgres:
    image: postgres:16-alpine
    container_name: evolution_postgres
    restart: always
    environment:
      POSTGRES_USER: evolution
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: evolution
    volumes: ["evolution_pgdata:/var/lib/postgresql/data"]
    networks: [evolution-net]
  evolution-redis:
    image: redis:7-alpine
    container_name: evolution_redis
    restart: always
    command: redis-server --appendonly yes
    volumes: ["evolution_redis:/data"]
    networks: [evolution-net]
volumes:
  evolution_instances:
  evolution_pgdata:
  evolution_redis:
networks:
  evolution-net:
    driver: bridge
EOF

cat > /etc/nginx/sites-available/evolution <<EOF
server {
    listen 80;
    server_name ${DOMAIN};
    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        client_max_body_size 50M;
        proxy_read_timeout 600s;
    }
}
EOF
ln -sf /etc/nginx/sites-available/evolution /etc/nginx/sites-enabled/evolution
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

echo "▶ Subindo containers…"
docker compose pull
docker compose up -d

echo "▶ Aguardando o DNS de ${DOMAIN} apontar para esta VPS…"
for i in $(seq 1 30); do
  RESOLVED=$(getent hosts "${DOMAIN}" 2>/dev/null | awk '{print $1}' | head -1)
  if [ -n "${RESOLVED}" ]; then echo "  DNS resolveu para ${RESOLVED}"; break; fi
  echo "  ...ainda não resolveu (${i}/30), tentando de novo em 10s"; sleep 10
done

echo "▶ Emitindo certificado SSL…"
certbot --nginx -d "${DOMAIN}" --non-interactive --agree-tos -m "${EMAIL}" --redirect \
  || { echo "  primeira tentativa falhou, esperando 30s e tentando de novo…"; sleep 30; \
       certbot --nginx -d "${DOMAIN}" --non-interactive --agree-tos -m "${EMAIL}" --redirect; }

echo ""
echo "═══════════════════════════════════════════════"
echo " ✅ EVOLUTION NO AR"
echo " URL:  https://${DOMAIN}"
echo " KEY:  ${EVOLUTION_API_KEY}"
echo "═══════════════════════════════════════════════"
echo " >> Copie a KEY acima e mande para o Claude/Pedro <<"
