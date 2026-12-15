import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import PWAUpdatePrompt from './components/pwa/PWAUpdatePrompt'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from './context/ThemeContext'
import './index.css'

const queryClient = new QueryClient()

// Auto-recover once if a stale browser tab requests a replaced Vite chunk after deploy.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault()
  const key = 'cenvora_chunk_reload_at'
  const last = Number(sessionStorage.getItem(key) || 0)
  if (Date.now() - last > 10000) {
    sessionStorage.setItem(key, String(Date.now()))
    window.location.reload()
  }
})

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <App />
        <PWAUpdatePrompt />
      </ThemeProvider>
    </QueryClientProvider>
  </React.StrictMode>
)
