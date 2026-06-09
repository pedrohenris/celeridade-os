import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { toast } from '../lib/toast'
import Modal from './Modal.jsx'

const ENDPOINT = 'https://ibtxxduwighraaqahagn.supabase.co/functions/v1/webhook-leads'

const EXAMPLE_PAYLOAD = `{
  "nome": "João Silva",
  "cargo": "Head de Produto",
  "empresa": "TechCorp",
  "email": "joao@techcorp.com",
  "telefone": "+5511999990000",
  "website": "https://techcorp.com",
  "linkedin": "https://linkedin.com/in/joaosilva",
  "instagram": "@joaosilva",
  "origem": "LinkedIn Outreach Agent",
  "segmento": "B2B SaaS",
  "observacoes": "Interesse em automação de vendas com IA",
  "score": 82,
  "dados_extras": {
    "linkedin_followers": 3400,
    "empresa_tamanho": "50-200"
  }
}`

// Gera chave aleatória e retorna { key, hash, prefix }
async function gerarChave() {
  const array = new Uint8Array(24)
  crypto.getRandomValues(array)
  const raw = Array.from(array, (b) => b.toString(16).padStart(2, '0')).join('')
  const key = `sk_wh_${raw}`
  const hashBuf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))
  const hash = Array.from(new Uint8Array(hashBuf), (b) => b.toString(16).padStart(2, '0')).join('')
  const prefix = key.slice(0, 14) // "sk_wh_" + 8 hex chars
  return { key, hash, prefix }
}

