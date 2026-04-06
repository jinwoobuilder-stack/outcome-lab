import { useState, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2, RotateCcw, Info } from 'lucide-react'
import { useWorkshopStore, AgentType } from '@/store/workshopStore'
import { agentsAPI } from '@/api/agents'
import { SkeletonLoader } from '@/components/PageLoader'

export function AsIsToBeView() {
  const currentWorkshop = useWorkshopStore((state) => state.currentWorkshop)
  const artifact = useWorkshopStore((state) => state.artifacts.journey)
  const agentStatus = useWorkshopStore((state) => state.agents.journey.status)
  const setAgentStatus = useWorkshopStore((state) => state.setAgentStatus)
  const setArtifact = useWorkshopStore((state) => state.setArtifact)

  const [isEditing, setIsEditing] = useState(false)
  const [useKB, setUseKB] = useState(true)

  const { isLoading } = useQuery({
    queryKey: ['artifact', currentWorkshop?.id, 'journey'],
    queryFn: () =>
      currentWorkshop ? agentsAPI.getAgentResult(currentWorkshop.id, 'journey') : null,
    enabled: !!currentWorkshop,
  })

  const handleRegenerate = async () => {
    if (!currentWorkshop) return

    setAgentStatus('journey', 'running')
    try {
      const result = await agentsAPI.generateAsIsToBe({
        workshopId: currentWorkshop.id,
        painPoints: currentWorkshop.painPoints.map((p) => p.title),
        industry: currentWorkshop.industry,
        useKnowledgeBase: useKB,
      })
      setArtifact('journey', result)
      setAgentStatus('journey', 'complete')
    } catch (error) {
      setAgentStatus('journey', 'error', String(error))
    }
  }

  if (isLoading) {
    return <SkeletonLoader />
  }

  return (
    <div className="p-8 space-y-8">
      {/* Header */}
      <div className="space-y-4">
        <h1 className="font-serif text-4xl text-stone-100">As-Is vs To-Be Journey</h1>
        <p className="text-lg text-stone-400">
          Map the user's current experience against the desired target outcome.
        </p>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-4">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={useKB}
            onChange={(e) => setUseKB(e.target.checked)}
            className="w-4 h-4"
          />
          <span className="text-sm text-stone-300">Refine with Knowledge Base</span>
        </label>

        <button
          onClick={handleRegenerate}
          disabled={agentStatus === 'running'}
          className="btn-secondary flex items-center gap-2"
        >
          <RotateCcw className="w-4 h-4" />
          {agentStatus === 'running' ? 'Regenerating...' : 'Regenerate'}
        </button>
      </div>

      {/* Agent Status */}
      {agentStatus === 'running' && (
        <div className="p-4 rounded border border-amber-700 bg-amber-900 bg-opacity-20 flex gap-3">
          <Loader2 className="w-5 h-5 text-amber-500 animate-spin flex-shrink-0" />
          <div>
            <p className="font-medium text-amber-200">Journey Agent is working...</p>
            <p className="text-sm text-amber-300 mt-1">
              Analyzing pain points and synthesizing target experience
            </p>
          </div>
        </div>
      )}

      {/* Content */}
      {artifact ? (
        <div className="space-y-8">
          {/* As-Is Section */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* As-Is */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 pb-4 border-b-2 border-rose-500">
                <div className="w-3 h-3 rounded-full bg-rose-500" />
                <h2 className="font-serif text-2xl text-rose-400">Current State</h2>
              </div>

              <div className="space-y-4">
                <div className="panel space-y-3">
                  <h3 className="font-serif text-lg text-stone-100">User Journey</h3>
                  <p className="text-stone-300 whitespace-pre-wrap text-sm leading-relaxed">
                    {artifact.content.split('\n\n')[0] || 'As-Is journey mapping...'}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="panel text-center">
                    <p className="text-xs text-stone-500 mb-1">Satisfaction</p>
                    <p className="text-2xl font-serif text-red-500">42%</p>
                  </div>
                  <div className="panel text-center">
                    <p className="text-xs text-stone-500 mb-1">Friction Points</p>
                    <p className="text-2xl font-serif text-red-500">8</p>
                  </div>
                  <div className="panel text-center">
                    <p className="text-xs text-stone-500 mb-1">Churn Risk</p>
                    <p className="text-2xl font-serif text-red-500">High</p>
                  </div>
                </div>
              </div>
            </div>

            {/* To-Be */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 pb-4 border-b-2 border-emerald-500">
                <div className="w-3 h-3 rounded-full bg-emerald-500" />
                <h2 className="font-serif text-2xl text-emerald-400">Target Outcome</h2>
              </div>

              <div className="space-y-4">
                <div className="panel space-y-3">
                  <h3 className="font-serif text-lg text-stone-100">Desired Journey</h3>
                  <p className="text-stone-300 whitespace-pre-wrap text-sm leading-relaxed">
                    {artifact.content.split('\n\n')[1] || 'To-Be journey mapping...'}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="panel text-center">
                    <p className="text-xs text-stone-500 mb-1">Satisfaction</p>
                    <p className="text-2xl font-serif text-emerald-500">92%</p>
                  </div>
                  <div className="panel text-center">
                    <p className="text-xs text-stone-500 mb-1">Friction Points</p>
                    <p className="text-2xl font-serif text-emerald-500">1</p>
                  </div>
                  <div className="panel text-center">
                    <p className="text-xs text-stone-500 mb-1">Churn Risk</p>
                    <p className="text-2xl font-serif text-emerald-500">Low</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Evidence Chain */}
          <div className="panel space-y-4">
            <div className="flex items-center gap-2">
              <Info className="w-5 h-5 text-amber-500" />
              <h3 className="font-serif text-lg text-stone-100">Evidence Sources</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {currentWorkshop?.painPoints.slice(0, 3).map((point) => (
                <div key={point.id} className="p-3 rounded bg-stone-800 border border-stone-700">
                  <p className="text-xs font-semibold text-stone-400 mb-2">{point.title}</p>
                  <p className="text-xs text-stone-300 line-clamp-2">{point.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="p-8 rounded border border-dashed border-stone-700 text-center">
          <p className="text-stone-400 mb-3">No journey map generated yet</p>
          <button onClick={handleRegenerate} className="btn-primary">
            Generate Journey Map
          </button>
        </div>
      )}
    </div>
  )
}
