import { useEffect, Suspense, lazy } from 'react'
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom'
import { QueryClientProvider, QueryClient } from '@tanstack/react-query'
import { loadConfig } from '@/config'
import { useConfigStore } from '@/store/configStore'
import { useAuthStore } from '@/store/authStore'
import { PageLoader } from '@/components/PageLoader'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import { Layout } from '@/components/Layout'

// Lazy load pages
const LoginPage = lazy(() => import('@/pages/Login').then((m) => ({ default: m.LoginPage })))
const DashboardPage = lazy(() =>
  import('@/pages/Dashboard').then((m) => ({ default: m.DashboardPage })),
)
const WorkshopPage = lazy(() =>
  import('@/pages/Workshop').then((m) => ({ default: m.WorkshopPage })),
)
const AsIsToBeView = lazy(() =>
  import('@/pages/AsIsToBe').then((m) => ({ default: m.AsIsToBeView })),
)
const PersonaView = lazy(() =>
  import('@/pages/Persona').then((m) => ({ default: m.PersonaView })),
)
const PRDView = lazy(() => import('@/pages/PRD').then((m) => ({ default: m.PRDView })))
const ResearchView = lazy(() =>
  import('@/pages/Research').then((m) => ({ default: m.ResearchView })),
)
const PRFAQView = lazy(() => import('@/pages/PRFAQ').then((m) => ({ default: m.PRFAQView })))
const MVPView = lazy(() => import('@/pages/MVP').then((m) => ({ default: m.MVPView })))

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 10, // 10 minutes
    },
  },
})

function AppContent() {
  const setConfig = useConfigStore((state) => state.setConfig)
  const setUser = useAuthStore((state) => state.setUser)

  useEffect(() => {
    const initialize = async () => {
      try {
        const config = await loadConfig()
        setConfig(config)

        // Check for existing session
        const token = useAuthStore.getState().token
        const user = useAuthStore.getState().user
        if (token && user) {
          setUser(user)
        }
      } catch (error) {
        console.error('Failed to initialize app:', error)
      }
    }

    initialize()
  }, [setConfig, setUser])

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Public Routes */}
        <Route path="/login" element={<LoginPage />} />

        {/* Protected Routes */}
        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardPage />} />

          {/* Workshop Routes */}
          <Route path="workshop/:id" element={<WorkshopPage />}>
            <Route path="asis-tobe" element={<AsIsToBeView />} />
            <Route path="persona" element={<PersonaView />} />
            <Route path="prd" element={<PRDView />} />
            <Route path="research" element={<ResearchView />} />
            <Route path="prfaq" element={<PRFAQView />} />
            <Route path="mvp" element={<MVPView />} />
          </Route>
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <AppContent />
      </Router>
    </QueryClientProvider>
  )
}
