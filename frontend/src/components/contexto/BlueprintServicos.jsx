/**
 * BlueprintServicos.jsx — Acordeão de produtos/serviços da empresa
 * Auto-save por debounce em cada campo editável.
 */
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

const PRODUTOS_DEFAULT = [
  { nome: 'SHIFT',   cor: '#3B82F6', desc: 'Imersão 1:1 de IA' },
  { nome: 'IGNITE',  cor: '#7C3AED', desc: 'Consultoria estratégica em IA' },
  { nome: 'OS',      cor: '#14B8A6', desc: 'Sistema operacional de IA' },
  { nome: 'EDU',     cor: '#00C875', desc: 'Educação & formação em IA' },
]

const CAMPOS = [
  { key: 'tagline',        label: 'Tagline'           },
  { key: 'descricao',      label: 'Descrição'         },
  { key: 'publico_alvo',   label: 'Público-alvo'      },
  { key: 'como_funciona',  label: 'Como funciona'     },
  { key: 'entregaveis',    label: 'Entregáveis'       },
  { key: 'tempo_execucao', label: 'Tempo de execução' },
  { key: 'preco_modelo',   label: 'Modelo de preço'   },
  { key: 'diferenciais',   label: 'Diferenciais'      },
  { key: 'objecoes_comuns',label: 'Objeções comuns'   },
]

// Debounce simples
function useDebounce(fn, delay = 800) {
  const timer = { current: null }
  return useCallback(
    (...args) => {
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => fn(...args), delay)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fn, delay],
  )
}

function ProdutoCard({ produto }) {
  const [aberto, setAberto]         = useState(false)
  const [data, setData]             = useState(null)
  const [saving, setSaving]         = useState(false)
  const [savedField, setSavedField] = useState(null)

  useEffect(() => {
    if (!aberto) return
    ;(async () => {
      const { data: row } = await supabase
        .from('servicos_blueprint')
        .select('*')
        .eq('produto', produto.nome)
        .maybeSingle()
      if (row) {
        setData(row)
      } else {
        // Cria registro vazio se não existir
        const { data: novo } = await supabase
          .from('servicos_blueprint')
          .insert({ produto: produto.nome })
          .select()
          .single()
        setData(novo ?? { produto: produto.nome })
      }
    })()
  }, [aberto, produto.nome])

  async function salvarCampo(campo, valor) {
    if (!data?.id) return
    setSaving(true)
    await supabase
      .from('servicos_blueprint')
      .update({ [campo]: valor || null, updated_at: new Date().toISOString() })
      .eq('id', data.id)
    setSaving(false)
    setSavedField(campo)
    setTimeout(() => setSavedField(null), 1500)
    setData((prev) => ({ ...prev, [campo]: valor }))
  }

  function handleChange(campo, valor) {
    setData((prev) => ({ ...prev, [campo]: valor }))
  }

  return (
    <div
      style={{
        border: `2px solid ${aberto ? produto.cor : '#E2E8F0'}`,
        borderRadius: 12,
        overflow: 'hidden',
        transition: 'border-color 0.2s',
        background: '#FFFFFF',
      }}
    >
      {/* Header */}
      <button
        onClick={() => setAberto((v) => !v)}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', gap: 12,
          padding: '14px 18px', background: 'none', border: 'none', cursor: 'pointer',
          textAlign: 'left',
        }}
      >
        <div
          style={{
            width: 36, height: 36, borderRadius: 10, flexShrink: 0,
            background: `${produto.cor}18`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            border: `2px solid ${produto.cor}30`,
          }}
        >
          <span style={{ fontSize: 15, fontWeight: 800, color: produto.cor }}>
            {produto.nome[0]}
          </span>
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#0F172A' }}>{produto.nome}</div>
          <div style={{ fontSize: 12, color: '#64748B' }}>{produto.desc}</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {saving && <span style={{ fontSize: 10, color: '#94A3B8' }}>Salvando…</span>}
          <div
            style={{
              padding: '3px 10px', borderRadius: 100,
              background: aberto ? `${produto.cor}15` : '#F1F5F9',
              color: aberto ? produto.cor : '#64748B',
              fontSize: 11, fontWeight: 600,
            }}
          >
            {aberto ? 'Fechar ↑' : 'Editar ↓'}
          </div>
        </div>
      </button>

      {/* Body */}
      {aberto && (
        <div style={{ padding: '0 18px 18px', borderTop: `1px solid ${produto.cor}20` }}>
          {!data ? (
            <div style={{ color: '#94A3B8', fontSize: 13, padding: '20px 0', textAlign: 'center' }}>
              Carregando…
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginTop: 16 }}>
              {CAMPOS.map((campo) => (
                <div key={campo.key} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label style={{
                    fontSize: 10, fontWeight: 600, color: savedField === campo.key ? '#00C875' : '#94A3B8',
                    letterSpacing: '0.07em', textTransform: 'uppercase', transition: 'color 0.3s',
                  }}>
                    {campo.label}
                    {savedField === campo.key && ' ✓'}
                  </label>
                  <textarea
                    value={data[campo.key] ?? ''}
                    onChange={(e) => handleChange(campo.key, e.target.value)}
                    onBlur={(e) => salvarCampo(campo.key, e.target.value)}
                    rows={campo.key === 'descricao' || campo.key === 'como_funciona' || campo.key === 'objecoes_comuns' ? 3 : 2}
                    placeholder={`Preencher ${campo.label.toLowerCase()}…`}
                    style={{
                      resize: 'vertical', fontSize: 12, color: '#334155', lineHeight: 1.5,
                      border: '1.5px solid #E2E8F0', borderRadius: 8, padding: '8px 10px',
                      background: '#F8FAFC', outline: 'none', fontFamily: 'Inter, sans-serif',
                    }}
                    onFocus={(e) => { e.target.style.borderColor = produto.cor; e.target.style.background = '#fff' }}
                    onBlurCapture={(e) => { e.target.style.borderColor = '#E2E8F0'; e.target.style.background = '#F8FAFC' }}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function BlueprintServicos() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <p style={{ fontSize: 13, color: '#64748B', margin: 0 }}>
        Blueprint detalhado de cada serviço da AI Start. Clique em "Editar" para expandir e preencher os campos. O conteúdo é salvo automaticamente ao sair do campo.
      </p>
      {PRODUTOS_DEFAULT.map((produto) => (
        <ProdutoCard key={produto.nome} produto={produto} />
      ))}
    </div>
  )
}
