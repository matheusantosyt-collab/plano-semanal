import { installWebApi } from './webApi'
import '@fontsource-variable/fraunces'
import '@fontsource-variable/figtree'
import './styles/tokens.css'
import './styles/app.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { blockStrayDrops } from './state/blockStrayDrops'

installWebApi()
blockStrayDrops()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
)
