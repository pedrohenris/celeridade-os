/**
 * RegistrarToque.jsx — botão de um clique para registrar um toque no lead.
 *
 * Por que existe: registrar que você mandou um WhatsApp exigia abrir o lead,
 * achar a aba Atividades, digitar e salvar. Toque acontece no card e na lista,
 * não três telas adentro. Sem registro na hora, o trabalho comercial acontece
 * e a timeline fica vazia.
 *
 * Usa o Dropdown do projeto de propósito: `.card` tem backdrop-filter, que cria
 * contexto de empilhamento, e qualquer painel declarado dentro do card fica
 * preso atrás dos cards seguintes. O Dropdown resolve isso com portal no body.
 *
 * Props:
 *   lead          — o lead que recebeu o toque
 *   compacto      — true no card do kanban (botão menor)
 *   onRegistrado  — callback para recarregar a timeline
 */
import { useState } from 'react'
import Dropdown from './Dropdown.jsx'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { registrarAtividade } from '../lib/leadScore.js'
import { toast } from '../lib/toast'

const TOQUES = [
  { tipo: 'whatsapp', label: 'WhatsApp', icon: '💬', cor: '#25D366' },
  { tipo: 'ligacao',  label: 'Ligação',  icon: '📞', cor: '#2222FF' },
  { tipo: 'email',    label: 'E-mail',   icon: '📧', cor: '#EA4335' },
  { tipo: 'reuniao',  label: 'Reunião',  icon: '🤝', cor: '#7C3CFF' },
]

export default function RegistrarToque({ lead, compacto = false, onRegistrado }) {
  const { user } = useAuth()
  const [tipo, setTipo] = useState(null)
  const [texto, setTexto] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function salvar(fechar) {
    if (!lead?.id || !tipo || salvando) return
    setSalvando(true)
    const escolhido = TOQUES.find((x) => x.tipo === tipo) ?? TOQUES[0]
    await registrarAtividade(supabase, {
      leadId: lead.id,
      tipo: escolhido.tipo,
      descricao: texto.trim() || `${escolhido.label} com ${lead.nome}`,
      userId: user?.id,
    })
    setSalvando(false)
    setTipo(null)
    setTexto('')
    fechar?.()
    toast.success(`${escolhido.label} registrado`)
    onRegistrado?.()
  }

  const botao = compacto
    ? 'flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full transition-colors'
    : 'flex items-center gap-1.5 text-[12px] font-semibold px-3 py-1.5 rounded-lg transition-colors'

  return (
    <div onClick={(e) => e.stopPropagation()}>
      <Dropdown
        alinhar="right"
        largura={236}
        title="Registrar um toque neste lead"
        className={botao}
        style={{ background: '#2222FF14', color: '#2222FF', border: '1px solid #2222FF33' }}
        painelClassName="bg-white border border-[#E4EAF4] rounded-[12px] shadow-[0_14px_40px_rgba(20,34,62,0.18)] p-2"
        onFechar={() => { setTipo(null); setTexto('') }}
        gatilho={<>＋ {compacto ? 'Toque' : 'Registrar toque'}</>}
      >
        {({ fechar }) => (
          <>
            <div className="grid grid-cols-2 gap-1.5">
              {TOQUES.map((t) => {
                const ativo = tipo === t.tipo
                return (
                  <button
                    key={t.tipo}
                    type="button"
                    onClick={() => setTipo(t.tipo)}
                    className="flex items-center gap-1.5 text-[11.5px] font-medium px-2 py-1.5 rounded-lg transition-colors"
                    style={{
                      background: ativo ? `${t.cor}1A` : '#F4F6FA',
                      color: ativo ? t.cor : '#5A6070',
                      border: `1px solid ${ativo ? `${t.cor}55` : '#E4EAF4'}`,
                    }}
                  >
                    <span>{t.icon}</span>
                    {t.label}
                  </button>
                )
              })}
            </div>

            <textarea
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="O que foi dito? (opcional)"
              rows={2}
              className="w-full mt-2 text-[11.5px] rounded-lg px-2 py-1.5 resize-none outline-none"
              style={{ background: '#F4F6FA', color: '#12141A', border: '1px solid #E4EAF4' }}
            />

            <button
              type="button"
              disabled={!tipo || salvando}
              onClick={() => salvar(fechar)}
              className="w-full mt-1.5 text-[11.5px] font-semibold py-1.5 rounded-lg disabled:opacity-40 transition-colors"
              style={{ background: '#2222FF', color: '#fff' }}
            >
              {salvando ? 'Registrando…' : tipo ? 'Registrar' : 'Escolha o tipo'}
            </button>
          </>
        )}
      </Dropdown>
    </div>
  )
}
