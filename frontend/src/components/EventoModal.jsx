/**
 * EventoModal.jsx — cria um evento/reunião na Google Agenda do usuário
 * (via lib/googleEvents.js → edge google-calendar-events). Opção de gerar
 * link do Google Meet e convidar pessoas por e-mail.
 */
import { useState } from 'react'
import Modal from './Modal.jsx'
import { criarEventoGoogle } from '../lib/googleEvents.js'
import { toast } from '../lib/toast'
import { hojeISO } from '../lib/datas'

const hoje = () => hojeISO()

export default function EventoModal({ open, onClose, dataInicial, onCreated }) {
  const [form, setForm] = useState({
    titulo: '', data: dataInicial || hoje(), horaInicio: '', horaFim: '',
    descricao: '', local: '', comMeet: true, convidados: '',
  })
  const [salvando, setSalvando] = useState(false)

  const set = (k) => (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setForm((f) => ({ ...f, [k]: v }))
  }

  async function salvar() {
    if (!form.titulo.trim()) { toast.error('Dê um título ao evento.'); return }
    if (!form.data) { toast.error('Escolha a data.'); return }
    if (form.horaInicio && form.horaFim && form.horaFim <= form.horaInicio) {
      toast.error('A hora de fim deve ser depois do início.'); return
    }
    setSalvando(true)
    try {
      const convidados = form.convidados
        .split(/[,;\s]+/).map((s) => s.trim()).filter((s) => s.includes('@'))
      const evento = await criarEventoGoogle({
        evento: {
          titulo: form.titulo.trim(),
          data: form.data,
          horaInicio: form.horaInicio || null,
          horaFim: form.horaFim || null,
          descricao: form.descricao.trim(),
          local: form.local.trim(),
        },
        comMeet: form.comMeet,
        convidados,
      })
      toast.success(evento?.meet ? 'Evento criado com link do Meet.' : 'Evento criado na sua agenda.')
      onCreated?.(evento)
      onClose?.()
    } catch (e) {
      toast.error(e.message || 'Não consegui criar o evento.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Novo evento"
      footer={
        <>
          <button className="btn-secondary" onClick={onClose} disabled={salvando}>Cancelar</button>
          <button className="btn-primary" onClick={salvar} disabled={salvando}>
            {salvando ? 'Criando…' : 'Criar evento'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="label-uppercase block mb-2">Título</label>
          <input className="input" value={form.titulo} onChange={set('titulo')} placeholder="Reunião com cliente" autoFocus />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Data</label>
            <input type="date" className="input" value={form.data} onChange={set('data')} />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Início</label>
            <input type="time" className="input" value={form.horaInicio} onChange={set('horaInicio')} />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Fim</label>
            <input type="time" className="input" value={form.horaFim} onChange={set('horaFim')} />
          </div>
        </div>
        <p className="text-[11px] text-gray -mt-2">Sem horário, o evento entra como "dia inteiro".</p>

        <div>
          <label className="label-uppercase block mb-2">Descrição</label>
          <textarea className="input min-h-[70px]" value={form.descricao} onChange={set('descricao')} placeholder="Pauta, contexto…" />
        </div>

        <div>
          <label className="label-uppercase block mb-2">Convidados (e-mails, separados por vírgula)</label>
          <input className="input" value={form.convidados} onChange={set('convidados')} placeholder="alguem@empresa.com, outro@cliente.com" />
        </div>

        <label className="flex items-center gap-2 cursor-pointer select-none">
          <input type="checkbox" checked={form.comMeet} onChange={set('comMeet')} className="w-4 h-4 accent-blue" />
          <span className="text-[13px] text-text-primary">Gerar link do Google Meet</span>
        </label>
      </div>
    </Modal>
  )
}
