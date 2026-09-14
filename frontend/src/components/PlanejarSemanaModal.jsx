/**
 * PlanejarSemanaModal.jsx — planejador de conteúdo em GRADE estilo planilha
 * (hora × canal × formato × conteúdo por dia da semana), no formato da estratégia
 * semanal do Pedro. Vem PRÉ-CARREGADO com a grade de julho.
 *
 * Cada célula preenchida vira uma TAREFA de marketing (tipo='marketing') atribuída a
 * você — aparece na aba Tarefas com hora, canal e formato, e pode ir ao Google
 * Calendar. Dá pra gerar só a semana ou repetir para o mês inteiro.
 */
import { useMemo, useState } from 'react'
import Modal from './Modal.jsx'
import CanalIcon from './CanalIcon.jsx'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { toast } from '../lib/toast'
import { IconPlus, IconX, IconTarefas } from './Icons.jsx'

const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'] // 0..6 (Seg..Dom)
const CANAIS = ['Instagram', 'Blog', 'X', 'X/LinkedIn', 'Instagram/LinkedIn', 'LinkedIn', 'YouTube', 'TikTok', 'WhatsApp', 'E-mail']
const FORMATOS = ['Story', 'Notícias', 'Texto', 'Reels', 'Estático', 'Post', 'Carrossel', 'Vídeo', 'E-mail', 'Artigo']

// ---- Logos de canal (trata X e combos "X/LinkedIn") ----
const NORM = { x: 'x', twitter: 'x', instagram: 'instagram', ig: 'instagram', linkedin: 'linkedin', blog: 'blog', youtube: 'youtube', tiktok: 'tiktok', whatsapp: 'whatsapp', email: 'email', 'e-mail': 'email' }
function XChip({ size = 16 }) {
  return <span title="X" className="inline-flex items-center justify-center rounded font-bold" style={{ width: size, height: size, fontSize: size * 0.62, background: '#11121A', color: '#fff' }}>X</span>
}
function CanalLogos({ canal, size = 16 }) {
  const parts = String(canal || '').split('/').map(s => s.trim()).filter(Boolean)
  if (!parts.length) return <span className="text-gray text-[11px]">—</span>
  return (
    <span className="inline-flex items-center gap-1">
      {parts.map((p, i) => {
        const key = NORM[p.toLowerCase()] ?? p.toLowerCase()
        return key === 'x' ? <XChip key={i} size={size} /> : <CanalIcon key={i} canal={key} size={size} />
      })}
    </span>
  )
}

const c = (...v) => v
const mkRow = (hora, canal, formato, dias) => ({ hora, canal, formato, dias })

