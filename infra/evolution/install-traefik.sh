#!/usr/bin/env bash
# ════════════════════════════════════════════════════════════════════════
# Evolution API — instalação na VPS Hostinger (template Docker + Traefik)
# Encaixa a Evolution no Traefik existente (SSL automático Let's Encrypt).
# NÃO instala Nginx/certbot (o Traefik já cuida do 80/443).
# ════════════════════════════════════════════════════════════════════════
set -e

DOMAIN="evo.celeridadeos.com.br"
EVOLUTION_API_KEY=$(openssl rand -hex 32)
POSTGRES_PASSWORD=$(openssl rand -hex 16)

mkdir -p /docker/evolution && cd /docker/evolution

cat > .env <<EOF
EVOLUTION_API_KEY=${EVOLUTION_API_KEY}
POSTGRES_PASSWORD=${POSTGRES_PASSWORD}
EOF

cat > docker-compose.yml <<'YAML'
services:
  evolution-api:
    image: atendai/evolution-api:v2.1.1
    container_name: evolution_api
    restart: always
    depends_on: [evolution-postgres, evolution-redis]
    environment:
      SERVER_URL: https://evo.celeridadeos.com.br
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
      LOG_LEVEL: ERROR
      DEL_INSTANCE: "false"
      CONFIG_SESSION_PHONE_CLIENT: "Celeridade OS"
      CONFIG_SESSION_PHONE_NAME: Chrome
    volumes: ["evolution_instances:/evolution/instances"]
    networks: [evolution-net]
    labels:
      - "traefik.enable=true"
      - "traefik.http.routers.evolution.entrypoints=websecure"
      - "traefik.http.routers.evolution.rule=Host(`evo.celeridadeos.com.br`)"
      - "traefik.http.routers.evolution.tls.certresolver=letsencrypt"
      - "traefik.http.services.evolution.loadbalancer.server.port=8080"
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
YAML

docker compose pull
docker compose up -d

echo ""
echo "==================================================="
echo " EVOLUTION SUBIU. URL: https://${DOMAIN}"
echo " KEY: ${EVOLUTION_API_KEY}"
echo "==================================================="
