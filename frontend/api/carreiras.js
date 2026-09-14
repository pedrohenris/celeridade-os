// api/carreiras.js — página PÚBLICA de carreiras renderizada no servidor (Vercel
// serverless), para que o conteúdo e o JSON-LD (Google Empregos) cheguem prontos no
// HTML. GET = renderiza a página; POST = recebe a candidatura (com honeypot anti-spam)
// e chama a RPC candidatar_vaga. Multi-tenant via ?slug= (rewrite de /carreiras/:slug).

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || 'https://ibtxxduwighraaqahagn.supabase.co'
const ANON = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlidHh4ZHV3aWdocmFhcWFoYWduIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ5ODcxNjMsImV4cCI6MjA5MDU2MzE2M30.nQZAXp7ZNYoUb9xxDLxn8RKNF7ggMd38q3Poh61gFbA'

const TIPO_LABEL = { clt: 'CLT', pj: 'PJ', estagio: 'Estágio', freelancer: 'Freelancer', socio: 'Sócio' }
const EMP_TYPE = { clt: 'FULL_TIME', pj: 'CONTRACTOR', estagio: 'INTERN', freelancer: 'CONTRACTOR', socio: 'OTHER' }

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const safeJson = (o) => JSON.stringify(o).replace(/</g, '\\u003c')

async function rpc(fn, body) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: ANON, Authorization: `Bearer ${ANON}` },
    body: JSON.stringify(body),
  })
  const txt = await r.text()
  let data = null
  try { data = txt ? JSON.parse(txt) : null } catch { /* ignore */ }
  return { ok: r.ok, status: r.status, data, raw: txt }
}

