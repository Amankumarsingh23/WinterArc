import { lazy, StrictMode, Suspense, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Route, Routes } from 'react-router-dom'
import '@fontsource-variable/dm-sans/wght.css'
import '@fontsource/fraunces/latin-400.css'
import './base.css'
import { GlobalCommands } from './atlas/GlobalCommands'
import { GlobalCapture } from './atlas/GlobalCapture'
import {
  isUpgradeBlocked,
  subscribeToUpgradeStatus,
} from './core/upgrade-status'

const Admin = lazy(() => import('./modules/admin/Admin'))
const Circle = lazy(() => import('./modules/circle/Circle'))
const Career=lazy(()=>import('./modules/career/Career'))
const Money = lazy(() => import('./modules/money/Money'))
const Playground = lazy(() => import('./modules/playground/Playground'))
const Explorer = lazy(() => import('./modules/explorer/Explorer'))
const Studio = lazy(() => import('./modules/studio/Studio'))
const Atlas = lazy(() => import('./atlas/Atlas'))
const WinterArc = lazy(() => import('./modules/winter-arc/WinterArc'))
const Library = lazy(() => import('./modules/library/Library'))
const Cinema = lazy(() => import('./modules/cinema/Cinema'))
const MemoryLane = lazy(() => import('./modules/memories/MemoryLane'))
const Arcs = lazy(() => import('./modules/arcs/Arcs'))
const Life = lazy(() => import('./modules/life/Life'))
const Dreams = lazy(() => import('./modules/dreams/Dreams'))
const LifeCalendar = lazy(() => import('./modules/calendar/Calendar'))
const Brain = lazy(() => import('./modules/brain/Brain'))
const Press = lazy(() => import('./modules/press/Press'))
const Workshop = lazy(() => import('./modules/dsa/Workshop'))
const TimeCapsule = lazy(() => import('./modules/time-capsule/TimeCapsule'))
const SkillUniverse = lazy(() => import('./modules/skills/SkillUniverse'))
const Vitality = lazy(() => import('./modules/vitality/Vitality'))
const Discover = lazy(() => import('./modules/discover/Discover'))
const ResearchDesk = lazy(() => import('./modules/evidence/ResearchDesk'))
const Keepsakes = lazy(() => import('./modules/keepsakes/Keepsakes'))
const LifeWrapped = lazy(() => import('./modules/wrapped/LifeWrapped'))
const Capture = lazy(() => import('./modules/capture/Capture'))

function UpgradeNotice() {
  const blocked = useSyncExternalStore(
    subscribeToUpgradeStatus,
    isUpgradeBlocked,
  )
  return (
    blocked && (
      <div className="upgrade-notice" role="alert">
        <strong>Atlas is waiting to update your workspace.</strong> Save any
        open edits, then close other Winter Arc or Atlas tabs and installed app
        windows. Keep this tab open so the update can continue. Leave browser
        storage intact.
      </div>
    )
  )
}

if (!window.location.hash) {
  window.history.replaceState(window.history.state, '', '#/atlas')
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <UpgradeNotice />
      <GlobalCommands />
      <GlobalCapture />
      <Suspense
        fallback={
          <p className="route-loading" role="status">
            Opening your workspace…
          </p>
        }
      >
        <Routes>
          <Route path="/atlas/admin/*" element={<Admin />} />
          <Route path="/atlas/circle/*" element={<Circle />} />
          <Route path="/atlas/career/*" element={<Career/>}/>
          <Route path="/atlas/money/*" element={<Money />} />
          <Route path="/atlas/playground/*" element={<Playground />} />
          <Route path="/atlas/explorer/*" element={<Explorer />} />
          <Route path="/settings/studio" element={<Studio />} />
          <Route path="/atlas/library/*" element={<Library />} />
          <Route path="/atlas/cinema/*" element={<Cinema />} />
          <Route path="/atlas/memories/*" element={<MemoryLane />} />
          <Route path="/atlas/arcs/*" element={<Arcs />} />
          <Route path="/atlas/chapters/*" element={<Life />} />
          <Route path="/atlas/before-30/*" element={<Dreams />} />
          <Route path="/atlas/calendar/*" element={<LifeCalendar />} />
          <Route path="/atlas/second-brain/*" element={<Brain />} />
          <Route path="/atlas/press/*" element={<Press />} />
          <Route path="/atlas/dsa/*" element={<Workshop />} />
          <Route path="/atlas/time-capsule/*" element={<TimeCapsule />} />
          <Route path="/atlas/skills/*" element={<SkillUniverse />} />
          <Route path="/atlas/vitality/*" element={<Vitality />} />
          <Route path="/atlas/discover/*" element={<Discover />} />
          <Route path="/atlas/research/*" element={<ResearchDesk />} />
          <Route path="/atlas/keepsakes/*" element={<Keepsakes />} />
          <Route path="/atlas/wrapped/*" element={<LifeWrapped />} />
          <Route path="/atlas/capture/*" element={<Capture />} />
          <Route path="/atlas/*" element={<Atlas />} />
          <Route path="/*" element={<WinterArc />} />
        </Routes>
      </Suspense>
    </HashRouter>
  </StrictMode>,
)
