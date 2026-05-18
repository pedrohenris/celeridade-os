-- =============================================================
-- Financeiro — Sócios + Movimentações manuais
-- Rodar no SQL Editor do Supabase
-- =============================================================

-- Tabela de sócios (seed: Pedro, Vinicius, Victor)
CREATE TABLE IF NOT EXISTS socios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL,
  ativo BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE socios ENABLE ROW LEVEL SECURITY;

CREATE POLICY socios_diretoria_all ON socios
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Seed inicial — só insere se a tabela estiver vazia
INSERT INTO socios (nome)
SELECT nome FROM (VALUES ('Pedro'), ('Vinicius'), ('Victor')) AS t(nome)
WHERE NOT EXISTS (SELECT 1 FROM socios);

-- Tabela de movimentações financeiras manuais (entradas e saídas)
-- Entradas automáticas do CRM continuam em `parcelas`
CREATE TABLE IF NOT EXISTS movimentacoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo TEXT NOT NULL,                    -- 'entrada' | 'saida'
  descricao TEXT NOT NULL,
  valor NUMERIC(12,2) NOT NULL,
  data DATE NOT NULL DEFAULT CURRENT_DATE,
  categoria TEXT,                        -- Ferramentas | Marketing | Infraestrutura | Pessoal | Impostos | Outros
  forma_pagamento TEXT,                  -- 'dinheiro_proprio' | 'cartao_pessoal' (só para saídas pessoais)
  pago_por UUID REFERENCES socios(id) ON DELETE SET NULL,
  reembolsado BOOLEAN DEFAULT FALSE,
  data_reembolso DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE movimentacoes ENABLE ROW LEVEL SECURITY;

CREATE POLICY movimentacoes_diretoria_all ON movimentacoes
  FOR ALL TO authenticated USING (true) WITH CHECK (true);
