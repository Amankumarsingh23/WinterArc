import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Route, Routes } from 'react-router-dom'
import '@fontsource-variable/dm-sans/wght.css'
import '@fontsource/fraunces/latin-400.css'
import './base.css'
import { GlobalCommands } from './atlas/GlobalCommands'

const Atlas = lazy(() => import('./atlas/Atlas'))
const WinterArc = lazy(() => import('./modules/winter-arc/WinterArc'))
const Library = lazy(() => import('./modules/library/Library'))
const Cinema = lazy(() => import('./modules/cinema/Cinema'))

if (!window.location.hash) {
  window.history.replaceState(window.history.state, '', '#/atlas')
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <GlobalCommands />
      <Suspense
        fallback={
          <p className="route-loading" role="status">
            Opening your workspace…
          </p>
        }
      >
        <Routes>
          <Route path="/atlas/library/*" element={<Library />} />
          <Route path="/atlas/cinema/*" element={<Cinema />} />
          <Route path="/atlas/*" element={<Atlas />} />
          <Route path="/*" element={<WinterArc />} />
        </Routes>
      </Suspense>
    </HashRouter>
  </StrictMode>,
)
