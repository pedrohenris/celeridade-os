/**
 * chartTheme.js — tema central dos gráficos (Chart.js) do Celeridade OS glass.
 *
 * Regras de cor:
 *  - Identidade: azul #2222FF, roxo #7C3CFF, azul-bebê #6FA8D4 (destaques criativos)
 *  - Semântica:  VERDE = dinheiro/receita · VERMELHO = urgente/saída · âmbar = atenção
 *  - Gráficos vivem dentro de cards de vidro → grid quase invisível, sem molduras.
 */

export const CHART = {
  azul: '#2222FF',
  roxo: '#7C3CFF',
  babyblue: '#6FA8D4',
  verde: '#0FA968',       // dinheiro entrando
  vermelho: '#E9385C',    // urgência / dinheiro saindo
  ambar: '#E08600',
  cinza: '#8A94AB',
  tinta: '#0F1B2D',
  grid: 'rgba(70, 100, 140, 0.10)',
  tick: '#44506A',
}

/* Paleta categórica (doughnut/pizza/barras multi-série) — identidade primeiro */
export const PALETA = [CHART.azul, CHART.roxo, CHART.babyblue, CHART.verde, CHART.ambar, CHART.vermelho, CHART.cinza]

/* Gradiente vertical pra barras/áreas — usar como backgroundColor scriptable:
   backgroundColor: (ctx) => gradienteBarra(ctx, CHART.verde) */
export function gradienteBarra(ctx, corHex, alphaTopo = 'E6', alphaBase = '66') {
  const { chart } = ctx
  const { ctx: c, chartArea } = chart
  if (!chartArea) return corHex
  const g = c.createLinearGradient(0, chartArea.bottom, 0, chartArea.top)
  g.addColorStop(0, corHex + alphaBase)
  g.addColorStop(1, corHex + alphaTopo)
  return g
}

/* Opções-base pra gráfico de barras (dentro de card de vidro) */
export function opcoesBarra({ fmt } = {}) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: 'rgba(15,27,45,0.92)',
        padding: 10,
        cornerRadius: 10,
        displayColors: false,
        ...(fmt ? { callbacks: { label: (c) => fmt(c.raw) } } : {}),
      },
    },
    scales: {
      y: {
        ticks: { color: CHART.tick, font: { size: 11, family: 'Poppins' }, ...(fmt ? { callback: (v) => fmt(v) } : {}) },
        grid: { color: CHART.grid, drawBorder: false },
        border: { display: false },
      },
      x: {
        ticks: { color: CHART.tick, font: { size: 11, family: 'Poppins' } },
        grid: { display: false },
        border: { display: false },
      },
    },
  }
}

/* Opções-base pra doughnut (sem moldura branca; respiro entre fatias) */
export function opcoesDoughnut({ posicaoLegenda = 'right' } = {}) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '70%',
    plugins: {
      legend: {
        position: posicaoLegenda,
        labels: { color: CHART.tinta, font: { size: 11, family: 'Poppins' }, usePointStyle: true, pointStyle: 'circle', boxWidth: 7, padding: 10 },
      },
      tooltip: { backgroundColor: 'rgba(15,27,45,0.92)', padding: 10, cornerRadius: 10 },
    },
  }
}

/* Estilo comum de dataset de barra */
export const BARRA = { borderRadius: 10, borderSkipped: false, maxBarThickness: 42 }

/* Estilo comum de dataset de doughnut */
export const DONUT = { borderWidth: 0, spacing: 3, hoverOffset: 6 }
