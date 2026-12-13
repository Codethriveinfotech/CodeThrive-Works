import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// Automatically recover seamlessly if a Vercel deploy replaces older JS/CSS chunk hashes mid-session
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    try {
      const last = Number(sessionStorage.getItem('cti_chunk_retry') || 0);
      if (Date.now() - last > 10000) {
        sessionStorage.setItem('cti_chunk_retry', String(Date.now()));
        event.preventDefault();
        const url = new URL(window.location.href);
        url.searchParams.set('v', String(Date.now()));
        window.location.replace(url.toString());
      }
    } catch {}
  });
}

// Performance: Pre-warm backend API in background so cold starts are eliminated
if (typeof window !== 'undefined' && window.location.hostname !== 'localhost') {
  setTimeout(() => {
    fetch('https://codethrive-backend.onrender.com/', { mode: 'no-cors', priority: 'low' }).catch(() => {});
  }, 50);
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
