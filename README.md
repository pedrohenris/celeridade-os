# AI Start ERP

Painel executivo interno da **AI Start** — consultoria de IA brasileira.
Stack: **React + Vite + Tailwind** (frontend) · **Supabase** (PostgreSQL + Auth + Edge Functions) · hospedagem **Hostinger** (build estático).

---

## Estrutura

```
ai-start-erp/
├── frontend/                  # React + Vite (Hostinger)
│   ├── src/
│   │   ├── pages/             # Dashboard, Login, CRM, Projetos, …
│   │   ├── components/        # Sidebar, Topbar, Layout, MetricCard, Icons
│   │   ├── hooks/             # useAuth
│   │   ├── lib/supabase.js    # Cliente Supabase
│   │   ├── App.jsx            # Rotas
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
│
└── supabase/
    ├── migrations/            # 0001_initial_schema.sql
    └── functions/             # event-bus, auto-followup, auto-onboarding, sla-alerts
```

---

## Rodando local

```bash
cd frontend
cp .env.example .env          # cole sua VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
npm install
npm run dev                   # http://localhost:5173
```

> **Dica:** coloque o arquivo `logo-aistart.png` (fundo azul, texto amarelo) em `frontend/public/logo-aistart.png` — já é referenciado como favicon.

---

## Banco de dados

1. Crie um projeto no [Supabase](https://supabase.com).
2. Abra o **SQL Editor** e rode o conteúdo de `supabase/migrations/0001_initial_schema.sql`.
3. Em **Authentication → Providers**, habilite **Email**.
4. Crie o usuário da diretoria em **Authentication → Users → Add user**.

O schema inclui RLS ativada com policy genérica `authenticated = acesso total` (role única "Diretoria").

---

## Deploy (Hostinger)

```bash
cd frontend
npm run build                 # gera /dist
# Upload do conteúdo de /dist para a pasta pública do Hostinger
```

Configurar variáveis de ambiente **no build** (Hostinger aceita via painel ou CI):
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

> Como é SPA com React Router, configure o rewrite no Hostinger para servir `index.html` em qualquer rota.
> `.htaccess` sugerido:
> ```apache
> RewriteEngine On
> RewriteBase /
> RewriteRule ^index\.html$ - [L]
> RewriteCond %{REQUEST_FILENAME} !-f
> RewriteCond %{REQUEST_FILENAME} !-d
> RewriteRule . /index.html [L]
> ```

---

## Edge Functions (a implementar)

| Função            | Gatilho                        | Ação                                                   |
|-------------------|--------------------------------|--------------------------------------------------------|
| `event-bus`       | Orquestrador                   | Roteia eventos para handlers                           |
| `auto-onboarding` | `deals.status = 'ganho'`       | Cria projeto + onboarding + contrato com parcelas      |
| `auto-followup`   | Registro de contato em lead    | Agenda próximo follow-up automaticamente               |
| `sla-alerts`      | Cron diário                    | Marca tasks/parcelas atrasadas e dispara alertas       |

---

## Identidade visual

- **Azul** `#2222FF` (principal)
- **Amarelo** `#FFD000` (acentos)
- **Preto** `#08080C` (fundo)
- Fontes: **Syne** (display) + **DM Sans** (corpo)

---

## Status atual

✅ Foundation pronto:
- Estrutura React + Vite + Tailwind
- Cliente Supabase + hook de auth
- Login funcional
- Layout base (sidebar 7 módulos + topbar)
- Dashboard com KPIs, tasks do dia, follow-ups e metas — tudo lendo do Supabase

⏳ Próximos: escolher qual dos 6 módulos implementar primeiro (CRM, Projetos, Onboarding, Financeiro, Marketing, Prospecção).
