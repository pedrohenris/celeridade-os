/**
 * BusinessModelCanvas.jsx — 9 blocos do Business Model Canvas
 * Layout fiel ao BMC clássico. Auto-save por onBlur.
 */
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'

const BLOCOS = [
  { key: 'parceiros',       label: 'Parceiros-chave',         emoji: '🤝', col: 1, row: 1, rowSpan: 2, desc: 'Quem são seus principais parceiros e fornecedores?' },
  { key: 'atividades',      label: 'Atividades-chave',        emoji: '⚙️', col: 2, row: 1, rowSpan: 1, desc: 'O que a empresa precisa fazer bem?' },
  { key: 'proposta_valor',  label: 'Proposta de Valor',       emoji: '💎', col: 3, row: 1, rowSpan: 2, desc: 'Que valor entregamos ao cliente?' },
  { key: 'relacionamento',  label: 'Relacionamento c/ Cliente',emoji: '💬', col: 4, row: 1, rowSpan: 1, desc: 'Como nos relacionamos com cada segmento?' },
  { key: 'segmentos',       label: 'Segmentos de Clientes',   emoji: '👥', col: 5, row: 1, rowSpan: 2, desc: 'Para quem estamos criando valor?' },
  { key: 'recursos',        label: 'Recursos-chave',          emoji: '🔑', col: 2, row: 2, rowSpan: 1, desc: 'Que recursos são fundamentais?' },
  { key: 'canais',          label: 'Canais',                  emoji: '📢', col: 4, row: 2, rowSpan: 1, desc: 'Como chegamos aos clientes?' },
  { key: 'custos',          label: 'Estrutura de Custos',     emoji: '💸', col: 1, row: 3, colSpan: 2.5, desc: 'Quais são os custos mais relevantes?' },
  { key: 'receitas',        label: 'Fontes de Receita',       emoji: '💰', col: 3.5, row: 3, colSpan: 2.5, desc: 'Como a empresa gera receita?' },
]

function BlocoCanvas({ bloco, conteudo, onSave }) {
  const [texto, setTexto]   = useState(conteudo ?? '')
  const [saved, setSaved]   = useState(false)
  const timerRef            = useRef(null)

  useEffect(() => {
    setTexto(conteudo ?? '')
  }, [conteudo])

  function handleChange(e) {
    setTexto(e.target.value)
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      onSave?.(bloco.key, e.target.value)
      setSaved(true)
      setTimeout(() => setSaved(false), 1500)
    }, 800)
  }

  return (
    <div
      style={{
        background: '#FFFFFF',
        border: '1.5px solid #E2E8F0',
        borderRadius: 10,
        padding: '10px 12px',
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        height: '100%',
        minHeight: 130,
        position: 'relative',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 2 }}>
        <span style={{ fontSize: 15 }}>{bloco.emoji}</span>
        <div>
          <div style={{ fontSize: 10, fontWeight: 700, color: '#0F172A', letterSpacing: '0.02em' }}>{bloco.label}</div>
          <div style={{ fontSize: 9, color: '#94A3B8', lineHeight: 1.3 }}>{bloco.desc}</div>
        </div>
      </div>
      <textarea
        value={texto}
        onChange={handleChange}
        placeholder="Clique para escrever…"
        style={{
          flex: 1, resize: 'none', fontSize: 11.5, color: '#334155', lineHeight: 1.5,
          border: 'none', outline: 'none', background: 'transparent',
          fontFamily: 'Inter, sans-serif', padding: 0,
        }}
      />
      {saved && (
        <span style={{ position: 'absolute', bottom: 6, right: 8, fontSize: 9, color: '#00C875', fontWeight: 600 }}>
          ✓ Salvo
        </span>
      )}
    </div>
  )
}

