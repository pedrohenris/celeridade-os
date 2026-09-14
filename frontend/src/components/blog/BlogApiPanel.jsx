/**
 * BlogApiPanel.jsx
 * Gestão de chaves de API + documentação do webhook do blog (para GPT/automação).
 * Reusa a tabela webhook_api_keys (chaves universais da empresa: leads + blog).
 */
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../hooks/useAuth.jsx'
import { toast } from '../../lib/toast'
import Modal from '../Modal.jsx'
import { IcRobot } from '../ui/UiIcons.jsx'

const ENDPOINT = 'https://ibtxxduwighraaqahagn.supabase.co/functions/v1/webhook-blog'

const EXAMPLE = `{
  "title": "Como a IA está transformando o atendimento ao cliente",
  "subtitle": "Da triagem automática aos agentes autônomos",
  "category": "inteligencia-artificial",
  "author": "pedro-henrique",
  "excerpt": "Um guia prático sobre IA no atendimento e como aplicar hoje.",
  "content": "## Introdução\\n\\nA inteligência artificial...\\n\\n## Casos de uso\\n\\n- Triagem\\n- Respostas...\\n",
  "tags": ["ia", "atendimento", "automacao"],
  "tldr": [
    "IA reduz tempo de resposta em até 70%",
    "Agentes autônomos resolvem tickets simples sozinhos",
    "Começa com triagem antes de automatizar respostas"
  ],
  "faq": [
    { "question": "IA substitui atendentes?", "answer": "Não — assume o repetitivo e libera os humanos para casos complexos." }
  ],
  "sources": [
    { "label": "Relatório McKinsey 2024", "url": "https://exemplo.com/mckinsey" }
  ],
  "cover_image_url": "https://exemplo.com/capa.jpg",
  "seo_title": "IA no atendimento ao cliente: guia 2025",
  "seo_description": "Como aplicar IA no atendimento, com casos de uso e passos práticos.",
  "featured": false,
  "status": "published"
}`

async function gerarChave() {
  const arr = new Uint8Array(24)
  crypto.getRandomValues(arr)
  const raw = Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('')
  const key = `sk_wh_${raw}`
  const hashBuf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))
  const hash = Array.from(new Uint8Array(hashBuf), (b) => b.toString(16).padStart(2, '0')).join('')
  return { key, hash, prefix: key.slice(0, 14) }
}

