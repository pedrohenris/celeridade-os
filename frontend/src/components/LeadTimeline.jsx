/**
 * LeadTimeline.jsx — Timeline de atividades de um lead
 * Lê da tabela lead_atividades e permite adicionar notas manuais.
 */
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { ATIVIDADE_TIPOS, registrarAtividade, formatWhatsAppUrl } from '../lib/leadScore.js'

function fmtDateTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export default function LeadTimeline({ lead }) {
  const { user } = useAuth()
  const [atividades, setAtividades] = useState([])
  const [loading, setLoading] = useState(true)
  const [nota, setNota] = useState('')
  const [savingNota, setSavingNota] = useState(false)
  const [profiles, setProfiles] = useState({}) // id → nome

  useEffect(() => {
    if (!lead?.id) return
    load()
  }, [lead?.id])

  async function load() {
    setLoading(true)
    const { data } = await supabase
      .from('lead_atividades')
      .select('*')
      .eq('lead_id', lead.id)
      .order('created_at', { ascending: false })
      .limit(50)
    setAtividades(data ?? [])

    // Carregar nomes dos responsáveis
    const ids = [...new Set((data ?? []).map(a => a.created_by).filter(Boolean))]
    if (ids.length > 0) {
      const { data: profs } = await supabase.from('profiles').select('id, nome').in('id', ids)
      const map = {}
      for (const p of profs ?? []) map[p.id] = p.nome
      setProfiles(map)
    }
    setLoading(false)
  }

  async function addNota() {
    if (!nota.trim()) return
    setSavingNota(true)
    await registrarAtividade(supabase, {
      leadId: lead.id,
      tipo: 'nota',
      descricao: nota.trim(),
      userId: user?.id,
    })
    setNota('')
    setSavingNota(false)
    load()
  }

  async function registrarWhatsApp() {
    await registrarAtividade(supabase, {
      leadId: lead.id,
      tipo: 'whatsapp',
      descricao: `Contato via WhatsApp com ${lead.nome}`,
      userId: user?.id,
    })
    const url = formatWhatsAppUrl(lead.telefone)
    if (url) window.open(url, '_blank', 'noopener,noreferrer')
    load()
  }

  const tipoInfo = (tipo) => ATIVIDADE_TIPOS[tipo] ?? { label: tipo, icon: '•', cor: '#94A3B8' }

  return (
    <div className="space-y-4">
      {/* Ações rápidas */}
      <div className="flex flex-wrap gap-2">
        {lead.telefone && (
          <button
            onClick={registrarWhatsApp}
            className="flex items-center gap-1.5 text-[12px] font-semibold px-3 py-1.5 rounded-input border transition-colors"
            style={{ background: '#25D36615', color: '#25D366', borderColor: '#25D36644' }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
              <path d="M12 0C5.373 0 0 5.373 0 12c0 2.123.549 4.118 1.51 5.853L.057 23.37a.75.75 0 00.927.928l5.517-1.454A11.95 11.95 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.75a9.727 9.727 0 01-4.963-1.362l-.353-.21-3.676.968.984-3.595-.23-.37A9.72 9.72 0 012.25 12C2.25 6.614 6.614 2.25 12 2.25S21.75 6.614 21.75 12 17.386 21.75 12 21.75z"/>
            </svg>
            Contato via WhatsApp
          </button>
        )}
      </div>

      {/* Input de nota */}
      <div className="flex gap-2">
        <input
          className="input flex-1 text-[12px]"
          placeholder="Adicionar nota (ex: ligou, pediu proposta, reunião marcada…)"
          value={nota}
          onChange={e => setNota(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') addNota() }}
        />
        <button
          onClick={addNota}
          disabled={savingNota || !nota.trim()}
          className="btn-primary text-[12px] px-3 py-1.5"
        >
          {savingNota ? '…' : '+ Nota'}
        </button>
      </div>

      {/* Lista de atividades */}
      {loading ? (
        <div className="space-y-2">
          {[0,1,2].map(i => <div key={i} className="h-10 rounded-input bg-surface-2 animate-pulse" />)}
        </div>
      ) : atividades.length === 0 ? (
        <div className="text-center py-6 text-gray text-[12px]">
          <div className="text-2xl mb-2">📋</div>
          Nenhuma atividade registrada ainda.<br />
          As mudanças de status e contatos vão aparecer aqui.
        </div>
      ) : (
        <div className="relative">
          {/* Linha vertical */}
          <div className="absolute left-3.5 top-0 bottom-0 w-px bg-border" />
          <div className="space-y-3">
            {atividades.map(a => {
              const info = tipoInfo(a.tipo)
              return (
                <div key={a.id} className="flex gap-3 relative">
                  {/* Ícone */}
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center text-[13px] shrink-0 z-10 border-2 border-surface"
                    style={{ background: `${info.cor}22`, borderColor: `${info.cor}33` }}
                    title={info.label}
                  >
                    {info.icon}
                  </div>
                  {/* Conteúdo */}
                  <div className="flex-1 pb-3 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[12px] font-semibold" style={{ color: info.cor }}>
                          {info.label}
                        </span>
                        {profiles[a.created_by] && (
                          <span className="text-[11px] text-gray ml-1.5">
                            · {profiles[a.created_by]}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-gray whitespace-nowrap">{fmtDateTime(a.created_at)}</span>
                    </div>
                    {a.descricao && (
                      <p className="text-[12px] text-gray mt-0.5 leading-relaxed">{a.descricao}</p>
                    )}
                    {/* Meta extra (ex: de → para em status_change) */}
                    {a.meta?.de && a.meta?.para && (
                      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-gray">
                        <span className="badge bg-surface-2">{a.meta.de}</span>
                        <span>→</span>
                        <span className="badge bg-blue/10 text-blue">{a.meta.para}</span>
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
