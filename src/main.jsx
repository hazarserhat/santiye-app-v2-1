import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { registerSW } from 'virtual:pwa-register'

// Yeni sürüm yüklendikten sonra eski önbellekteki sekmede dinamik chunk yüklenemezse sayfayı bir kez yenile
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault()
  const anahtar = 'santiye_chunk_yenilendi'
  const son = Number(sessionStorage.getItem(anahtar) || 0)
  if (Date.now() - son > 10000) {
    sessionStorage.setItem(anahtar, String(Date.now()))
    window.location.reload()
  }
})

const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    updateSW(true)
  },
  onRegisteredSW(_swUrl, r) {
    if (!r) return
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        r.update().catch(() => {})
      }
    })
  }
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
