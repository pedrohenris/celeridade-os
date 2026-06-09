/**
 * ConcorrenteModal.jsx
 * Modal de criar / editar perfil de concorrente.
 */
import { useEffect, useState } from 'react'
import Modal from '../Modal.jsx'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../hooks/useAuth.jsx'
import { toast } from '../../lib/toast'

const NIVEIS = [
  { v: 'baixo',  l: '🟢 Baixo',  cor: '#10B981' },
  { v: 'medio',  l: '🟡 Médio',  cor: '#E6B800' },
  { v: 'alto',   l: '🔴 Alto',   cor: '#EF4444' },
]

const VAZIO = {
  nome: '',
  website: '',
  linkedin: '',
  instagram: '',
  segmento: '',
  descricao: '',
  servicos_raw: '',       // texto livre separado por vírgula/enter
  faixa_preco: '',
  ticket_medio: '',
  modelo_comercial: '',
  principais_clientes: '',
  pontos_fortes: '',
  pontos_fracos: '',
  posicionamento: '',
  diferenciais: '',
  nivel_ameaca: 'medio',
  notas: '',
  ativo: true,
}

export default function ConcorrenteModal({ open, concorrente, onClose, onSaved }) {
  const { isAdmin, isSocio } = useAuth()
  const isEdit = Boolean(concorrente?.id)
  const podeEditar = isAdmin || isSocio

  const [form, setForm] = useState(VAZIO)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [tab, setTab] = useState('basico') // 'basico' | 'servicos' | 'inteligencia'

  useEffect(() => {
    if (!open) return
    if (isEdit) {
      setForm({
        ...VAZIO,
        ...concorrente,
        servicos_raw: (concorrente.servicos ?? []).join('\n'),
        ativo: concorrente.ativo ?? true,
      })
    } else {
      setForm(VAZIO)
    }
    setTab('basico')
  }, [open, concorrente])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const setCheck = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.checked }))

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.nome.trim()) { toast.error('Nome é obrigatório'); return }
    setSaving(true)

    const servicos = form.servicos_raw
      .split(/[\n,]/)
      .map((s) => s.trim())
      .filter(Boolean)

    const payload = {
      nome:               form.nome.trim(),
      website:            form.website?.trim()             || null,
      linkedin:           form.linkedin?.trim()            || null,
      instagram:          form.instagram?.trim()           || null,
      segmento:           form.segmento?.trim()            || null,
      descricao:          form.descricao?.trim()           || null,
      servicos,
      faixa_preco:        form.faixa_preco?.trim()         || null,
      ticket_medio:       form.ticket_medio?.trim()        || null,
      modelo_comercial:   form.modelo_comercial?.trim()    || null,
      principais_clientes:form.principais_clientes?.trim() || null,
      pontos_fortes:      form.pontos_fortes?.trim()       || null,
      pontos_fracos:      form.pontos_fracos?.trim()       || null,
      posicionamento:     form.posicionamento?.trim()      || null,
      diferenciais:       form.diferenciais?.trim()        || null,
      nivel_ameaca:       form.nivel_ameaca,
      notas:              form.notas?.trim()               || null,
      ativo:              form.ativo,
    }

    const q = isEdit
      ? supabase.from('concorrentes').update(payload).eq('id', concorrente.id).select().single()
      : supabase.from('concorrentes').insert(payload).select().single()

    const { data, error } = await q
    setSaving(false)
    if (error) { toast.error(error.message); return }
    toast.success(isEdit ? 'Concorrente atualizado.' : 'Concorrente adicionado.')
    onSaved?.(data)
    onClose?.()
  }

  async function handleDelete() {
    if (!confirm(`Excluir "${concorrente?.nome}"? Eventos vinculados perderão o link.`)) return
    setDeleting(true)
    const { error } = await supabase.from('concorrentes').delete().eq('id', concorrente.id)
    setDeleting(false)
    if (error) { toast.error(error.message); return }
    toast.success('Concorrente removido.')
    onSaved?.()
    onClose?.()
  }

  const tabBtn = (id, label) => (
    <button
      type="button"
      onClick={() => setTab(id)}
      className={[
        'text-[12px] px-3 py-1.5 rounded-full border transition-colors font-medium',
        tab === id
          ? 'bg-[#F97316] text-white border-[#F97316]'
          : 'bg-surface-2 text-gray border-border hover:text-white',
      ].join(' ')}
    >
      {label}
    </button>
  )

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? `Editar — ${concorrente?.nome}` : '🏴‍☠️ Novo concorrente'}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Tabs internas */}
        <div className="flex gap-1.5 flex-wrap border-b border-border pb-3">
          {tabBtn('basico',        '📋 Identificação')}
          {tabBtn('servicos',      '📦 Serviços & Preços')}
          {tabBtn('inteligencia',  '🔍 Inteligência')}
        </div>

        {/* ── Tab: Identificação ──────────────────────────────────────── */}
        {tab === 'basico' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-uppercase block mb-2">Nome*</label>
                <input required className="input" value={form.nome} onChange={set('nome')}
                  placeholder="Ex.: HubSpot, Monday.com" disabled={!podeEditar} />
              </div>
              <div>
                <label className="label-uppercase block mb-2">Segmento</label>
                <input className="input" value={form.segmento} onChange={set('segmento')}
                  placeholder="Ex.: CRM SaaS, ERP, Consultoria" disabled={!podeEditar} />
              </div>
            </div>

            <div>
              <label className="label-uppercase block mb-2">O que fazem (descrição)</label>
              <textarea className="input min-h-[80px]" value={form.descricao} onChange={set('descricao')}
                placeholder="Descreva o produto/serviço principal do concorrente…" disabled={!podeEditar} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-uppercase block mb-2">Website</label>
                <input className="input" value={form.website} onChange={set('website')}
                  placeholder="https://empresa.com" disabled={!podeEditar} />
              </div>
              <div>
                <label className="label-uppercase block mb-2">LinkedIn</label>
                <input className="input" value={form.linkedin} onChange={set('linkedin')}
                  placeholder="https://linkedin.com/company/..." disabled={!podeEditar} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-uppercase block mb-2">Instagram</label>
                <input className="input" value={form.instagram} onChange={set('instagram')}
                  placeholder="@empresa ou URL" disabled={!podeEditar} />
              </div>
              <div>
                <label className="label-uppercase block mb-2">Nível de ameaça</label>
                <select className="input" value={form.nivel_ameaca} onChange={set('nivel_ameaca')} disabled={!podeEditar}>
                  {NIVEIS.map((n) => (
                    <option key={n.v} value={n.v}>{n.l}</option>
                  ))}
                </select>
              </div>
            </div>

            {isEdit && (
              <label className="flex items-center gap-2 cursor-pointer text-[13px]">
                <input type="checkbox" className="accent-[#F97316]"
                  checked={form.ativo} onChange={setCheck('ativo')} disabled={!podeEditar} />
                <span className="text-gray">Concorrente ativo no mercado</span>
              </label>
            )}
          </div>
        )}

        {/* ── Tab: Serviços & Preços ────────────────────────────────────── */}
        {tab === 'servicos' && (
          <div className="space-y-3">
            <div>
              <label className="label-uppercase block mb-2">
                Serviços / produtos oferecidos
                <span className="text-gray ml-1 normal-case font-normal">(um por linha ou separados por vírgula)</span>
              </label>
              <textarea className="input min-h-[100px] font-mono text-[12px]"
                value={form.servicos_raw} onChange={set('servicos_raw')}
                placeholder={"CRM\nAutomação de marketing\nAnálise de dados\nOnboarding"}
                disabled={!podeEditar} />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="label-uppercase block mb-2">Faixa de preço</label>
                <input className="input" value={form.faixa_preco} onChange={set('faixa_preco')}
                  placeholder="R$ 997 – R$ 4.997/mês" disabled={!podeEditar} />
              </div>
              <div>
                <label className="label-uppercase block mb-2">Ticket médio</label>
                <input className="input" value={form.ticket_medio} onChange={set('ticket_medio')}
                  placeholder="R$ 2.500" disabled={!podeEditar} />
              </div>
              <div>
                <label className="label-uppercase block mb-2">Modelo comercial</label>
                <input className="input" value={form.modelo_comercial} onChange={set('modelo_comercial')}
                  placeholder="SaaS mensal, projeto, licença" disabled={!podeEditar} />
              </div>
            </div>

            <div>
              <label className="label-uppercase block mb-2">Principais clientes conhecidos</label>
              <textarea className="input min-h-[72px]" value={form.principais_clientes} onChange={set('principais_clientes')}
                placeholder="Nomes de clientes conhecidos, setores ou portes…" disabled={!podeEditar} />
            </div>
          </div>
        )}

        {/* ── Tab: Inteligência Competitiva ─────────────────────────────── */}
        {tab === 'inteligencia' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-uppercase block mb-2 text-green">✅ Pontos fortes</label>
                <textarea className="input min-h-[90px]" value={form.pontos_fortes} onChange={set('pontos_fortes')}
                  placeholder="O que fazem bem? Por que perdem para eles?" disabled={!podeEditar} />
              </div>
              <div>
                <label className="label-uppercase block mb-2 text-red">❌ Pontos fracos</label>
                <textarea className="input min-h-[90px]" value={form.pontos_fracos} onChange={set('pontos_fracos')}
                  placeholder="Onde são fracos? O que reclamam os clientes deles?" disabled={!podeEditar} />
              </div>
            </div>

            <div>
              <label className="label-uppercase block mb-2">Posicionamento (como se vendem)</label>
              <textarea className="input min-h-[72px]" value={form.posicionamento} onChange={set('posicionamento')}
                placeholder="Tagline, proposta de valor, público-alvo declarado…" disabled={!podeEditar} />
            </div>

            <div>
              <label className="label-uppercase block mb-2">Diferenciais que alegam ter</label>
              <textarea className="input min-h-[72px]" value={form.diferenciais} onChange={set('diferenciais')}
                placeholder="O que eles dizem que os torna únicos?" disabled={!podeEditar} />
            </div>

            <div>
              <label className="label-uppercase block mb-2">Notas internas</label>
              <textarea className="input min-h-[72px]" value={form.notas} onChange={set('notas')}
                placeholder="Observações do time, contexto histórico, estratégia de resposta…" disabled={!podeEditar} />
            </div>
          </div>
        )}

        {/* Footer */}
        {podeEditar && (
          <div className="flex items-center justify-between pt-2 border-t border-border">
            <div>
              {isEdit && (
                <button type="button" onClick={handleDelete} disabled={deleting}
                  className="text-[12px] text-red hover:underline">
                  {deleting ? 'Excluindo…' : 'Excluir concorrente'}
                </button>
              )}
            </div>
            <div className="flex gap-2">
              <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
              <button type="submit" className="btn-primary" disabled={saving}
                style={{ background: '#F97316', borderColor: '#F97316' }}>
                {saving ? 'Salvando…' : isEdit ? 'Salvar alterações' : 'Adicionar'}
              </button>
            </div>
          </div>
        )}
        {!podeEditar && (
          <div className="flex justify-end pt-2 border-t border-border">
            <button type="button" className="btn-secondary" onClick={onClose}>Fechar</button>
          </div>
        )}
      </form>
    </Modal>
  )
}
