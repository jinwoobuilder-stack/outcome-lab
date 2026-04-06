import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Plus, Calendar, Zap } from 'lucide-react'
import { workshopsAPI } from '@/api/workshops'
import { SkeletonLoader } from '@/components/PageLoader'
import { formatDate } from '@/lib/utils'
import { useState } from 'react'

export function DashboardPage() {
  const navigate = useNavigate()
  const [newWorkshopName, setNewWorkshopName] = useState('')
  const [newWorkshopIndustry, setNewWorkshopIndustry] = useState('')
  const [showNewForm, setShowNewForm] = useState(false)
  const [isCreating, setIsCreating] = useState(false)

  const { data: workshops, isLoading, error } = useQuery({
    queryKey: ['workshops'],
    queryFn: () => workshopsAPI.listWorkshops(),
  })

  const handleCreateWorkshop = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newWorkshopName || !newWorkshopIndustry) return

    setIsCreating(true)
    try {
      const workshop = await workshopsAPI.createWorkshop({
        name: newWorkshopName,
        industry: newWorkshopIndustry,
      })
      navigate(`/workshop/${workshop.id}`)
    } catch (err) {
      console.error('Failed to create workshop:', err)
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <div className="p-8 space-y-8">
      {/* Hero Section */}
      <div className="space-y-4">
        <h1 className="font-serif text-5xl text-stone-100">
          From customer pain to shippable MVP.
        </h1>
        <p className="text-lg text-stone-400 max-w-2xl">
          Outcome.Lab synthesizes voice-of-customer insights into product requirements and working
          code—powered by an agentic mesh of specialized AI sub-agents.
        </p>
      </div>

      {/* Create Workshop Section */}
      <div>
        {!showNewForm ? (
          <button
            onClick={() => setShowNewForm(true)}
            className="w-full p-8 rounded border-2 border-dashed border-stone-700 hover:border-amber-500 transition-colors flex items-center justify-center gap-3 group"
          >
            <Plus className="w-8 h-8 text-stone-500 group-hover:text-amber-500 transition-colors" />
            <div className="text-left">
              <p className="font-medium text-stone-100">Create New Workshop</p>
              <p className="text-sm text-stone-500">Start a new business discovery workshop</p>
            </div>
          </button>
        ) : (
          <div className="panel space-y-4">
            <h2 className="font-serif text-2xl text-stone-100">New Workshop</h2>
            <form onSubmit={handleCreateWorkshop} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-stone-300 mb-2">
                  Workshop Name
                </label>
                <input
                  type="text"
                  value={newWorkshopName}
                  onChange={(e) => setNewWorkshopName(e.target.value)}
                  placeholder="e.g., Customer Portal Redesign"
                  className="input-field"
                  disabled={isCreating}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-stone-300 mb-2">
                  Industry
                </label>
                <input
                  type="text"
                  value={newWorkshopIndustry}
                  onChange={(e) => setNewWorkshopIndustry(e.target.value)}
                  placeholder="e.g., SaaS, FinTech, HealthTech"
                  className="input-field"
                  disabled={isCreating}
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={!newWorkshopName || !newWorkshopIndustry || isCreating}
                  className="btn-primary"
                >
                  {isCreating ? 'Creating...' : 'Create Workshop'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewForm(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Workshops List */}
      <div className="space-y-4">
        <h2 className="font-serif text-2xl text-stone-100">Recent Workshops</h2>

        {isLoading ? (
          <SkeletonLoader />
        ) : error ? (
          <div className="p-6 rounded border border-red-700 bg-red-900 bg-opacity-20">
            <p className="text-red-200">Failed to load workshops</p>
          </div>
        ) : !workshops || workshops.length === 0 ? (
          <div className="p-8 rounded border border-dashed border-stone-700 text-center">
            <Zap className="w-12 h-12 mx-auto text-stone-600 mb-3" />
            <p className="text-stone-400">No workshops yet. Create one to get started.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {workshops.map((workshop) => (
              <button
                key={workshop.id}
                onClick={() => navigate(`/workshop/${workshop.id}`)}
                className="card-hover p-6 text-left space-y-4 group"
              >
                <div>
                  <h3 className="font-serif text-lg text-stone-100 group-hover:text-amber-400 transition-colors">
                    {workshop.name}
                  </h3>
                  <p className="text-sm text-stone-500 mt-1">{workshop.industry}</p>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-2 rounded bg-stone-900">
                    <p className="text-stone-500 mb-1">Pain Points</p>
                    <p className="font-medium text-amber-500">
                      {workshop.painPoints.length}
                    </p>
                  </div>
                  <div className="p-2 rounded bg-stone-900">
                    <p className="text-stone-500 mb-1">Last Updated</p>
                    <p className="font-medium text-stone-300">
                      {formatDate(workshop.updatedAt, 'short')}
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-stone-700 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-stone-600" />
                  <p className="text-xs text-stone-500">
                    Created {formatDate(workshop.createdAt, 'short')}
                  </p>
                </div>

                <div className="flex gap-1 flex-wrap">
                  <span
                    className={`text-xs px-2 py-1 rounded capitalize ${
                      workshop.status === 'complete'
                        ? 'bg-emerald-900 text-emerald-200'
                        : workshop.status === 'in-progress'
                          ? 'bg-amber-900 text-amber-200'
                          : 'bg-stone-700 text-stone-400'
                    }`}
                  >
                    {workshop.status}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
