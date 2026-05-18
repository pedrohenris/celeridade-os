import { useEffect, useState, useMemo } from 'react'
import { supabase } from '../lib/supabase'
import CanalIcon from './CanalIcon.jsx'

const CANAIS = [
  {
    id: 'instagram',
    nome: 'Instagram',
    objetivo: 'Brand awareness + comunidade',
    tipos: ['post', 'carrossel', 'reel', 'stories'],
    frequencia: '4–5x por semana',
    tom: 'Educativo, direto, prático',
    cor: '#E1306C',
    benchmarks: { engajamento: '3–6%', salvamento: '1–2%', alcance_medio: '500–2.000' },
  },
  {
    id: 'linkedin',
    nome: 'LinkedIn',
    objetivo: 'Autoridade + prospecção B2B',
    tipos: ['artigo', 'carrossel', 'post'],
    frequencia: '3x por semana',
    tom: 'Profissional, analítico, com dados',
    cor: '#0A66C2',
    benchmarks: { engajamento: '2–5%', cliques: '0,5–1,5%', impressoes: '500–5.000' },
  },
  {
    id: 'youtube',
    nome: 'YouTube',
    objetivo: 'SEO + educação profunda',
    tipos: ['video', 'shorts'],
    frequencia: '1x por semana',
    tom: 'Didático, detalhado, com exemplos reais',
    cor: '#FF0000',
    benchmarks: { retencao: '40–60%', ctr: '3–6%', visualizacoes_media: '200–1.000' },
  },
  {
    id: 'tiktok',
    nome: 'TikTok',
    objetivo: 'Alcance orgânico + viralização',
    tipos: ['video', 'shorts'],
    frequencia: '5x por semana',
    tom: 'Rápido, provocador, entretenimento educativo',
    cor: '#010101',
    benchmarks: { engajamento: '5–10%', views_media: '500–5.000', retencao: '50–70%' },
  },
  {
    id: 'blog',
    nome: 'Blog',
    objetivo: 'SEO orgânico + autoridade técnica',
    tipos: ['artigo'],
    frequencia: '2x por mês',
    tom: 'Técnico, aprofundado, com cases',
    cor: '#FFD000',
    benchmarks: { tempo_leitura: '3–5 min', taxa_leitura: '60–80%' },
  },
]

export default function CanaisPage({ refreshKey }) {
  const [conteudos, setConteudos] = useState([])
  const [loading, setLoading]     = useState(true)

  useEffect(() => { load() }, [refreshKey])

  async function load() {
    setLoading(true)
    const { data } = await supabase
      .from('conteudos')
      .select('canal, status, kpi_alcance, kpi_engajamento')
    setLoading(false)
    setConteudos(data ?? [])
  }

  const statsPorCanal = useMemo(() => {
    const stats = {}
    CANAIS.forEach(c => {
      const lista = conteudos.filter(x => x.canal === c.id)
      const postados = lista.filter(x => x.status === 'postado')
      stats[c.id] = {
        total:    lista.length,
        postados: postados.length,
        emAberto: lista.filter(x => x.status !== 'postado').length,
        alcance:  postados.reduce((s, x) => s + Number(x.kpi_alcance || 0), 0),
        engaj:    postados.reduce((s, x) => s + Number(x.kpi_engajamento || 0), 0),
      }
    })
    return stats
  }, [conteudos])

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-display font-bold text-base">Canais de Distribuição</h3>
        <p className="text-[12px] text-gray">Estratégia, benchmarks e performance acumulada por canal.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {CANAIS.map(canal => {
          const st = statsPorCanal[canal.id] ?? {}
          return (
            <div key={canal.id} className="card p-4 space-y-3">
              {/* Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CanalIcon canal={canal.id} size={24} />
                  <span className="font-display font-bold text-base">{canal.nome}</span>
                </div>
                <div className="flex gap-2 text-[11px]">
                  <span className="badge bg-surface-2 text-gray border border-border">{st.total ?? 0} total</span>
                  <span className="badge bg-green/15 text-green">{st.postados ?? 0} postados</span>
                </div>
              </div>

              {/* Objetivo */}
              <div>
                <div className="text-[10px] text-gray label-uppercase mb-0.5">Objetivo</div>
                <div className="text-[12px] text-white">{canal.objetivo}</div>
              </div>

              {/* Frequência + Tom */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-[10px] text-gray label-uppercase mb-0.5">Frequência</div>
                  <div className="text-[12px] text-white">{canal.frequencia}</div>
                </div>
                <div>
                  <div className="text-[10px] text-gray label-uppercase mb-0.5">Tom</div>
                  <div className="text-[12px] text-white line-clamp-2">{canal.tom}</div>
                </div>
              </div>

              {/* Formatos */}
              <div>
                <div className="text-[10px] text-gray label-uppercase mb-1">Formatos</div>
                <div className="flex flex-wrap gap-1">
                  {canal.tipos.map(t => (
                    <span key={t} className="badge bg-white/5 text-gray text-[10px] capitalize">{t}</span>
                  ))}
                </div>
              </div>

              {/* Benchmarks */}
              <div>
                <div className="text-[10px] text-gray label-uppercase mb-1">Benchmarks</div>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(canal.benchmarks).map(([k, v]) => (
                    <div key={k} className="bg-surface-2 rounded-input px-2 py-1">
                      <div className="text-[9px] text-gray capitalize">{k.replace(/_/g, ' ')}</div>
                      <div className="text-[11px] text-white font-medium">{v}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Performance acumulada */}
              {(st.postados ?? 0) > 0 && (
                <div className="pt-2 border-t border-border">
                  <div className="text-[10px] text-gray label-uppercase mb-1">Performance acumulada</div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-surface-2 rounded-input px-2 py-1">
                      <div className="text-[9px] text-gray">Alcance total</div>
                      <div className="text-[12px] text-white font-bold">{(st.alcance ?? 0).toLocaleString('pt-BR')}</div>
                    </div>
                    <div className="bg-surface-2 rounded-input px-2 py-1">
                      <div className="text-[9px] text-gray">Engajamento total</div>
                      <div className="text-[12px] text-white font-bold">{(st.engaj ?? 0).toLocaleString('pt-BR')}</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
