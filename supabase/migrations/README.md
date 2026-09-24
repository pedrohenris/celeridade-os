# Migrações

O esquema deste banco nasceu direto no SQL, sem arquivo. Em 24/09/2026 isso virou um
retrato versionado: `20260924000000_schema_completo_producao.sql`, com tabelas, chaves,
índices, funções, gatilhos, RLS e a lista de agendamentos dos schemas `public` e `private`.

**O retrato é a fonte da verdade do formato do banco.** Se ele estiver velho, o repositório
mente. Regenere sempre que mexer em schema.

## Como regerar

O exportador vive no banco, em `private.exportar_schema()`, sem permissão para ninguém.
Para buscá-lo por HTTP, abre-se uma ponte por alguns segundos e fecha-se em seguida.

**1. Abrir a ponte** (SQL Editor do Supabase):

```sql
create or replace function public.exportar_schema_ponte(p_token text)
returns text language plpgsql security definer set search_path = private, public, pg_catalog as $$
begin
  if p_token <> 'troque-por-um-token-qualquer' then raise exception 'token invalido'; end if;
  return private.exportar_schema();
end $$;
grant execute on function public.exportar_schema_ponte(text) to anon;
```

**2. Baixar** (no terminal, dentro de `ai-start-erp`):

```bash
URL=$(grep -h VITE_SUPABASE_URL frontend/.env | cut -d= -f2-)
KEY=$(grep -h VITE_SUPABASE_ANON_KEY frontend/.env | cut -d= -f2-)
curl -sS -X POST "$URL/rest/v1/rpc/exportar_schema_ponte" \
  -H "apikey: $KEY" -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" \
  -d '{"p_token":"troque-por-um-token-qualquer"}' \
  | python3 -c "import json,sys;print(json.load(sys.stdin))" \
  > supabase/migrations/20260924000000_schema_completo_producao.sql
```

**3. Fechar a ponte, sempre:**

```sql
drop function if exists public.exportar_schema_ponte(text);
```

## Por que essa volta toda

O exportador precisa de permissões que nenhuma conta de navegador tem, e o resultado tem
mais de 200 KB, o que inviabiliza trazer pelo painel. A ponte existe por segundos, exige
token e some depois. O exportador em si nunca fica exposto.
