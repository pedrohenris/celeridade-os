// ─── O que o cliente preencheu na página de início ─────────────────────
//
// Aparece dentro do onboarding e no link de início do lead. É o organograma,
// o horário de cada pessoa, os serviços que a empresa entrega aos clientes
// dela e os arquivos anexados, mais o que foi marcado sobre pagamento e
// kickoff. Sem isso, o dado preenchido pelo cliente ficaria só no banco.

import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { toast } from '../lib/toast'

const COLUNAS = [
  ['nome', 'Nome'],
  ['cargo', 'Cargo'],
  ['area', 'Área'],
  ['reporta', 'Reporta a'],
  ['entrada', 'Entrada'],
  ['saida', 'Saída'],
  ['almoco', 'Almoço'],
  ['dias', 'Dias e formato'],
]

const COLUNAS_SERVICO = [
  ['nome', 'Serviço'],
  ['entrega', 'O que o cliente recebe'],
  ['quando', 'Quando'],
  ['insumo', 'O que precisam do cliente'],
  ['quem', 'Quem executa'],
  ['clientes', 'Clientes'],
]

const ETAPAS_PADRAO = ['pagamento', 'equipe', 'kickoff']

const MB = 1024 * 1024
const tamanho = (b) => (!b ? '' : b < MB ? `${Math.round(b / 1024)} KB` : `${(b / MB).toFixed(1)} MB`)

const quando = (iso) => {
  if (!iso) return null
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? null
    : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

export default function FichaDoCliente({ link, anexos = [] }) {
  const [abrindo, setAbrindo] = useState(null)
  if (!link) return null

  const r = link.respostas ?? {}
  const equipe = (r.equipe ?? []).filter((p) => (p.nome ?? '').trim())
  const servicos = (r.servicos ?? []).filter((s) => (s.nome ?? '').trim())
  const janela = (link.janelas ?? []).find((j) => j.id === r.janela)
  const etapas = Array.isArray(link.etapas) && link.etapas.length ? link.etapas : ETAPAS_PADRAO
  const arquivosDe = (cat) => anexos.filter((a) => (a.categoria ?? 'equipe') === cat)

  // O bucket é privado. Cada abertura pede uma URL assinada de curta duração.
  async function abrir(anexo) {
    setAbrindo(anexo.id)
    const { data, error } = await supabase.storage
      .from('onboarding-anexos')
      .createSignedUrl(anexo.path, 120)
    setAbrindo(null)
    if (error || !data?.signedUrl) return toast.error('Não foi possível abrir o arquivo.')
    window.open(data.signedUrl, '_blank', 'noopener')
  }

  return (
    <div className="mt-3 border-t border-border pt-3">
      <p className="label-uppercase mb-2">O que o cliente informou</p>

      <div className="flex flex-wrap gap-2 mb-3">
        <span className={`badge text-[11px] ${r.pago ? 'bg-green/15 text-green' : 'bg-surface-2 text-gray'}`}>
          {r.pago ? `Pagamento marcado${quando(r.pago_em) ? ` · ${quando(r.pago_em)}` : ''}` : 'Pagamento não marcado'}
        </span>
        {(etapas.includes('kickoff') || janela) && (
          <span className={`badge text-[11px] ${janela ? 'bg-blue/15 text-blue' : 'bg-surface-2 text-gray'}`}>
            {janela ? `Kickoff: ${janela.dia} · ${janela.periodo}` : 'Kickoff sem janela escolhida'}
          </span>
        )}
        {link.enviado_em && (
          <span className="badge text-[11px] bg-surface-2 text-gray">Enviado em {quando(link.enviado_em)}</span>
        )}
      </div>

      {r.observacao && (
        <p className="text-[12px] text-[#11121A] mb-3 pl-3 border-l-2 border-blue">
          <span className="text-gray">Observação do cliente: </span>{r.observacao}
        </p>
      )}

      <p className="label-uppercase mb-2">Equipe</p>
      {equipe.length > 0 ? (
        <Tabela colunas={COLUNAS} linhas={equipe} />
      ) : (
        <p className="text-[12px] text-gray">Equipe não preenchida no formulário.</p>
      )}
      <Arquivos lista={arquivosDe('equipe')} abrindo={abrindo} onAbrir={abrir} />

      {(etapas.includes('portfolio') || servicos.length > 0 || arquivosDe('portfolio').length > 0) && (
        <div className="mt-4">
          <p className="label-uppercase mb-2">Serviços que entregam aos clientes</p>
          {servicos.length > 0 ? (
            <Tabela colunas={COLUNAS_SERVICO} linhas={servicos} quebrar />
          ) : (
            <p className="text-[12px] text-gray">Serviços não preenchidos no formulário.</p>
          )}
          <Arquivos lista={arquivosDe('portfolio')} abrindo={abrindo} onAbrir={abrir} />
        </div>
      )}
    </div>
  )
}

function Tabela({ colunas, linhas, quebrar = false }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[12px] border-collapse">
        <thead>
          <tr>
            {colunas.map(([k, rot]) => (
              <th key={k} className="label-uppercase text-left font-semibold py-2 pr-4 whitespace-nowrap border-b border-border">
                {rot}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((l, i) => (
            <tr key={i}>
              {colunas.map(([k]) => (
                <td
                  key={k}
                  className={`py-2 pr-4 border-b border-border text-[#11121A] align-top ${
                    quebrar ? 'min-w-[140px]' : 'whitespace-nowrap'
                  }`}
                >
                  {l[k] || <span className="text-gray">—</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Arquivos({ lista, abrindo, onAbrir }) {
  if (!lista.length) return null
  return (
    <ul className="flex flex-col gap-1.5 mt-2.5">
      {lista.map((a) => (
        <li key={a.id} className="flex items-center gap-2.5">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-blue shrink-0">
            <path d="M21.4 11.1 12.3 20a5.5 5.5 0 0 1-7.8-7.8l9.2-9.1a3.7 3.7 0 0 1 5.2 5.2l-9.2 9.1a1.8 1.8 0 0 1-2.6-2.6l8.5-8.4" />
          </svg>
          <button
            type="button"
            className="text-[12px] text-blue hover:underline truncate text-left"
            disabled={abrindo === a.id}
            onClick={() => onAbrir(a)}
          >
            {abrindo === a.id ? 'Abrindo…' : a.nome}
          </button>
          <span className="text-[11px] text-gray tabular-nums shrink-0">{tamanho(a.tamanho)}</span>
        </li>
      ))}
    </ul>
  )
}
