/**
 * CadenciaModal.jsx — Inscreve um lead numa cadência de follow-up.
 * Ao confirmar, cria uma task (tipo crm_followup) por passo, com data = hoje + dia_offset.
 */
import { useEffect, useState } from 'react'
import Modal from './Modal.jsx'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { registrarAtividade } from '../lib/leadScore.js'
import { toast } from '../lib/toast'

const svgBase = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }
const CANAL_ICON = {
  whatsapp: ({ width = 13, height = 13 }) => <svg width={width} height={height} {...svgBase}><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" /></svg>,
  email:    ({ width = 13, height = 13 }) => <svg width={width} height={height} {...svgBase}><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 6-10 7L2 6" /></svg>,
  ligacao:  ({ width = 13, height = 13 }) => <svg width={width} height={height} {...svgBase}><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" /></svg>,
  linkedin: ({ width = 13, height = 13 }) => <svg width={width} height={height} {...svgBase}><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>,
  reuniao:  ({ width = 13, height = 13 }) => <svg width={width} height={height} {...svgBase}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>,
}

function aplicarVars(texto, lead) {
  if (!texto) return ''
  return texto
    .replaceAll('{nome}', lead.nome?.split(' ')[0] ?? 'cliente')
    .replaceAll('{empresa}', lead.empresa ?? 'sua empresa')
}

export default function CadenciaModal({ open, onClose, lead, onAplicada }) {
  const { user } = useAuth()
  const [cadencias, setCadencias] = useState([])
  const [passosByCadencia, setPassosByCadencia] = useState({})
  const [selecionada, setSelecionada] = useState(null)
  const [loading, setLoading] = useState(true)
  const [aplicando, setAplicando] = useState(false)

  useEffect(() => {
    if (!open) return
    setSelecionada(null)
    ;(async () => {
      setLoading(true)
      const [cQ, pQ] = await Promise.all([
        supabase.from('cadencias').select('*').eq('ativo', true).order('created_at'),
        supabase.from('cadencia_passos').select('*').order('ordem'),
      ])
      const passos = {}
      for (const p of pQ.data ?? []) (passos[p.cadencia_id] ??= []).push(p)
      setCadencias(cQ.data ?? [])
      setPassosByCadencia(passos)
      setLoading(false)
    })()
  }, [open])

  async function aplicar() {
    if (!selecionada || !lead?.id) return
    setAplicando(true)
    try {
      const passos = passosByCadencia[selecionada.id] ?? []
      const hoje = new Date()

      const tasks = passos.map(p => {
        const venc = new Date(hoje)
        venc.setDate(venc.getDate() + (p.dia_offset ?? 0))
        return {
          titulo: aplicarVars(p.titulo, lead),
          observacoes: aplicarVars(p.mensagem, lead),
          tipo: 'crm_followup',
          lead_id: lead.id,
          status: 'pendente',
          prioridade: 'media',
          data_vencimento: venc.toISOString().slice(0, 10),
          responsavel: lead?.owner_id ?? user?.id ?? null,
          criado_por: user?.id ?? null,
        }
      })

      if (tasks.length > 0) {
        const { error } = await supabase.from('tasks').insert(tasks)
        if (error) throw error
      }

      // Registra a inscrição na cadência
      await supabase.from('lead_cadencias').insert({
        lead_id: lead.id,
        cadencia_id: selecionada.id,
        iniciada_por: user?.id ?? null,
      })

      // Atividade na timeline
      await registrarAtividade(supabase, {
        leadId: lead.id,
        tipo: 'followup',
        descricao: `Cadência "${selecionada.nome}" iniciada — ${tasks.length} follow-ups agendados.`,
        userId: user?.id,
      })

      toast.success(`Cadência aplicada — ${tasks.length} follow-ups criados!`)
      onAplicada?.()
      onClose?.()
    } catch (e) {
      toast.error(`Falha ao aplicar cadência: ${e.message}`)
    } finally {
      setAplicando(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Iniciar cadência de follow-up" size="lg">
      <div className="space-y-4">
        <p className="text-[13px] text-gray">
          Escolha uma cadência para <strong className="text-[#11121A]">{lead?.nome}</strong>.
          Os follow-ups serão criados como tarefas com datas automáticas.
        </p>

        {loading ? (
          <div className="space-y-2">
            {[0,1,2].map(i => <div key={i} className="h-16 rounded-card bg-surface-2 animate-pulse" />)}
          </div>
        ) : (
          <div className="space-y-2">
            {cadencias.map(c => {
              const passos = passosByCadencia[c.id] ?? []
              const sel = selecionada?.id === c.id
              return (
                <button
                  key={c.id}
                  onClick={() => setSelecionada(c)}
                  className={[
                    'w-full text-left rounded-card border p-3 transition-all',
                    sel ? 'border-blue bg-blue/8' : 'border-border bg-surface-2 hover:border-blue/40',
                  ].join(' ')}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[13px] text-[#11121A]">{c.nome}</span>
                    <span className="text-[10px] text-gray">{passos.length} toques</span>
                  </div>
                  {c.descricao && <p className="text-[11px] text-gray mt-0.5">{c.descricao}</p>}

                  {/* Preview dos passos */}
                  {sel && (
                    <div className="mt-3 space-y-1.5 border-t border-blue/15 pt-2.5">
                      {passos.map(p => (
                        <div key={p.id} className="flex items-start gap-2 text-[11px]">
                          <span className="shrink-0 text-blue">{(() => { const I = CANAL_ICON[p.canal]; return I ? <I width={13} height={13} /> : '•' })()}</span>
                          <span className="shrink-0 font-semibold text-blue w-12">D+{p.dia_offset}</span>
                          <div className="min-w-0">
                            <div className="font-medium text-[#11121A]">{aplicarVars(p.titulo, lead)}</div>
                            {p.mensagem && <div className="text-gray truncate">{aplicarVars(p.mensagem, lead)}</div>}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        )}

        <div className="flex gap-2 justify-end pt-2">
          <button className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={aplicar} disabled={!selecionada || aplicando}>
            {aplicando ? 'Aplicando…' : selecionada ? `Criar ${(passosByCadencia[selecionada.id] ?? []).length} follow-ups` : 'Selecione uma cadência'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
