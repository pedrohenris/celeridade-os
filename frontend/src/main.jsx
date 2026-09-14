import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import { AuthProvider } from './hooks/useAuth.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import { ligarCapturaGlobal } from './lib/reportarErro'
import './index.css'

// Excalidraw: self-hospeda as fontes (public/excalidraw-assets/fonts). Sem isso ele
// só tenta o CDN esm.sh e, quando falha (CSP/rede), TODA fonte cai num serif de fallback.
if (typeof window !== 'undefined') window.EXCALIDRAW_ASSET_PATH = '/excalidraw-assets/'

// Erro que ninguém vê não existe. Ligado antes do render de propósito: falha no
// próprio boot também precisa ser gravada.
ligarCapturaGlobal()

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
)

// PWA — registra o service worker (instalável + offline básico)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* falha silenciosa — app funciona normalmente sem SW */
    })
  })
}