// Estratégia de conteúdo — julho (pré-carregada; editável)
const GRADE_JULHO = [
  mkRow('08:00', 'Instagram', 'Story',    c('Academia + desafios da semana', 'Academia + desafios do dia', 'Academia + desafios do dia', 'Academia + desafios do dia', 'Academia + desafios do dia', 'Academia + desafios do dia', 'Objetivos do dia de descanso')),
  mkRow('10:30', 'Blog',      'Notícias', c('Notícias do final de semana', 'Notícias de tech e negócios do dia anterior', 'Notícias de tech e negócios do dia anterior', 'Notícias de tech e negócios do dia anterior', 'Notícias de tech e negócios do dia anterior', 'Notícias de tech e negócios do dia anterior', '')),
  mkRow('11:00', 'Instagram', 'Story',    c('Notícias final de semana', 'Caixinha de perguntas', 'Notícias do blog', 'TBT', 'Notícias do blog', 'Caixinha de perguntas', 'Momento do dia')),
  mkRow('11:15', 'X/LinkedIn','Texto',    c('Link artigo blog', 'Opinião', 'Link artigo blog', 'Opinião', 'Link artigo blog', 'Opinião', '')),
  mkRow('12:00', 'Instagram', 'Reels',    c('Fortalecer autoridade', 'React de corte', 'Fortalecer autoridade', 'React de corte', 'Fortalecer autoridade', 'React de corte', '')),
  mkRow('13:00', 'X',         'Texto',    c('Opinião', 'Link artigo blog', 'Opinião', 'Link artigo blog', 'Opinião', 'Link artigo blog', '')),
  mkRow('13:30', 'Instagram', 'Story',    c('Insights', 'Notícias do blog', 'Insights', 'Notícias do blog', 'Insights', 'Notícias do blog', 'Momento do dia')),
  mkRow('15:00', 'Instagram/LinkedIn', 'Estático', c('Educativo', 'Insight', 'Educativo', 'Insight', 'Educativo', 'Insight', 'Foto(s) família ou hobbys')),
  mkRow('18:00', 'Instagram', 'Reels',    c('React de corte', 'Fortalecer autoridade', 'React de corte', 'Fortalecer autoridade', 'React de corte', 'Fortalecer autoridade', '')),
  mkRow('19:00', 'Instagram', 'Story',    c('Ritual de finalização', 'Resposta caixinha', 'Ritual de finalização', 'Ritual de finalização', 'Ritual de finalização', 'Resposta caixinha', 'Momento do dia')),
  mkRow('19:15', 'X',         'Texto',    c('Opinião da notícia mais quente do dia + avisar que amanhã tem artigo novo no blog', 'Opinião da notícia mais quente do dia + avisar que amanhã tem artigo novo no blog', 'Opinião da notícia mais quente do dia + avisar que amanhã tem artigo novo no blog', 'Opinião da notícia mais quente do dia + avisar que amanhã tem artigo novo no blog', 'Opinião da notícia mais quente do dia + avisar que amanhã tem artigo novo no blog', 'Opinião da notícia mais quente do dia + avisar que amanhã tem artigo novo no blog', '')),
]

const clone = (g) => g.map(r => ({ ...r, dias: [...r.dias] }))
const linhaVazia = () => ({ hora: '09:00', canal: 'Instagram', formato: 'Story', dias: ['', '', '', '', '', '', ''] })

