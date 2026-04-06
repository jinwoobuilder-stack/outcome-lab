import { useParams, useNavigate, useLocation, Outlet } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { workshopsAPI } from '@/api/workshops'
import { useWorkshopStore } from '@/store/workshopStore'
import { SkeletonLoader } from '@/components/PageLoader'
import { cn } from '@/lib/utils'

const tabs = [
  { id: 'asis-tobe', label: 'As-Is/To-Be', number: '01' },
  { id: 'persona', label: 'Persona', number: '02' },
  { id: 'prd', label: 'PRD', number: '03' },
  { id: 'research', label: 'Research', number: '04' },
  { id: 'prfaq', label: 'PR-FAQ', number: '05' },
  { id: 'mvp', label: 'MVP', number: '06' },
]

export function WorkshopPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const setCurrentWorkshop = useWorkshopStore((state) => state.setCurrentWorkshop)

  const { data: workshop, isLoading, error } = useQuery({
    queryKey: ['workshop', id],
    queryFn: () => workshopsAPI.getWorkshop(id!),
    enabled: !!id,
  })

  useEffect(() => {
    if (workshop) {
      setCurrentWorkshop(workshop)
    }
  }, [workshop, setCurrentWorkshop])

  const currentTabId = location.pathname.split('/').pop()
  const activeTab = tabs.find((t) => t.id === currentTabId) || tabs[0]

  if (isLoading) {
    return <SkeletonLoader />
  }

  if (error || !workshop) {
    return (
      <div className="p-8">
        <div className="p-6 rounded border border-red-700 bg-red-900 bg-opacity-20">
          <p className="text-red-200">Failed to load workshop</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col">
      {/* Hero Section */}
      <div className="px-8 py-8 border-b border-stone-800 bg-stone-900 bg-opacity-50">
        <h2 className="font-serif text-4xl text-stone-100 mb-3">{workshop.name}</h2>
        <p className="text-stone-400 text-lg mb-4">
          {workshop.industry} • {workshop.painPoints.length} pain points identified
        </p>
        <p className="text-amber-400 font-medium italic">
          From customer pain to shippable MVP.
        </p>
      </div>

      {/* Tabs */}
      <div className="border-b border-stone-800 bg-stone-900 bg-opacity-30">
        <div className="px-8 flex gap-1 overflow-x-auto scrollbar-hide">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => navigate(tab.id)}
              className={cn(
                'px-6 py-4 border-b-2 transition-all whitespace-nowrap font-medium text-sm',
                activeTab.id === tab.id
                  ? 'border-amber-500 text-amber-400'
                  : 'border-transparent text-stone-500 hover:text-stone-300',
              )}
            >
              <span className="text-xs text-stone-600 mr-2">{tab.number}</span>
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content Area with Outlet */}
      <div className="flex-1 overflow-y-auto">
        <Outlet />
      </div>
    </div>
  )
}
