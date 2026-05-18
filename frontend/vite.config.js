import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Configuração do Vite — build estático para Hostinger
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
  server: {
    port: 5173,
    strictPort: true,  // falha se 5173 estiver ocupada (evita fallback para 5174)
  },
})
