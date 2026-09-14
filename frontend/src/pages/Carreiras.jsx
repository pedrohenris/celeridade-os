/**
 * Carreiras.jsx — página PÚBLICA de vagas (fora do login). Rota /carreiras/:slug.
 * Lista as vagas abertas da empresa e recebe candidaturas direto no ATS (candidatos),
 * via RPCs SECURITY DEFINER acessíveis por anon: carreiras() e candidatar_vaga().
 * Inclui JSON-LD schema.org JobPosting (Google Empregos).
 */
import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'

const TIPO_LABEL = { clt: 'CLT', pj: 'PJ', estagio: 'Estágio', freelancer: 'Freelancer', socio: 'Sócio' }
const EMP_TYPE = { clt: 'FULL_TIME', pj: 'CONTRACTOR', estagio: 'INTERN', freelancer: 'CONTRACTOR', socio: 'OTHER' }
const fmtData = (d) => (d ? new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }) : '')

export default function Carreiras() {
  const { slug } = useParams()
  const [loading, setLoading] = useState(true)
  const [empresa, setEmpresa] = useState(null)
  const [vagas, setVagas] = useState([])
  const [sel, setSel] = useState(null) // vaga selecionada (candidatura)

  useEffect(() => {
    let cancel = false
    ;(async () => {
      setLoading(true)
      const { data, error } = await supabase.rpc('carreiras', { p_slug: slug })
      if (cancel) return
      if (!error && data) { setEmpresa(data.empresa ?? null); setVagas(data.vagas ?? []) }
      setLoading(false)
      document.title = `Carreiras${data?.empresa?.nome ? ' · ' + data.empresa.nome : ''}`
    })()
    return () => { cancel = true }
  }, [slug])

  // JSON-LD para Google Empregos
  const jsonLd = useMemo(() => vagas.map((v) => ({
    '@context': 'https://schema.org/', '@type': 'JobPosting',
    title: v.titulo, description: v.descricao || v.titulo,
    datePosted: v.created_at ? new Date(v.created_at).toISOString().slice(0, 10) : undefined,
    employmentType: EMP_TYPE[v.tipo_contratacao] ?? 'OTHER',
    hiringOrganization: { '@type': 'Organization', name: empresa?.nome ?? 'Empresa' },
    jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressCountry: 'BR' } },
    directApply: true,
  })), [vagas, empresa])

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-gray">Carregando vagas…</div>
  }
  if (!empresa) {
    return <div className="min-h-screen flex items-center justify-center text-gray text-center px-6">Página de carreiras não encontrada.</div>
  }

  return (
    <div className="min-h-screen" style={{ background: 'linear-gradient(135deg,#EFF6FF 0%,#F5F3FF 50%,#F0FDFA 100%)' }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="max-w-3xl mx-auto px-5 py-12">
        <header className="mb-8">
          <div className="text-[12px] font-semibold tracking-wider text-blue uppercase">Trabalhe na</div>
          <h1 className="font-display font-extrabold text-3xl text-[#11121A]">{empresa.nome}</h1>
          <p className="text-gray mt-1 text-sm">Veja nossas vagas abertas e candidate-se. Sua candidatura chega direto ao nosso time.</p>
        </header>

        {vagas.length === 0 ? (
          <div className="card p-10 text-center text-gray">
            Nenhuma vaga aberta no momento. Volte em breve! 👋
          </div>
        ) : (
          <div className="space-y-3">
            {vagas.map((v) => (
              <div key={v.id} className="card hover-lift p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-display font-bold text-[17px] text-[#11121A]">{v.titulo}</h2>
                    <div className="flex items-center gap-2 mt-1 text-[12px] text-gray">
                      <span className="px-2 py-0.5 rounded-full bg-blue/10 text-blue font-medium">{TIPO_LABEL[v.tipo_contratacao] ?? v.tipo_contratacao}</span>
                      {v.setor && <span>· {v.setor}</span>}
                      {v.created_at && <span>· {fmtData(v.created_at)}</span>}
                    </div>
                  </div>
                  <button onClick={() => setSel(sel?.id === v.id ? null : v)} className="shrink-0 px-4 py-2 rounded-input text-[13px] font-semibold text-white" style={{ background: '#2222FF' }}>
                    {sel?.id === v.id ? 'Fechar' : 'Candidatar-se'}
                  </button>
                </div>
                {v.descricao && <p className="text-[13px] text-[#3A3B49] mt-3 whitespace-pre-wrap">{v.descricao}</p>}
                {sel?.id === v.id && <Candidatura vaga={v} onClose={() => setSel(null)} />}
              </div>
            ))}
          </div>
        )}

        <footer className="mt-10 text-center text-[11px] text-gray">
          Powered by <strong>Celeridade OS</strong>
        </footer>
      </div>
    </div>
  )
}

function Candidatura({ vaga, onClose }) {
  const [form, setForm] = useState({ nome: '', email: '', telefone: '', cv_url: '', notas: '' })
  const [enviando, setEnviando] = useState(false)
  const [ok, setOk] = useState(false)
  const [erro, setErro] = useState('')
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function enviar(e) {
    e.preventDefault()
    if (!form.nome.trim()) { setErro('Informe seu nome.'); return }
    setEnviando(true); setErro('')
    const { error } = await supabase.rpc('candidatar_vaga', {
      p_vaga_id: vaga.id, p_nome: form.nome, p_email: form.email,
      p_telefone: form.telefone, p_cv_url: form.cv_url, p_notas: form.notas,
    })
    setEnviando(false)
    if (error) { setErro('Não foi possível enviar. Tente novamente.'); return }
    setOk(true)
  }

  if (ok) {
    return (
      <div className="mt-4 border-t border-border pt-4 text-center">
        <div className="text-2xl mb-1">✅</div>
        <div className="font-semibold text-[#11121A]">Candidatura enviada!</div>
        <div className="text-[13px] text-gray">Obrigado pelo interesse. Em breve nosso time entra em contato.</div>
        <button onClick={onClose} className="mt-3 text-[13px] text-blue hover:underline">Ver outras vagas</button>
      </div>
    )
  }

  const inp = 'w-full border border-border rounded-input px-3 py-2 text-[13px] outline-none focus:border-blue bg-[#FFFFFF]'
  return (
    <form onSubmit={enviar} className="mt-4 border-t border-border pt-4 space-y-2.5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <input className={inp} placeholder="Seu nome*" value={form.nome} onChange={set('nome')} required />
        <input className={inp} type="email" placeholder="E-mail" value={form.email} onChange={set('email')} />
        <input className={inp} placeholder="Telefone / WhatsApp" value={form.telefone} onChange={set('telefone')} />
        <input className={inp} placeholder="Link do currículo / LinkedIn" value={form.cv_url} onChange={set('cv_url')} />
      </div>
      <textarea className={`${inp} min-h-[70px]`} placeholder="Conte um pouco sobre você (opcional)" value={form.notas} onChange={set('notas')} />
      {erro && <div className="text-[12px] text-red">{erro}</div>}
      <button type="submit" disabled={enviando} className="px-5 py-2 rounded-input text-[13px] font-semibold text-white" style={{ background: '#2222FF' }}>
        {enviando ? 'Enviando…' : 'Enviar candidatura'}
      </button>
    </form>
  )
}