export default function BlogApiPanel() {
  const { empresaId, user, isAdmin, isSocio } = useAuth()
  const podeGerenciar = isAdmin || isSocio

  const [keys, setKeys]       = useState([])
  const [loading, setLoading] = useState(true)
  const [criarModal, setCriarModal] = useState(false)
  const [nome, setNome]       = useState('GPT Blog')
  const [criando, setCriando] = useState(false)
  const [reveal, setReveal]   = useState({ open: false, key: '', nome: '' })

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    const { data } = await supabase.from('webhook_api_keys').select('*').order('created_at', { ascending: false })
    setKeys(data ?? [])
    setLoading(false)
  }

  async function criar() {
    if (!nome.trim()) return
    setCriando(true)
    try {
      const { key, hash, prefix } = await gerarChave()
      const { error } = await supabase.from('webhook_api_keys').insert({
        empresa_id: empresaId, nome: nome.trim(), key_hash: hash, key_prefix: prefix, criado_por: user?.id,
      })
      if (error) throw new Error(error.message)
      setCriarModal(false)
      setReveal({ open: true, key, nome: nome.trim() })
      setNome('GPT Blog')
      load()
    } catch (e) {
      toast.error(`Falha: ${e.message}`)
    } finally { setCriando(false) }
  }

  async function toggle(k) {
    const { error } = await supabase.from('webhook_api_keys').update({ ativo: !k.ativo }).eq('id', k.id)
    if (error) toast.error('Falha ao atualizar.')
    else setKeys(prev => prev.map(x => x.id === k.id ? { ...x, ativo: !k.ativo } : x))
  }

  const cURL = `curl -X POST "${ENDPOINT}" \\
  -H "Content-Type: application/json" \\
  -H "X-Api-Key: sk_wh_SUA_CHAVE" \\
  -d '${EXAMPLE}'`

  return (
    <div className="space-y-5">
      <div>
        <h3 className="font-semibold text-[15px] flex items-center gap-2"><span className="text-blue"><IcRobot width={18} height={18} /></span> API do Blog — publicar via GPT / automação</h3>
        <p className="text-[13px] text-gray mt-1">
          Um agente de IA (Custom GPT, n8n, etc.) envia o artigo por HTTP e ele é publicado no blog.
          A imagem de capa é baixada e re-hospedada automaticamente (URL permanente).
        </p>
      </div>

      {/* Endpoint */}
      <div className="card p-4 space-y-2">
        <span className="label-uppercase text-[10px]">Endpoint</span>
        <div className="flex items-center gap-2 bg-surface-2 rounded-input border border-border px-3 py-2 font-mono text-[12px] text-blue-light break-all">
          <span className="flex-1 select-all">{ENDPOINT}</span>
          <button onClick={() => { navigator.clipboard.writeText(ENDPOINT); toast.success('Copiado!') }}
            className="text-gray hover:text-white shrink-0">📋</button>
        </div>
        <div className="flex flex-wrap gap-2 text-[11px] text-gray">
          <span className="badge bg-green/10 text-green border border-green/20">POST</span>
          <span className="badge bg-surface-2 border border-border">Header: <code className="text-blue-light">X-Api-Key</code></span>
          <span className="badge bg-surface-2 border border-border">campos obrigatórios: <code>title</code>, <code>content</code></span>
        </div>
      </div>

      {/* Chaves */}
      <div className="card overflow-hidden">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <span className="label-uppercase text-[11px]">Chaves de API ({keys.length})</span>
          {podeGerenciar && (
            <button className="btn-primary text-[12px]" onClick={() => setCriarModal(true)}>+ Gerar chave</button>
          )}
        </div>
        {loading ? (
          <div className="p-6 text-center text-gray text-[13px]">Carregando…</div>
        ) : keys.length === 0 ? (
          <div className="p-6 text-center text-gray text-[13px]">
            Nenhuma chave. {podeGerenciar ? 'Clique em "Gerar chave".' : ''}
          </div>
        ) : (
          <table className="w-full text-[13px]">
            <thead className="bg-surface-2 text-gray">
              <tr>
                <th className="text-left px-4 py-2.5 label-uppercase font-normal">Nome / Prefixo</th>
                <th className="text-center px-4 py-2.5 label-uppercase font-normal hidden sm:table-cell">Posts</th>
                <th className="text-center px-4 py-2.5 label-uppercase font-normal">Status</th>
              </tr>
            </thead>
            <tbody>
              {keys.map(k => (
                <tr key={k.id} className="border-t border-border">
                  <td className="px-4 py-3">
                    <div className="font-medium">{k.nome}</div>
                    <div className="text-[11px] text-gray font-mono">{k.key_prefix}••••••••</div>
                  </td>
                  <td className="px-4 py-3 text-center hidden sm:table-cell">
                    <span className="badge bg-blue/10 text-blue-light border border-blue/20 text-[11px]">{k.total_posts ?? 0}</span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    {podeGerenciar ? (
                      <button onClick={() => toggle(k)}
                        className={['badge border text-[11px]', k.ativo ? 'bg-green/10 text-green border-green/20' : 'bg-red/10 text-red border-red/20'].join(' ')}>
                        {k.ativo ? '● Ativa' : '○ Inativa'}
                      </button>
                    ) : (
                      <span className={`badge border text-[11px] ${k.ativo ? 'bg-green/10 text-green border-green/20' : 'bg-surface-2 text-gray border-border'}`}>
                        {k.ativo ? '● Ativa' : '○ Inativa'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="px-4 py-2 text-[11px] text-gray border-t border-border">
          💡 As chaves são universais da empresa — a mesma chave vale para Leads (Prospecção) e Blog.
        </div>
      </div>

      {/* Exemplo */}
      <div className="card p-4 space-y-2">
        <span className="label-uppercase text-[11px]">Exemplo de requisição</span>
        <div className="relative">
          <pre className="bg-surface-2 border border-border rounded-input p-4 text-[11px] font-mono text-gray overflow-x-auto whitespace-pre-wrap break-all leading-relaxed max-h-[320px]">
            {cURL}
          </pre>
          <button onClick={() => { navigator.clipboard.writeText(cURL); toast.success('Exemplo copiado!') }}
            className="absolute top-2 right-2 text-[10px] badge bg-surface border border-border text-gray hover:text-white">Copiar</button>
        </div>
      </div>

      {/* Modal criar */}
      <Modal open={criarModal} onClose={() => setCriarModal(false)} title="Gerar chave de API" size="sm">
        <div className="space-y-4">
          <div>
            <label className="label-uppercase block mb-2">Nome da chave*</label>
            <input autoFocus className="input" value={nome} onChange={e => setNome(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !criando && criar()} placeholder='Ex.: "GPT Blog"' />
          </div>
          <div className="flex justify-end gap-2">
            <button className="btn-secondary" onClick={() => setCriarModal(false)}>Cancelar</button>
            <button className="btn-primary" onClick={criar} disabled={!nome.trim() || criando}>
              {criando ? 'Gerando…' : 'Gerar'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal revelar chave */}
      <Modal open={reveal.open} onClose={() => setReveal({ open: false, key: '', nome: '' })} title="Chave criada" size="sm">
        <div className="space-y-4">
          <div className="rounded-input border border-yellow/40 bg-yellow/10 px-3 py-2 text-[12px] text-yellow">
            ⚠️ Copie agora — não será exibida novamente.
          </div>
          <div className="flex items-center gap-2 bg-surface-2 border border-border rounded-input px-3 py-2 cursor-pointer"
            onClick={() => { navigator.clipboard.writeText(reveal.key); toast.success('Copiado!') }}>
            <span className="font-mono text-[12px] text-blue-light flex-1 break-all select-all">{reveal.key}</span>
            <span className="text-gray text-[11px] shrink-0">📋</span>
          </div>
          <div className="flex justify-end">
            <button className="btn-primary" onClick={() => { navigator.clipboard.writeText(reveal.key); setReveal({ open: false, key: '', nome: '' }) }}>
              Copiar e fechar
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