export default function BusinessModelCanvas() {
  const [dados, setDados]   = useState({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    ;(async () => {
      const { data } = await supabase.from('business_model_canvas').select('bloco,conteudo')
      const map = {}
      for (const row of data ?? []) map[row.bloco] = row.conteudo
      setDados(map)
      setLoading(false)
    })()
  }, [])

  async function handleSave(bloco, conteudo) {
    await supabase
      .from('business_model_canvas')
      .upsert({ bloco, conteudo, updated_at: new Date().toISOString() }, { onConflict: 'bloco' })
    setDados((prev) => ({ ...prev, [bloco]: conteudo }))
  }

  if (loading) {
    return <div style={{ textAlign: 'center', color: '#94A3B8', padding: '60px 0', fontSize: 13 }}>Carregando Canvas…</div>
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <p style={{ fontSize: 13, color: '#64748B', margin: 0 }}>
          Preencha cada bloco — auto-salvo em 800ms após cada edição.
        </p>
        <button
          onClick={() => window.print()}
          style={{ background: '#F8FAFC', color: '#64748B', border: '1.5px solid #E2E8F0', borderRadius: 8, padding: '7px 16px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
        >
          🖨️ Exportar PDF
        </button>
      </div>

      {/* Grid BMC */}
      <div
        id="canvas-print"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(5, 1fr)',
          gridTemplateRows: '1fr 1fr 1fr',
          gap: 8,
          minHeight: 480,
        }}
      >
        {/* Parceiros (col1, row 1-2) */}
        <div style={{ gridColumn: '1', gridRow: '1 / 3' }}>
          <BlocoCanvas bloco={BLOCOS.find((b) => b.key === 'parceiros')} conteudo={dados['parceiros']} onSave={handleSave} />
        </div>

        {/* Atividades (col2, row1) */}
        <div style={{ gridColumn: '2', gridRow: '1' }}>
          <BlocoCanvas bloco={BLOCOS.find((b) => b.key === 'atividades')} conteudo={dados['atividades']} onSave={handleSave} />
        </div>

        {/* Proposta de Valor (col3, row 1-2) */}
        <div style={{ gridColumn: '3', gridRow: '1 / 3' }}>
          <BlocoCanvas bloco={BLOCOS.find((b) => b.key === 'proposta_valor')} conteudo={dados['proposta_valor']} onSave={handleSave} />
        </div>

        {/* Relacionamento (col4, row1) */}
        <div style={{ gridColumn: '4', gridRow: '1' }}>
          <BlocoCanvas bloco={BLOCOS.find((b) => b.key === 'relacionamento')} conteudo={dados['relacionamento']} onSave={handleSave} />
        </div>

        {/* Segmentos (col5, row 1-2) */}
        <div style={{ gridColumn: '5', gridRow: '1 / 3' }}>
          <BlocoCanvas bloco={BLOCOS.find((b) => b.key === 'segmentos')} conteudo={dados['segmentos']} onSave={handleSave} />
        </div>

        {/* Recursos (col2, row2) */}
        <div style={{ gridColumn: '2', gridRow: '2' }}>
          <BlocoCanvas bloco={BLOCOS.find((b) => b.key === 'recursos')} conteudo={dados['recursos']} onSave={handleSave} />
        </div>

        {/* Canais (col4, row2) */}
        <div style={{ gridColumn: '4', gridRow: '2' }}>
          <BlocoCanvas bloco={BLOCOS.find((b) => b.key === 'canais')} conteudo={dados['canais']} onSave={handleSave} />
        </div>

        {/* Custos (col 1-3, row3) */}
        <div style={{ gridColumn: '1 / 4', gridRow: '3' }}>
          <BlocoCanvas bloco={BLOCOS.find((b) => b.key === 'custos')} conteudo={dados['custos']} onSave={handleSave} />
        </div>

        {/* Receitas (col 3-5, row3) */}
        <div style={{ gridColumn: '4 / 6', gridRow: '3' }}>
          <BlocoCanvas bloco={BLOCOS.find((b) => b.key === 'receitas')} conteudo={dados['receitas']} onSave={handleSave} />
        </div>
      </div>

      {/* CSS de impressão */}
      <style>{`
        @media print {
          body > *:not(#canvas-print) { display: none !important; }
          #canvas-print { page-break-inside: avoid; }
          .btn, button { display: none !important; }
        }
      `}</style>
    </div>
  )
}
