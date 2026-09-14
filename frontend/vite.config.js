import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Configuração do Vite — build estático para Hostinger
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    // Separa as dependências que quase nunca mudam num chunk próprio: o navegador
    // reaproveita o cache entre deploys em vez de rebaixar tudo a cada release.
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-supabase': ['@supabase/supabase-js'],
        },
      },
    },
    chunkSizeWarningLimit: 900,
  },
  // O app usa `react-dom/client` (main.jsx) e `react-dom` puro (createPortal, no
  // Dropdown). Sem declarar os dois aqui, o Vite pré-empacota cada especificador
  // num bundle próprio — e o app passa a rodar com DUAS cópias do React. O erro
  // que aparece é "Cannot read properties of null (reading 'useState')", que não
  // tem nada a ver com o componente que ele acusa.
  optimizeDeps: {
    // O app carrega quase toda rota com lazy(). Por padrão o Vite só varre o
    // index.html, então cada dependência que mora atrás de um import() só é
    // descoberta quando a rota abre — e aí ele REOTIMIZA no meio da sessão.
    // A página fica com módulos de antes e de depois, ou seja, DUAS cópias do
    // React, e quebra com "Cannot read properties of null (reading 'useState')"
    // acusando um componente que não tem nada a ver. Varrer os fontes na subida
    // resolve na origem: nada novo aparece depois.
    entries: ['index.html', 'src/**/*.jsx'],
    include: ['react', 'react-dom', 'react-dom/client', 'react-router-dom'],
  },
  server: {
    port: 5173,
    strictPort: true,  // falha se 5173 estiver ocupada (evita fallback para 5174)
  },
})
