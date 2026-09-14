/**
 * McpConector.jsx — conexão do Celeridade ao Claude/ChatGPT (MCP).
 * Caminho recomendado: conector OAuth (1 URL + login, sem chave).
 * Alternativa: chave de API (Claude Desktop / linha de comando).
 */
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { toast } from '../lib/toast'

const MCP_URL = 'https://app.celeridadeos.com.br/mcp'

export default function McpConector() {
  const [keys, setKeys] = useState([])
  const [nome, setNome] = useState('')
  const [gerando, setGerando] = useState(false)
  const [novaKey, setNovaKey] = useState(null)
  const [loading, setLoading] = useState(true)

  async function carregar() {
    const { data } = await supabase
      .from('mcp_api_keys')
      .select('id, nome, key_prefix, ativo, ultimo_uso, created_at')
      .order('created_at', { ascending: false })
    setKeys(data ?? [])
    setLoading(false)
  }
  useEffect(() => {
    carregar()
  }, [])

  async function gerar() {
    if (!nome.trim()) {
      toast.error('Dê um nome à chave.')
      return
    }
    setGerando(true)
    const { data, error } = await supabase.rpc('gerar_mcp_key', { p_nome: nome.trim() })
    setGerando(false)
    if (error) {
      toast.error(error.message)
      return
    }
    setNovaKey(data)
    setNome('')
    carregar()
  }

  async function revogar(id) {
    if (!confirm('Revogar esta chave? Os assistentes que a usam perderão o acesso.')) return
    const { error } = await supabase.from('mcp_api_keys').update({ ativo: false }).eq('id', id)
    if (error) {
      toast.error(error.message)
      return
    }
    carregar()
  }

  const copiar = (t) => {
    navigator.clipboard?.writeText(t)
    toast.success('Copiado!')
  }

  return (
    <div className="mt-4">
      <div className="label-uppercase text-blue-light mb-3">Conector MCP — Claude &amp; ChatGPT</div>
      <div className="card p-5 space-y-5">
        <p className="text-[13px] text-gray">
          Conecte o Celeridade ao Claude ou ChatGPT: o assistente passa a consultar e atualizar
          seus dados (Memória, CRM, Tarefas, Financeiro) com segurança — apenas desta empresa.
        </p>

        {/* Recomendado: OAuth */}
        <div className="border border-blue/30 bg-blue/5 rounded-lg p-4">
          <div className="text-[12px] font-semibold text-text-primary mb-1">
            Recomendado · 1 clique (login, sem chave)
          </div>
          <p className="text-[12px] text-gray mb-2">
            No Claude (claude.ai) ou ChatGPT → Configurações → <strong>Conectores</strong> →
            “Adicionar conector personalizado” → cole a URL abaixo → <strong>Conectar</strong> →
            faça login com seu e-mail do Celeridade.
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 text-[12px] bg-surface-2 border border-border rounded-md px-2 py-1.5 break-all">
              {MCP_URL}
            </code>
            <button className="btn-primary text-[12px] whitespace-nowrap" onClick={() => copiar(MCP_URL)}>
              Copiar URL
            </button>
          </div>
        </div>

        {/* Alternativa: chave de API (Desktop) */}
        <details>
          <summary className="cursor-pointer text-[12px] text-text-primary">
            Alternativa: chave de API (Claude Desktop / linha de comando)
          </summary>
          <div className="mt-3 space-y-4">
            <div>
              <label className="label-uppercase block mb-1">Gerar nova chave de acesso</label>
              <div className="flex items-center gap-2">
                <input
                  className="input flex-1"
                  placeholder="Nome (ex: Claude do Pedro)"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                />
                <button
                  className="btn-secondary text-[12px] whitespace-nowrap"
                  onClick={gerar}
                  disabled={gerando}
                >
                  {gerando ? 'Gerando…' : 'Gerar chave'}
                </button>
              </div>
            </div>

            {novaKey && (
              <div className="border border-blue/40 bg-blue/5 rounded-md p-3 space-y-2">
                <div className="text-[12px] text-text-primary font-medium">
                  Copie agora — não será exibida novamente:
                </div>
                <div className="flex items-center gap-2">
                  <code className="flex-1 text-[12px] bg-surface-2 border border-border rounded-md px-2 py-1.5 break-all">
                    {novaKey}
                  </code>
                  <button className="btn-secondary text-[12px]" onClick={() => copiar(novaKey)}>
                    Copiar
                  </button>
                </div>
                <button className="text-[11px] text-gray hover:underline" onClick={() => setNovaKey(null)}>
                  Já copiei, ocultar
                </button>
              </div>
            )}

            <div className="border-t border-border pt-3">
              <div className="label-uppercase mb-2">Chaves</div>
              {loading ? (
                <div className="text-[12px] text-gray">Carregando…</div>
              ) : keys.length === 0 ? (
                <div className="text-[12px] text-gray">Nenhuma chave ainda.</div>
              ) : (
                <div className="space-y-1.5">
                  {keys.map((k) => (
                    <div key={k.id} className="flex items-center justify-between gap-2 text-[12px]">
                      <div className="min-w-0">
                        <span className="text-text-primary">{k.nome}</span>
                        <span className="text-gray">
                          {' · '}
                          {k.key_prefix}…{' '}
                          {k.ultimo_uso
                            ? `· usada ${new Date(k.ultimo_uso).toLocaleDateString('pt-BR')}`
                            : '· nunca usada'}
                        </span>
                      </div>
                      {k.ativo ? (
                        <button className="text-red hover:underline shrink-0" onClick={() => revogar(k.id)}>
                          Revogar
                        </button>
                      ) : (
                        <span className="text-gray shrink-0">revogada</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="text-[12px] text-gray">
              <p className="mb-1">No Claude Desktop (precisa de Node.js), em “mcpServers”:</p>
              <pre className="bg-surface-2 border border-border rounded-md p-2 overflow-x-auto text-[11px]">{`"celeridade": {
  "command": "npx",
  "args": ["-y", "mcp-remote", "${MCP_URL}",
    "--header", "Authorization:\${AUTH}"],
  "env": { "AUTH": "Bearer SUA_CHAVE" }
}`}</pre>
            </div>
          </div>
        </details>
      </div>
    </div>
  )
}
