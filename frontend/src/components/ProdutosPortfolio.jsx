/**
 * ProdutosPortfolio.jsx — aba "Portfólio" do CRM.
 * Lista/edita os produtos (tabela `produtos`, mesma fonte do CRM → espelhado).
 * Cada produto abre uma página estilo Notion (ProdutoDrawer).
 *
 * Props: produtos[], onReload()
 */
import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { toast } from '../lib/toast'
import { fmtBRL } from '../lib/formatters'
import ProdutoDrawer from './ProdutoDrawer.jsx'

export default function ProdutosPortfolio({ produtos = [], onReload }) {
  const [drawer, setDrawer] = useState({ open: false, produto: null })
  const [criando, setCriando] = useState(false)

  async function novoProduto() {
    setCriando(true)
    const { data, error } = await supabase
      .from('produtos')
      .insert({
        nome: 'Novo produto',
        emoji: '📦',
        cor: '#3B82F6',
        ativo: true,
        sla_onboarding_dias: 30,
        onboarding_etapas: ['Kickoff agendado com o cliente', 'Diagnóstico inicial concluído', 'Primeira entrega validada', 'Onboarding concluído'],
      })
      .select()
      .single()
    setCriando(false)
    if (error) return toast.error(error.message)
    onReload?.()
    setDrawer({ open: true, produto: data })
  }

  // Após salvar no drawer, mantém o produto aberto atualizado e recarrega a lista.
  function handleSaved(p) {
    if (p && !p._deleted) setDrawer((d) => (d.open ? { ...d, produto: p } : d))
    if (p?._deleted) setDrawer({ open: false, produto: null })
    onReload?.()
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-display font-bold text-[15px]">Portfólio de produtos</h3>
          <p className="text-[12px] text-gray">Os mesmos produtos usados no pipeline do CRM. Clique para editar a página e as etapas de onboarding.</p>
        </div>
        <button className="btn-primary min-h-[40px]" onClick={novoProduto} disabled={criando}>
          {criando ? 'Criando…' : '+ Novo produto'}
        </button>
      </div>

      {produtos.length === 0 ? (
        <div className="card p-12 text-center text-gray text-sm">
          Nenhum produto cadastrado. Crie o primeiro com “+ Novo produto”.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {produtos.map((p) => {
            const nEtapas = Array.isArray(p.onboarding_etapas) ? p.onboarding_etapas.length : 0
            return (
              <button
                key={p.id}
                onClick={() => setDrawer({ open: true, produto: p })}
                className="card hover-lift p-4 text-left"
                style={{ background: `linear-gradient(140deg, ${p.cor ?? '#3B82F6'}2E, rgba(255,255,255,0.22) 62%)` }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-2xl">{p.emoji ?? '📦'}</span>
                    <span className="font-display font-bold text-[15px] truncate">{p.nome}</span>
                  </div>
                  {!p.ativo && <span className="badge text-[10px] glass-chip text-gray">inativo</span>}
                </div>
                {p.tagline && <p className="text-[12px] text-gray mt-2 line-clamp-2">{p.tagline}</p>}
                <div className="flex items-center justify-between mt-3 text-[12px]">
                  <span className="text-text-primary font-medium">{p.preco_base ? fmtBRL(p.preco_base) : '—'}</span>
                  <span className="text-gray">{nEtapas} etapas · SLA {p.sla_onboarding_dias ?? 30}d</span>
                </div>
              </button>
            )
          })}
        </div>
      )}

      <ProdutoDrawer
        open={drawer.open}
        produto={drawer.produto}
        onClose={() => setDrawer({ open: false, produto: null })}
        onSaved={handleSaved}
      />
    </div>
  )
}
