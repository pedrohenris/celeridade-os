/**
 * Contexto.jsx — Repositório estratégico da AI Start
 * Sub-páginas: Blueprint | SWOT | OKRs | KPIs | Business Model Canvas
 */
import { lazy, Suspense, useState } from 'react'

const BlueprintServicos  = lazy(() => import('../components/contexto/BlueprintServicos.jsx'))
const MatrizSwot         = lazy(() => import('../components/contexto/MatrizSwot.jsx'))
const OKRs               = lazy(() => import('../components/contexto/OKRs.jsx'))
const KPIsDashboard      = lazy(() => import('../components/contexto/KPIsDashboard.jsx'))
const BusinessModelCanvas = lazy(() => import('../components/contexto/BusinessModelCanvas.jsx'))

const TABS = [
  {
    key: 'blueprint',
    label: 'Blueprint',
    emoji: '📋',
    desc: 'Descrição detalhada de cada produto e serviço',
    cor: '#3B82F6',
    Component: BlueprintServicos,
  },
  {
    key: 'swot',
    label: 'SWOT',
    emoji: '⚖️',
    desc: 'Forças, Fraquezas, Oportunidades e Ameaças',
    cor: '#7C3AED',
    Component: MatrizSwot,
  },
  {
    key: 'okrs',
    label: 'OKRs',
    emoji: '🎯',
    desc: 'Objetivos e resultados-chave por período',
    cor: '#00C875',
    Component: OKRs,
  },
  {
    key: 'kpis',
    label: 'KPIs',
    emoji: '📊',
    desc: 'Indicadores por área com histórico e tendências',
    cor: '#FDAB3D',
    Component: KPIsDashboard,
  },
  {
    key: 'canvas',
    label: 'Canvas',
    emoji: '🗺️',
    desc: 'Business Model Canvas — 9 blocos estratégicos',
    cor: '#E2445C',
    Component: BusinessModelCanvas,
  },
]

function TabSkeleton() {
  return (
    <div style={{ padding: '40px 0', textAlign: 'center', color: '#94A3B8', fontSize: 13 }}>
      Carregando…
    </div>
  )
}

export default function Contexto() {
  const [tab, setTab] = useState('blueprint')

  const tabAtual = TABS.find((t) => t.key === tab)
  const { Component } = tabAtual

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Header */}
      <div>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: '#0F172A', margin: 0, fontFamily: 'Inter, sans-serif' }}>
          🧠 Contexto da Empresa
        </h2>
        <p style={{ fontSize: 13, color: '#64748B', marginTop: 4, marginBottom: 0 }}>
          Repositório estratégico da AI Start — Blueprint, SWOT, OKRs, KPIs e Business Model Canvas.
        </p>
      </div>

      {/* Tab nav pill */}
      <div
        style={{
          display: 'flex', gap: 6, padding: '6px', borderRadius: 14,
          background: '#F8FAFC', border: '1px solid #E2E8F0',
          flexWrap: 'wrap',
        }}
      >
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '8px 16px', borderRadius: 10, fontSize: 13, fontWeight: tab === t.key ? 700 : 500,
              border: 'none', cursor: 'pointer', transition: 'all 0.15s',
              background: tab === t.key ? '#FFFFFF' : 'transparent',
              color: tab === t.key ? t.cor : '#64748B',
              boxShadow: tab === t.key ? '0 1px 4px rgba(0,0,0,0.1)' : 'none',
            }}
          >
            <span>{t.emoji}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Breadcrumb / descrição da aba */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div
          style={{
            width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
            background: tabAtual.cor,
          }}
        />
        <span style={{ fontSize: 13, color: '#64748B' }}>{tabAtual.desc}</span>
      </div>

      {/* Conteúdo da tab */}
      <Suspense fallback={<TabSkeleton />}>
        <Component />
      </Suspense>
    </div>
  )
}