export default async function handler(req, res) {
  const slug = (req.query?.slug || '').toString().trim()

  // ── Candidatura (POST) ───────────────────────────────────────
  if (req.method === 'POST') {
    let body = req.body
    if (typeof body === 'string') { try { body = JSON.parse(body) } catch { body = {} } }
    body = body || {}
    // Honeypot: campo "website" deve vir vazio. Tempo mínimo de preenchimento (anti-bot).
    if ((body.website || '').trim() !== '') return res.status(200).json({ ok: true }) // finge sucesso p/ bot
    const dt = Number(body.ts) ? Date.now() - Number(body.ts) : 9999
    if (dt < 1500) return res.status(429).json({ ok: false, error: 'Muito rápido.' })
    if (!body.vaga_id || !(body.nome || '').trim()) return res.status(400).json({ ok: false, error: 'Dados incompletos.' })
    const { ok, data } = await rpc('candidatar_vaga', {
      p_vaga_id: body.vaga_id, p_nome: body.nome, p_email: body.email || null,
      p_telefone: body.telefone || null, p_cv_url: body.cv_url || null, p_notas: body.notas || null,
    })
    if (!ok) return res.status(400).json({ ok: false, error: 'Não foi possível enviar.' })
    return res.status(200).json({ ok: true, id: data })
  }

  // ── Página (GET) ─────────────────────────────────────────────
  const { ok, data } = await rpc('carreiras', { p_slug: slug })
  const empresa = ok && data ? data.empresa : null
  const vagas = ok && data && Array.isArray(data.vagas) ? data.vagas : []

  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300')

  if (!empresa) {
    return res.status(404).send(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Carreiras</title><body style="font-family:Inter,system-ui,sans-serif;display:flex;height:100vh;align-items:center;justify-content:center;color:#64748B">Página de carreiras não encontrada.</body></html>`)
  }

  const jsonLd = vagas.map((v) => ({
    '@context': 'https://schema.org/', '@type': 'JobPosting',
    title: v.titulo, description: v.descricao || v.titulo,
    datePosted: v.created_at ? new Date(v.created_at).toISOString().slice(0, 10) : undefined,
    employmentType: EMP_TYPE[v.tipo_contratacao] || 'OTHER',
    hiringOrganization: { '@type': 'Organization', name: empresa.nome, logo: empresa.logo_url || undefined },
    jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressCountry: 'BR' } },
    directApply: true,
  }))

  const vagasHtml = vagas.length === 0
    ? `<div class="card empty">Nenhuma vaga aberta no momento. Volte em breve! 👋</div>`
    : vagas.map((v) => `
      <div class="card vaga">
        <div class="vaga-head">
          <div>
            <h2>${esc(v.titulo)}</h2>
            <div class="meta"><span class="pill">${esc(TIPO_LABEL[v.tipo_contratacao] || v.tipo_contratacao)}</span>${v.setor ? ` · ${esc(v.setor)}` : ''}</div>
          </div>
          <button class="btn" onclick="toggle('${v.id}')" id="b-${v.id}">Candidatar-se</button>
        </div>
        ${v.descricao ? `<p class="desc">${esc(v.descricao)}</p>` : ''}
        <form class="apply" id="f-${v.id}" data-vaga="${v.id}" onsubmit="return enviar(event,'${v.id}')">
          <input type="text" name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
          <div class="grid">
            <input name="nome" placeholder="Seu nome*" required>
            <input name="email" type="email" placeholder="E-mail">
            <input name="telefone" placeholder="Telefone / WhatsApp">
            <input name="cv_url" placeholder="Link do currículo / LinkedIn">
          </div>
          <textarea name="notas" placeholder="Conte um pouco sobre você (opcional)"></textarea>
          <button type="submit" class="btn">Enviar candidatura</button>
          <div class="msg" id="m-${v.id}"></div>
        </form>
      </div>`).join('')

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Carreiras · ${esc(empresa.nome)}</title>
<meta name="description" content="Vagas abertas em ${esc(empresa.nome)}. Candidate-se — sua candidatura chega direto ao nosso time.">
<meta property="og:title" content="Carreiras · ${esc(empresa.nome)}">
<meta property="og:description" content="Veja as vagas abertas e candidate-se.">
${empresa.logo_url ? `<meta property="og:image" content="${esc(empresa.logo_url)}">` : ''}
<script type="application/ld+json">${safeJson(jsonLd)}</script>
<style>
  *{box-sizing:border-box} body{margin:0;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#11121A;background:linear-gradient(135deg,#EFF6FF 0%,#F5F3FF 50%,#F0FDFA 100%);min-height:100vh}
  .wrap{max-width:760px;margin:0 auto;padding:48px 20px}
  header{margin-bottom:28px;display:flex;align-items:center;gap:16px}
  header img{height:48px;width:auto}
  .eyebrow{font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#2222FF}
  h1{font-size:30px;font-weight:800;margin:2px 0 0}
  .sub{color:#64748B;font-size:14px;margin-top:6px}
  .card{background:#fff;border:1px solid #E8E9F2;border-radius:14px;padding:20px;box-shadow:0 2px 10px rgba(15,23,42,.04)}
  .card+.card{margin-top:12px}
  .empty{text-align:center;color:#64748B;padding:40px}
  .vaga-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
  h2{font-size:17px;font-weight:700;margin:0}
  .meta{font-size:12px;color:#64748B;margin-top:4px}
  .pill{background:rgba(34,34,255,.1);color:#2222FF;border-radius:100px;padding:2px 8px;font-weight:600}
  .desc{font-size:13px;color:#3A3B49;margin:12px 0 0;white-space:pre-wrap}
  .btn{background:#2222FF;color:#fff;border:0;border-radius:8px;padding:9px 16px;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap}
  .btn:hover{background:#1818cc}
  .apply{display:none;margin-top:16px;border-top:1px solid #E8E9F2;padding-top:16px}
  .apply.open{display:block}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  @media(max-width:520px){.grid{grid-template-columns:1fr}}
  .apply input,.apply textarea{width:100%;border:1px solid #E8E9F2;border-radius:8px;padding:9px 11px;font-size:13px;font-family:inherit;background:#fff;color:#11121A;margin-bottom:10px}
  .apply input:focus,.apply textarea:focus{outline:0;border-color:#2222FF}
  .apply textarea{min-height:70px}
  .hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}
  .msg{font-size:13px;margin-top:8px}
  .msg.ok{color:#19C37D}.msg.err{color:#E2445C}
  footer{text-align:center;color:#94A3B8;font-size:11px;margin-top:40px}
</style>
</head>
<body>
<div class="wrap">
  <header>
    ${empresa.logo_url ? `<img src="${esc(empresa.logo_url)}" alt="${esc(empresa.nome)}">` : ''}
    <div>
      <div class="eyebrow">Trabalhe na</div>
      <h1>${esc(empresa.nome)}</h1>
    </div>
  </header>
  <p class="sub">Veja nossas vagas abertas e candidate-se. Sua candidatura chega direto ao nosso time.</p>
  <div style="margin-top:20px">${vagasHtml}</div>
  <footer>Powered by <strong>Celeridade OS</strong></footer>
</div>
<script>
  var T0 = Date.now();
  function toggle(id){
    var f = document.getElementById('f-'+id), b = document.getElementById('b-'+id);
    var open = f.classList.toggle('open');
    b.textContent = open ? 'Fechar' : 'Candidatar-se';
  }
  async function enviar(e,id){
    e.preventDefault();
    var f = e.target, m = document.getElementById('m-'+id);
    var fd = new FormData(f), body = { vaga_id: id, ts: T0 };
    fd.forEach(function(v,k){ body[k]=v; });
    m.className='msg'; m.textContent='Enviando…';
    try{
      var r = await fetch(window.location.pathname, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body) });
      var j = await r.json();
      if(j && j.ok){ f.innerHTML = '<div class="msg ok">✅ Candidatura enviada! Obrigado pelo interesse — em breve entramos em contato.</div>'; }
      else { m.className='msg err'; m.textContent = (j && j.error) || 'Não foi possível enviar.'; }
    }catch(err){ m.className='msg err'; m.textContent='Falha de conexão. Tente novamente.'; }
    return false;
  }
</script>
</body>
</html>`

  return res.status(200).send(html)
}
