import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { removeOldOfflineSupport } from './removeOffline'

void removeOldOfflineSupport().catch(cause => {
  console.error('Could not remove previous offline support:', cause)
  const notice = document.createElement('p')
  notice.setAttribute('role', 'alert')
  notice.textContent = 'Could not remove old offline files. Reload the page or clear this site’s cache; saved games are not affected.'
  document.body.prepend(notice)
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