function mondayOf(d) { const x = new Date(d); const off = (x.getDay() + 6) % 7; x.setDate(x.getDate() - off); x.setHours(0, 0, 0, 0); return x }
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const ddmm = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`

// input/select sem borda (visual de célula de planilha)
const CELL = 'w-full bg-transparent border-0 outline-none px-2 py-1.5 text-[11.5px] focus:bg-blue/5'

export default function PlanejarSemanaModal({ open, onClose, onCreated }) {
  const { user } = useAuth()
  const [linhas, setLinhas] = useState(() => clone(GRADE_JULHO))
  const [segRef, setSegRef] = useState(() => iso(mondayOf(new Date())))
  const [modo, setModo] = useState('semana')
  const [diasAtivos, setDiasAtivos] = useState([true, true, true, true, true, true, true])
  const [saving, setSaving] = useState(false)

  const setCel = (ri, di, v) => setLinhas(ls => ls.map((r, i) => i === ri ? { ...r, dias: r.dias.map((x, j) => j === di ? v : x) } : r))
  const setMeta = (ri, k, v) => setLinhas(ls => ls.map((r, i) => i === ri ? { ...r, [k]: v } : r))
  const addLinha = () => setLinhas(ls => [...ls, linhaVazia()])
  const rmLinha = (ri) => setLinhas(ls => ls.filter((_, i) => i !== ri))
  const toggleDia = (di) => setDiasAtivos(a => a.map((x, i) => i === di ? !x : x))

  const baseMonday = useMemo(() => mondayOf(new Date(`${segRef}T00:00:00`)), [segRef])
  const datasSemana = useMemo(() => DIAS.map((_, i) => addDays(baseMonday, i)), [baseMonday])

  const semanas = useMemo(() => {
    if (modo === 'semana') return [baseMonday]
    const out = []; let seg = mondayOf(new Date(baseMonday.getFullYear(), baseMonday.getMonth(), 1))
    for (let k = 0; k < 6; k++) out.push(addDays(seg, k * 7))
    return out
  }, [baseMonday, modo])

  const noMes = (d) => d.getMonth() === baseMonday.getMonth()

  function montarTarefas() {
    const rows = []
    for (const seg of semanas) {
      for (let di = 0; di < 7; di++) {
        if (!diasAtivos[di]) continue
        const data = addDays(seg, di)
        if (modo === 'mes' && !noMes(data)) continue
        for (const r of linhas) {
          const conteudo = (r.dias[di] || '').trim()
          if (!conteudo) continue
          rows.push({
            titulo: conteudo, descricao: `${r.canal} · ${r.formato}`,
            tipo: 'marketing', status: 'pendente', prioridade: 'media',
            data_vencimento: iso(data), hora_vencimento: r.hora || null,
            responsavel: user?.id ?? null, criado_por: user?.id ?? null,
          })
        }
      }
    }
    return rows
  }

  const total = useMemo(() => montarTarefas().length, [linhas, semanas, diasAtivos, modo]) // eslint-disable-line

  async function criar() {
    const rows = montarTarefas()
    if (!rows.length) { toast.error('Nenhuma célula preenchida nos dias ativos.'); return }
    setSaving(true)
    const { error } = await supabase.from('tasks').insert(rows)
    setSaving(false)
    if (error) { toast.error('Falha ao criar tarefas: ' + error.message); return }
    toast.success(`${rows.length} tarefa(s) de marketing criada(s) na aba Tarefas`)
    onCreated?.()
  }

  return (
    <Modal open={open} onClose={onClose} title="Planejar conteúdo — grade da semana" size="full">
      {/* Período */}
      <div className="flex flex-wrap items-end gap-4 mb-4">
        <div>
          <label className="label-uppercase block mb-1.5">Semana (segunda)</label>
          <input type="date" className="input w-[160px]" value={segRef} onChange={e => e.target.value && setSegRef(iso(mondayOf(new Date(`${e.target.value}T00:00:00`))))} />
        </div>
        <div>
          <label className="label-uppercase block mb-1.5">Gerar para</label>
          <div className="flex gap-1">
            {[['semana', 'Só esta semana'], ['mes', 'Mês inteiro']].map(([k, l]) => (
              <button key={k} type="button" onClick={() => setModo(k)}
                className={`text-[12px] px-3 py-2 rounded-input border transition-colors ${modo === k ? 'bg-blue text-white border-blue' : 'bg-surface-2 text-gray border-border hover:text-white'}`}>{l}</button>
            ))}
          </div>
        </div>
        <div>
          <label className="label-uppercase block mb-1.5">Dias ativos</label>
          <div className="flex gap-1">
            {DIAS.map((d, i) => (
              <button key={d} type="button" onClick={() => toggleDia(i)}
                className={`w-9 h-9 text-[11px] font-semibold rounded-input border transition-colors ${diasAtivos[i] ? 'bg-blue/10 text-blue border-blue/40' : 'bg-surface-2 text-gray border-border'}`}>{d}</button>
            ))}
          </div>
        </div>
        <div className="flex-1" />
        <button type="button" onClick={() => setLinhas(clone(GRADE_JULHO))} className="text-[12px] text-blue font-semibold hover:underline">Recarregar grade de julho</button>
      </div>

      {/* Grade estilo planilha */}
      <div className="border border-border rounded-card overflow-auto max-h-[56vh]">
        <table className="border-separate border-spacing-0 w-full min-w-[1180px]">
          <thead>
            <tr>
              <th className="sticky top-0 z-10 bg-surface-2 border-b border-r border-border px-2 py-2 text-left text-[10px] font-bold uppercase tracking-wide text-gray w-[62px]">Hora</th>
              <th className="sticky top-0 z-10 bg-surface-2 border-b border-r border-border px-2 py-2 text-left text-[10px] font-bold uppercase tracking-wide text-gray w-[92px]">Canal</th>
              <th className="sticky top-0 z-10 bg-surface-2 border-b border-r border-border px-2 py-2 text-left text-[10px] font-bold uppercase tracking-wide text-gray w-[92px]">Formato</th>
              {DIAS.map((d, i) => (
                <th key={d} className={`sticky top-0 z-10 border-b border-r border-border px-2 py-2 text-left text-[10px] font-bold uppercase tracking-wide w-[150px] ${diasAtivos[i] ? 'bg-surface-2 text-white' : 'bg-surface-2 text-gray/50'}`}>
                  <span className="text-blue">{d}</span> <span className="text-gray font-medium normal-case tracking-normal">{ddmm(datasSemana[i])}</span>
                </th>
              ))}
              <th className="sticky top-0 z-10 bg-surface-2 border-b border-border w-[30px]" />
            </tr>
          </thead>
          <tbody>
            {linhas.map((r, ri) => {
              const opts = CANAIS.includes(r.canal) ? CANAIS : [r.canal, ...CANAIS]
              return (
                <tr key={ri} className="hover:bg-surface-2/50">
                  <td className="border-b border-r border-border p-0"><input type="time" className={CELL + ' font-medium'} value={r.hora} onChange={e => setMeta(ri, 'hora', e.target.value)} /></td>
                  {/* Canal por LOGO (select transparente por cima) */}
                  <td className="border-b border-r border-border p-0 relative">
                    <div className="flex items-center gap-1 px-2 py-1.5"><CanalLogos canal={r.canal} size={17} /></div>
                    <select value={r.canal} onChange={e => setMeta(ri, 'canal', e.target.value)} title={r.canal}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer">
                      {opts.map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </td>
                  <td className="border-b border-r border-border p-0">
                    <select className={CELL} value={FORMATOS.includes(r.formato) ? r.formato : r.formato} onChange={e => setMeta(ri, 'formato', e.target.value)}>
                      {(FORMATOS.includes(r.formato) ? FORMATOS : [r.formato, ...FORMATOS]).map(f => <option key={f} value={f}>{f}</option>)}
                    </select>
                  </td>
                  {r.dias.map((cel, di) => (
                    <td key={di} className={`border-b border-r border-border p-0 ${!diasAtivos[di] ? 'bg-surface-2/40' : ''}`}>
                      <textarea rows={2} className={CELL + ' resize-none leading-tight'} value={cel} onChange={e => setCel(ri, di, e.target.value)} placeholder="—" />
                    </td>
                  ))}
                  <td className="border-b border-border text-center p-0"><button type="button" onClick={() => rmLinha(ri)} className="text-gray hover:text-red h-full px-1" aria-label="Remover linha"><IconX width={13} height={13} /></button></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <button type="button" onClick={addLinha} className="mt-2 text-[12px] text-blue font-semibold inline-flex items-center gap-1 hover:underline">
        <IconPlus width={13} height={13} /> Adicionar linha
      </button>

      {/* Rodapé */}
      <div className="flex flex-wrap items-center justify-between gap-3 mt-5 pt-4 border-t border-border">
        <p className="text-[12.5px] text-gray">
          Cada célula preenchida vira uma <b className="text-white">tarefa de marketing</b> atribuída a você.
          {' '}<b className="text-blue">{total}</b> tarefa(s) serão criadas{modo === 'mes' ? ' no mês' : ' nesta semana'}.
        </p>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={criar} disabled={saving || !total}>
            <IconTarefas width={14} height={14} /> {saving ? 'Criando…' : `Criar ${total} tarefa(s)`}
          </button>
        </div>
      </div>
    </Modal>
  )
}