function fmtDate(ts) {
  if (!ts) return '—'
  return new Date(ts).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function WebhookAPIPanel() {
  const { empresaId, user, isAdmin, isSocio } = useAuth()
  const podeGerenciar = isAdmin || isSocio

  const [keys, setKeys] = useState([])
  const [loading, setLoading] = useState(true)

  // Modal criar nova chave
  const [criarModal, setCriarModal] = useState(false)
  const [nomeChave, setNomeChave] = useState('')
  const [criando, setCriando] = useState(false)

  // Modal exibir chave recém-criada (mostrar apenas 1 vez)
  const [revelarModal, setRevelarModal] = useState({ open: false, key: '', nome: '' })
  const [copiado, setCopiado] = useState(false)

  // Tabs de documentação
  const [docTab, setDocTab] = useState('curl') // 'curl' | 'python' | 'n8n'

  useEffect(() => {
    load()
  }, [])

  async function load() {
    setLoading(true)
    const { data, error } = await supabase
      .from('webhook_api_keys')
      .select('*')
      .order('created_at', { ascending: false })
    if (!error) setKeys(data ?? [])
    setLoading(false)
  }

  async function handleCriar() {
    if (!nomeChave.trim()) return
    setCriando(true)
    try {
      const { key, hash, prefix } = await gerarChave()
      const { error } = await supabase.from('webhook_api_keys').insert({
        empresa_id: empresaId,
        nome: nomeChave.trim(),
        key_hash: hash,
        key_prefix: prefix,
        criado_por: user?.id,
      })
      if (error) throw new Error(error.message)
      setCriarModal(false)
      setNomeChave('')
      setRevelarModal({ open: true, key, nome: nomeChave.trim() })
      load()
    } catch (e) {
      toast.error(`Falha ao criar chave: ${e.message}`)
    } finally {
      setCriando(false)
    }
  }

  async function handleToggle(k) {
    const { error } = await supabase
      .from('webhook_api_keys')
      .update({ ativo: !k.ativo })
      .eq('id', k.id)
    if (error) {
      toast.error('Falha ao atualizar chave.')
    } else {
      setKeys((prev) => prev.map((x) => (x.id === k.id ? { ...x, ativo: !k.ativo } : x)))
    }
  }

  async function handleRevogar(k) {
    if (!confirm(`Revogar a chave "${k.nome}"? Esta ação não pode ser desfeita.`)) return
    const { error } = await supabase.from('webhook_api_keys').delete().eq('id', k.id)
    if (error) {
      toast.error('Falha ao revogar chave.')
    } else {
      toast.success(`Chave "${k.nome}" revogada.`)
      load()
    }
  }

  function copiar(text) {
    navigator.clipboard.writeText(text).then(() => {
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    })
  }

  const curlExample = `curl -X POST "${ENDPOINT}" \\
  -H "Content-Type: application/json" \\
  -H "X-Api-Key: sk_wh_SUA_CHAVE_AQUI" \\
  -d '${EXAMPLE_PAYLOAD}'`

  const pythonExample = `import httpx, json

ENDPOINT = "${ENDPOINT}"
API_KEY  = "sk_wh_SUA_CHAVE_AQUI"

payload = ${EXAMPLE_PAYLOAD}

resp = httpx.post(
    ENDPOINT,
    json=payload,
    headers={"X-Api-Key": API_KEY}
)
print(resp.json())`

  const n8nExample = `# Nó HTTP Request no n8n
Method:  POST
URL:     ${ENDPOINT}
Headers: X-Api-Key = {{ $vars.CELERIDADE_WEBHOOK_KEY }}

Body (JSON):
{
  "nome":       "{{ $json.name }}",
  "empresa":    "{{ $json.company }}",
  "email":      "{{ $json.email }}",
  "origem":     "n8n Automation",
  "score":      {{ $json.leadScore }},
  "dados_extras": { "source_id": "{{ $json.id }}" }
}`

  const examples = { curl: curlExample, python: pythonExample, n8n: n8nExample }

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-[15px]">Webhook de Leads — Integração com Agentes IA</h3>
          <p className="text-[13px] text-gray mt-1">
            Qualquer agente de IA ou automação pode enviar leads diretamente para a Prospecção via
            HTTP POST. Cada chave é isolada por empresa.
          </p>
        </div>
        {podeGerenciar && (
          <button className="btn-primary text-[13px]" onClick={() => setCriarModal(true)}>
            + Gerar nova chave
          </button>
        )}
      </div>

      {/* Endpoint */}
      <div className="card p-4 space-y-2">
        <span className="label-uppercase text-[10px]">Endpoint</span>
        <div className="flex items-center gap-2 bg-surface-2 rounded-input border border-border px-3 py-2 font-mono text-[12px] text-blue-light break-all">
          <span className="flex-1 select-all">{ENDPOINT}</span>
          <button
            onClick={() => {
              navigator.clipboard.writeText(ENDPOINT)
              toast.success('Copiado!')
            }}
            className="text-gray hover:text-white transition-colors shrink-0"
            title="Copiar URL"
          >
            📋
          </button>
        </div>
        <div className="flex flex-wrap gap-2 text-[11px] text-gray">
          <span className="badge bg-green/10 text-green border border-green/20">POST</span>
          <span className="badge bg-surface-2 border border-border">
            Header: <code className="text-blue-light">X-Api-Key: sk_wh_...</code>
          </span>
          <span className="badge bg-surface-2 border border-border">sem JWT necessário</span>
        </div>
      </div>

      {/* Chaves ativas */}
      <div className="card overflow-hidden">
        <div className="p-4 border-b border-border">
          <span className="label-uppercase text-[11px]">Chaves de API ({keys.length})</span>
        </div>

        {loading ? (
          <div className="p-6 text-center text-gray text-[13px]">Carregando…</div>
        ) : keys.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-gray text-[13px]">Nenhuma chave gerada ainda.</p>
            {podeGerenciar && (
              <p className="text-gray text-[11px] mt-1">
                Clique em "Gerar nova chave" para criar a primeira.
              </p>
            )}
          </div>
        ) : (
          <table className="w-full text-[13px]">
            <thead className="bg-surface-2 text-gray">
              <tr>
                <th className="text-left px-4 py-2.5 label-uppercase font-normal">Nome / Prefixo</th>
                <th className="text-left px-4 py-2.5 label-uppercase font-normal hidden sm:table-cell">Criado</th>
                <th className="text-left px-4 py-2.5 label-uppercase font-normal hidden md:table-cell">Último uso</th>
                <th className="text-center px-4 py-2.5 label-uppercase font-normal hidden md:table-cell">Leads</th>
                <th className="text-center px-4 py-2.5 label-uppercase font-normal">Status</th>
                {podeGerenciar && (
                  <th className="text-right px-4 py-2.5 label-uppercase font-normal">Ações</th>
                )}
              </tr>
            </thead>
            <tbody>
              {keys.map((k) => (
                <tr key={k.id} className="border-t border-border hover:bg-surface-2/40">
                  <td className="px-4 py-3">
                    <div className="font-medium">{k.nome}</div>
                    <div className="text-[11px] text-gray font-mono mt-0.5">
                      {k.key_prefix}••••••••
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray text-[12px] hidden sm:table-cell">
                    {fmtDate(k.created_at)}
                  </td>
                  <td className="px-4 py-3 text-gray text-[12px] hidden md:table-cell">
                    {fmtDate(k.ultimo_uso)}
                  </td>
                  <td className="px-4 py-3 text-center hidden md:table-cell">
                    <span className="badge bg-blue/10 text-blue-light border border-blue/20 text-[11px]">
                      {k.total_leads}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    {podeGerenciar ? (
                      <button
                        onClick={() => handleToggle(k)}
                        className={[
                          'badge border text-[11px] transition-colors',
                          k.ativo
                            ? 'bg-green/10 text-green border-green/20 hover:bg-red/10 hover:text-red hover:border-red/20'
                            : 'bg-red/10 text-red border-red/20 hover:bg-green/10 hover:text-green hover:border-green/20',
                        ].join(' ')}
                        title={k.ativo ? 'Clique para desativar' : 'Clique para reativar'}
                      >
                        {k.ativo ? '● Ativa' : '○ Inativa'}
                      </button>
                    ) : (
                      <span
                        className={`badge border text-[11px] ${
                          k.ativo
                            ? 'bg-green/10 text-green border-green/20'
                            : 'bg-surface-2 text-gray border-border'
                        }`}
                      >
                        {k.ativo ? '● Ativa' : '○ Inativa'}
                      </span>
                    )}
                  </td>
                  {podeGerenciar && (
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleRevogar(k)}
                        className="text-[12px] text-gray hover:text-red transition-colors"
                      >
                        Revogar
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Documentação */}
      <div className="card p-4 space-y-3">
        <span className="label-uppercase text-[11px]">Exemplos de integração</span>

        {/* Tabs de linguagem */}
        <div className="flex gap-1.5">
          {[
            { v: 'curl', l: 'cURL' },
            { v: 'python', l: 'Python' },
            { v: 'n8n', l: 'n8n / Make' },
          ].map((t) => (
            <button
              key={t.v}
              onClick={() => setDocTab(t.v)}
              className={[
                'badge capitalize transition-colors border text-[11px]',
                docTab === t.v
                  ? 'bg-blue text-white border-blue'
                  : 'bg-surface-2 text-gray border-border hover:text-white',
              ].join(' ')}
            >
              {t.l}
            </button>
          ))}
        </div>

        <div className="relative">
          <pre className="bg-surface-2 border border-border rounded-input p-4 text-[11px] font-mono text-gray overflow-x-auto whitespace-pre-wrap break-all leading-relaxed">
            {examples[docTab]}
          </pre>
          <button
            onClick={() => {
              navigator.clipboard.writeText(examples[docTab])
              toast.success('Exemplo copiado!')
            }}
            className="absolute top-2 right-2 text-[10px] badge bg-surface border border-border text-gray hover:text-white"
          >
            Copiar
          </button>
        </div>

        {/* Campos aceitos */}
        <details className="text-[12px]">
          <summary className="cursor-pointer text-gray hover:text-white label-uppercase">
            Campos aceitos pelo webhook
          </summary>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-[12px] border-collapse">
              <thead>
                <tr className="text-gray border-b border-border">
                  <th className="text-left py-1.5 pr-4 font-medium">Campo</th>
                  <th className="text-left py-1.5 pr-4 font-medium">Tipo</th>
                  <th className="text-left py-1.5 font-medium">Descrição</th>
                </tr>
              </thead>
              <tbody className="text-gray">
                {[
                  ['nome', 'string*', 'Nome completo do prospect (obrigatório)'],
                  ['cargo', 'string', 'Cargo ou função'],
                  ['empresa', 'string', 'Nome da empresa'],
                  ['email', 'string', 'E-mail de contato'],
                  ['telefone', 'string', 'Telefone com DDD'],
                  ['website', 'string', 'URL do site'],
                  ['linkedin', 'string', 'URL do perfil LinkedIn'],
                  ['instagram', 'string', 'Handle ou URL do Instagram'],
                  ['origem', 'string', 'Origem/fonte do lead (default: "Agente IA")'],
                  ['segmento', 'string', 'Segmento de mercado (ex: B2B SaaS)'],
                  ['observacoes', 'string', 'Notas do agente sobre o prospect'],
                  ['score', 'number', 'Pontuação de 0-100 gerada pelo agente'],
                  ['dados_extras', 'object', 'JSON livre para dados extras do agente'],
                ].map(([campo, tipo, desc]) => (
                  <tr key={campo} className="border-b border-border/40">
                    <td className="py-1.5 pr-4">
                      <code className="text-blue-light">{campo}</code>
                    </td>
                    <td className="py-1.5 pr-4 text-[11px]">{tipo}</td>
                    <td className="py-1.5 text-[11px]">{desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </div>

      {/* ── Modal: criar nova chave ─────────────────────────────────────────── */}
      <Modal
        open={criarModal}
        onClose={() => {
          setCriarModal(false)
          setNomeChave('')
        }}
        title="Gerar nova chave de API"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-[13px] text-gray">
            Dê um nome descritivo para identificar qual agente ou automação usará esta chave.
          </p>
          <div>
            <label className="label-uppercase block mb-2">Nome da chave*</label>
            <input
              autoFocus
              className="input"
              placeholder='Ex.: "Agente LinkedIn", "n8n Outreach"'
              value={nomeChave}
              onChange={(e) => setNomeChave(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !criando && handleCriar()}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              className="btn-secondary"
              onClick={() => {
                setCriarModal(false)
                setNomeChave('')
              }}
            >
              Cancelar
            </button>
            <button
              className="btn-primary"
              onClick={handleCriar}
              disabled={!nomeChave.trim() || criando}
            >
              {criando ? 'Gerando…' : 'Gerar chave'}
            </button>
          </div>
        </div>
      </Modal>

      {/* ── Modal: exibir chave recém-criada (UMA VEZ) ──────────────────────── */}
      <Modal
        open={revelarModal.open}
        onClose={() => setRevelarModal({ open: false, key: '', nome: '' })}
        title="✅ Chave criada"
        size="sm"
      >
        <div className="space-y-4">
          <div className="rounded-input border border-yellow/40 bg-yellow/10 px-3 py-2 text-[12px] text-yellow">
            ⚠️ Copie esta chave agora — ela não será exibida novamente.
          </div>
          <div>
            <label className="label-uppercase block mb-2">
              Chave: {revelarModal.nome}
            </label>
            <div
              className="flex items-center gap-2 bg-surface-2 border border-border rounded-input px-3 py-2 cursor-pointer hover:border-blue/50 transition-colors"
              onClick={() => copiar(revelarModal.key)}
              title="Clique para copiar"
            >
              <span className="font-mono text-[12px] text-blue-light flex-1 break-all select-all">
                {revelarModal.key}
              </span>
              <span className="text-gray shrink-0 text-[11px]">
                {copiado ? '✓ Copiado!' : '📋'}
              </span>
            </div>
          </div>
          <p className="text-[12px] text-gray">
            Use esta chave no header <code className="text-blue-light">X-Api-Key</code> de cada
            requisição ao endpoint do webhook.
          </p>
          <div className="flex justify-end">
            <button
              className="btn-primary"
              onClick={() => {
                copiar(revelarModal.key)
                setRevelarModal({ open: false, key: '', nome: '' })
              }}
            >
              Copiar e fechar
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
