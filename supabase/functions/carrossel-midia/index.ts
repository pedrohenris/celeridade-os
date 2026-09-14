/**
 * carrossel-midia — anexa um PNG gerado pela rotina da madrugada ao card do
 * conteúdo no Kanban de Marketing.
 *
 * Existe porque a rotina roda headless na máquina do Pedro e o bucket
 * conteudo-midias só aceita escrita de `authenticated`. Em vez de deixar a
 * service_role key num arquivo local, a rotina manda o arquivo para cá com um
 * segredo de escopo único (mesmo padrão dos cron_*_secret que já rodam aqui).
 *
 * Um arquivo por chamada, de propósito: dez slides em base64 numa requisição só
 * é grande o bastante para falhar no meio e deixar o card pela metade.
 *
 * POST { conteudo_id, nome, base64, ordem }
 * Header: x-cron-secret
 */
import { createClient } from 'jsr:@supabase/supabase-js@2'

const BUCKET = 'conteudo-midias'

Deno.serve(async (req) => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  )

  const provided = req.headers.get('x-cron-secret') ?? ''
  const { data: expected } = await admin.rpc('get_app_secret', {
    p_name: 'cron_carrossel_midia_secret',
  })
  if (!expected || provided !== expected) return json({ error: 'Unauthorized' }, 401)

  let corpo: { conteudo_id?: string; nome?: string; base64?: string; ordem?: number }
  try {
    corpo = await req.json()
  } catch {
    return json({ error: 'Corpo inválido' }, 400)
  }

  const { conteudo_id, nome, base64, ordem } = corpo
  if (!conteudo_id || !nome || !base64) {
    return json({ error: 'conteudo_id, nome e base64 são obrigatórios' }, 400)
  }
  if (!/^[\w.\-]+\.(png|jpg|jpeg|webp)$/i.test(nome)) {
    return json({ error: 'nome de arquivo inválido' }, 400)
  }

  // A empresa vem do conteúdo, nunca do corpo da requisição: quem chama não
  // escolhe em qual empresa grava.
  const { data: conteudo, error: cErr } = await admin
    .from('conteudos')
    .select('id, empresa_id')
    .eq('id', conteudo_id)
    .maybeSingle()
  if (cErr) return json({ error: cErr.message }, 500)
  if (!conteudo) return json({ error: 'Conteúdo não encontrado' }, 404)

  let bytes: Uint8Array
  try {
    const limpo = base64.includes(',') ? base64.split(',').pop()! : base64
    bytes = Uint8Array.from(atob(limpo), (c) => c.charCodeAt(0))
  } catch {
    return json({ error: 'base64 inválido' }, 400)
  }

  const path = `${conteudo.empresa_id}/${conteudo_id}/${nome}`
  const { error: upErr } = await admin.storage
    .from(BUCKET)
    .upload(path, bytes, { contentType: 'image/png', upsert: true })
  if (upErr) return json({ error: `upload: ${upErr.message}` }, 500)

  const { data: pub } = admin.storage.from(BUCKET).getPublicUrl(path)

  // upsert: true no storage já sobrescreve o arquivo. A linha antiga do mesmo
  // nome sai antes para o card não listar o slide duas vezes numa regeração.
  await admin.from('conteudo_midias').delete().eq('conteudo_id', conteudo_id).eq('nome', nome)

  // empresa_id explícito: o default da coluna é current_empresa_id(), que com
  // service_role não tem auth.uid() e gravaria NULL — a mídia sumiria do card.
  const { error: insErr } = await admin.from('conteudo_midias').insert({
    conteudo_id,
    nome,
    tipo: 'imagem',
    storage_path: path,
    url_publica: pub?.publicUrl ?? null,
    tamanho_bytes: bytes.byteLength,
    ordem: Number.isFinite(ordem) ? ordem : 0,
    empresa_id: conteudo.empresa_id,
  })
  if (insErr) return json({ error: `registro: ${insErr.message}` }, 500)

  return json({ ok: true, path, url: pub?.publicUrl ?? null, bytes: bytes.byteLength })
})
