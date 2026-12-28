import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/press-start-2p/latin-400.css'
import '@fontsource/press-start-2p/latin-ext-400.css'
import './index.css'
import App from './App.tsx'
import { removeOldOfflineSupport } from './removeOffline'

void removeOldOfflineSupport().catch(cause => {
  console.error('Could not remove previous offline support:', cause)
  const notice = document.createElement('p')
  notice.setAttribute('role', 'alert')
  notice.textContent = 'Could not remove old offline files. Reload the page or clear this site’s cache.'
  document.body.prepend(notice)
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
