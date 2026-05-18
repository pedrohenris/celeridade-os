-- =============================================================
-- AI Start ERP — Schema inicial
-- Executar no SQL Editor do Supabase (ou via CLI)
-- =============================================================

-- Extensão para gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------- CRM / VENDAS ----------
CREATE TABLE IF NOT EXISTS leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL,
  empresa TEXT,
  email TEXT,
  telefone TEXT,
  origem TEXT,
  status TEXT DEFAULT 'novo',
  temperatura TEXT DEFAULT 'frio',
  responsavel UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS deals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID REFERENCES leads(id) ON DELETE SET NULL,
  titulo TEXT NOT NULL,
  valor NUMERIC(12,2),
  status TEXT DEFAULT 'aberto',
  data_fechamento DATE,
  produto TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ---------- PROJETOS / SCRUM ----------
CREATE TABLE IF NOT EXISTS projetos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL,
  cliente TEXT,
  deal_id UUID REFERENCES deals(id) ON DELETE SET NULL,
  status TEXT DEFAULT 'ativo',
  data_inicio DATE,
  data_fim DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sprints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  projeto_id UUID REFERENCES projetos(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  data_inicio DATE,
  data_fim DATE,
  status TEXT DEFAULT 'planejada'
);

CREATE TABLE IF NOT EXISTS tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sprint_id UUID REFERENCES sprints(id) ON DELETE SET NULL,
  projeto_id UUID REFERENCES projetos(id) ON DELETE SET NULL,
  titulo TEXT NOT NULL,
  descricao TEXT,
  status TEXT DEFAULT 'backlog',
  prioridade TEXT DEFAULT 'media',
  responsavel UUID REFERENCES auth.users(id),
  data_vencimento DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ---------- ONBOARDING ----------
CREATE TABLE IF NOT EXISTS onboardings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id UUID REFERENCES deals(id) ON DELETE SET NULL,
  cliente TEXT NOT NULL,
  status TEXT DEFAULT 'iniciado',
  sla_dias INTEGER DEFAULT 30,
  data_inicio DATE DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS onboarding_etapas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  onboarding_id UUID REFERENCES onboardings(id) ON DELETE CASCADE,
  titulo TEXT NOT NULL,
  concluido BOOLEAN DEFAULT FALSE,
  ordem INTEGER,
  data_conclusao DATE
);

-- ---------- FINANCEIRO ----------
CREATE TABLE IF NOT EXISTS contratos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id UUID REFERENCES deals(id) ON DELETE SET NULL,
  cliente TEXT NOT NULL,
  valor_total NUMERIC(12,2),
  produto TEXT,
  data_inicio DATE,
  status TEXT DEFAULT 'ativo'
);

CREATE TABLE IF NOT EXISTS parcelas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contrato_id UUID REFERENCES contratos(id) ON DELETE CASCADE,
  numero INTEGER,
  valor NUMERIC(12,2),
  data_vencimento DATE,
  data_pagamento DATE,
  status TEXT DEFAULT 'pendente'
);

-- ---------- MARKETING / CONTEÚDO ----------
CREATE TABLE IF NOT EXISTS conteudos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  titulo TEXT NOT NULL,
  tipo TEXT,
  canal TEXT,
  status TEXT DEFAULT 'ideia',
  data_publicacao TIMESTAMPTZ,
  responsavel UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ---------- PROSPECÇÃO ----------
CREATE TABLE IF NOT EXISTS prospects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL,
  empresa TEXT,
  email TEXT,
  telefone TEXT,
  segmento TEXT,
  status TEXT DEFAULT 'novo',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS followups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID REFERENCES leads(id) ON DELETE SET NULL,
  prospect_id UUID REFERENCES prospects(id) ON DELETE SET NULL,
  tipo TEXT,
  data_agendada TIMESTAMPTZ,
  realizado BOOLEAN DEFAULT FALSE,
  anotacoes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================================
-- RLS — Role única "Diretoria" (acesso total para autenticados)
-- =============================================================
ALTER TABLE leads             ENABLE ROW LEVEL SECURITY;
ALTER TABLE deals             ENABLE ROW LEVEL SECURITY;
ALTER TABLE projetos          ENABLE ROW LEVEL SECURITY;
ALTER TABLE sprints           ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks             ENABLE ROW LEVEL SECURITY;
ALTER TABLE onboardings       ENABLE ROW LEVEL SECURITY;
ALTER TABLE onboarding_etapas ENABLE ROW LEVEL SECURITY;
ALTER TABLE contratos         ENABLE ROW LEVEL SECURITY;
ALTER TABLE parcelas          ENABLE ROW LEVEL SECURITY;
ALTER TABLE conteudos         ENABLE ROW LEVEL SECURITY;
ALTER TABLE prospects         ENABLE ROW LEVEL SECURITY;
ALTER TABLE followups         ENABLE ROW LEVEL SECURITY;

-- Policy genérica: qualquer usuário autenticado tem acesso total
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'leads','deals','projetos','sprints','tasks','onboardings',
    'onboarding_etapas','contratos','parcelas','conteudos',
    'prospects','followups'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO authenticated USING (true) WITH CHECK (true);',
      t || '_diretoria_all', t
    );
  END LOOP;
END $$;

-- =============================================================
-- Job simples: marcar parcelas atrasadas e tasks atrasadas
-- (pode rodar via cron ou edge function `sla-alerts`)
-- =============================================================
-- UPDATE parcelas SET status = 'atrasado'
--   WHERE status = 'pendente' AND data_vencimento < CURRENT_DATE;
