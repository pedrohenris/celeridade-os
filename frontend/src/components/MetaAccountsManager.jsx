/**
 * MetaAccountsManager.jsx — gerencia múltiplas contas de Instagram em Integrações.
 * Lista as contas conectadas, conecta outra e desconecta cada uma.
 */
import { useEffect, useState } from 'react'
import { useAuth } from '../hooks/useAuth.jsx'
import { toast } from '../lib/toast'
import { listarContasIG, conectarContaIG, desconectarContaIG } from '../lib/metaContas.js'

const IgIcon = ({ s = 16 }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none">
    <defs><linearGradient id="ig-mng" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stopColor="#F58529" /><stop offset="50%" stopColor="#DD2A7B" /><stop offset="100%" stopColor="#8134AF" /></linearGradient></defs>
    <rect x="2" y="2" width="20" height="20" rx="5" stroke="url(#ig-mng)" strokeWidth="2" />
    <circle cx="12" cy="12" r="4" stroke="url(#ig-mng)" strokeWidth="2" />
    <circle cx="17.5" cy="6.5" r="1.2" fill="#DD2A7B" />
  </svg>
)

export default function MetaAccountsManager() {
  const { user } = useAuth()
  const [contas, setContas] = useState([])
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState(false)

  async function load() { setContas(await listarContasIG()); setLoading(false) }
  useEffect(() => { load() }, [])

  async function conectar() {
    setWorking(true)
    try {
      const c = await conectarContaIG(user.id)
      toast.success(`Instagram @${c.ig_name} conectado.`)
      await load()
    } catch (e) { toast.error(e.message || 'Falha ao conectar.') }
    finally { setWorking(false) }
  }

  async function desconectar(c) {
    if (!confirm(`Desconectar @${c.ig_name}? Os conteúdos vinculados deixam de publicar nessa conta.`)) return
    try { await desconectarContaIG(c.id); toast.success('Conta desconectada.'); await load() }
    catch (e) { toast.error(e.message) }
  }

  return (
    <div>
      {loading ? (
        <div className="text-[12px] text-gray">Carregando contas…</div>
      ) : contas.length === 0 ? (
        <div className="text-[12px] text-gray mb-2">Nenhuma conta conectada.</div>
      ) : (
        <ul className="space-y-2 mb-2">
          {contas.map(c => (
            <li key={c.id} className="flex items-center justify-between gap-3 bg-surface-2 border border-border rounded-input px-3 py-2">
              <span className="flex items-center gap-2 min-w-0">
                <IgIcon /><span className="text-[13px] font-medium truncate">@{c.ig_name}</span>
              </span>
              <button type="button" className="text-[11px] text-red hover:underline shrink-0" onClick={() => desconectar(c)}>Desconectar</button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="btn-secondary text-[12px] inline-flex items-center gap-1.5" onClick={conectar} disabled={working}>
        <IgIcon s={14} /> {working ? 'Conectando…' : (contas.length ? 'Conectar outro Instagram' : 'Conectar Instagram')}
      </button>
    </div>
  )
}
