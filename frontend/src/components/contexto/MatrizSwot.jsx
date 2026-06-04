/**
 * MatrizSwot.jsx — Página SWOT com tabs por escopo
 */
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import SwotQuadrante from './SwotQuadrante.jsx'

const ESCOPOS = [
  { key: 'geral',   label: 'Geral'   },
  { key: 'shift',   label: 'SHIFT'   },
  { key: 'ignite',  label: 'IGNITE'  },
  { key: 'os',      label: 'OS'      },
  { key: 'edu',     label: 'EDU'     },
]

const QUADRANTES = [
  { key: 'forca',        titulo: 'Forças',        cor: '#19C37D', bgCor: '#F0FDF4' },
  { key: 'fraqueza',     titulo: 'Fraquezas',     cor: '#FF4D6D', bgCor: '#FFF1F3' },
  { key: 'oportunidade', titulo: 'Oportunidades', cor: '#2222FF', bgCor: '#EFF6FF' },
  { key: 'ameaca',       titulo: 'Ameaças',       cor: '#FFD000', bgCor: '#FFFBEB' },
]

export default function MatrizSwot() {
  const [escopo, setEscopo]   = useState('geral')
  const [items, setItems]     = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => { load() }, [escopo])

  async function load() {
    setLoading(true)
    const { data } = await supabase
      .from('swot_items')
      .select('*')
      .eq('escopo', escopo)
      .order('ordem')
    setItems(data ?? [])
    setLoading(false)
  }

  async function handleAdd(quadrante, texto) {
    const ordem = items.filter((i) => i.quadrante === quadrante).length + 1
    const { data } = await supabase
      .from('swot_items')
      .insert({ escopo, quadrante, texto, ordem })
      .select()
      .single()
    if (data) setItems((prev) => [...prev, data])
  }

  async function handleUpdate(item) {
    await supabase.from('swot_items').update({ texto: item.texto }).eq('id', item.id)
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, texto: item.texto } : i)))
  }

  async function handleDelete(id) {
    await supabase.from('swot_items').delete().eq('id', id)
    setItems((prev) => prev.filter((i) => i.id !== id))
  }

  const itemsPorQuadrante = (q) => items.filter((i) => i.quadrante === q)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Tabs de escopo */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {ESCOPOS.map((e) => (
          <button
            key={e.key}
            onClick={() => setEscopo(e.key)}
            style={{
              padding: '6px 16px', borderRadius: 100, fontSize: 12, fontWeight: 600,
              border: escopo === e.key ? '2px solid #2222FF' : '2px solid #E8E9F2',
              background: escopo === e.key ? '#EFF6FF' : '#FFFFFF',
              color: escopo === e.key ? '#2222FF' : '#72758A',
              cursor: 'pointer', transition: 'all 0.15s',
            }}
          >
            {e.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', color: '#94A3B8', padding: '40px 0', fontSize: 13 }}>
          Carregando…
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          {QUADRANTES.map((q) => (
            <SwotQuadrante
              key={q.key}
              titulo={q.titulo}
              cor={q.cor}
              bgCor={q.bgCor}
              items={itemsPorQuadrante(q.key)}
              onAdd={(texto) => handleAdd(q.key, texto)}
              onUpdate={handleUpdate}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      <p style={{ fontSize: 11, color: '#94A3B8', textAlign: 'center', margin: 0 }}>
        Clique em qualquer item para editar inline • Enter para salvar
      </p>
    </div>
  )
}
