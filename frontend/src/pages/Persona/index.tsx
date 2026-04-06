import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2, RotateCcw, Plus } from 'lucide-react'
import { useWorkshopStore } from '@/store/workshopStore'
import { agentsAPI } from '@/api/agents'
import { SkeletonLoader } from '@/components/PageLoader'

interface Persona {
  id: string
  name: string
  role: string
  age: number
  weight: number
  traits: string[]
  behaviors: string[]
  goals: string[]
  painPoints: string[]
  avatar?: string
}

export function PersonaView() {
  const currentWorkshop = useWorkshopStore((state) => state.currentWorkshop)
  const artifact = useWorkshopStore((state) => state.artifacts.persona)
  const agentStatus = useWorkshopStore((state) => state.agents.persona.status)
  const setAgentStatus = useWorkshopStore((state) => state.setAgentStatus)
  const setArtifact = useWorkshopStore((state) => state.setArtifact)

  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [useKB, setUseKB] = useState(true)

  const { isLoading } = useQuery({
    queryKey: ['artifact', currentWorkshop?.id, 'persona'],
    queryFn: () =>
      currentWorkshop ? agentsAPI.getAgentResult(currentWorkshop.id, 'persona') : null,
    enabled: !!currentWorkshop,
  })

  const handleRegenerate = async () => {
    if (!currentWorkshop) return

    setAgentStatus('persona', 'running')
    try {
      const result = await agentsAPI.generatePersonas({
        workshopId: currentWorkshop.id,
        painPoints: currentWorkshop.painPoints.map((p) => p.title),
        industry: currentWorkshop.industry,
        useKnowledgeBase: useKB,
      })
      setArtifact('persona', result)
      setAgentStatus('persona', 'complete')
    } catch (error) {
      setAgentStatus('persona', 'error', String(error))
    }
  }

  if (isLoading) {
    return <SkeletonLoader />
  }

  // Mock personas for demo
  const mockPersonas: Persona[] = [
    {
      id: '1',
      name: 'Sarah Chen',
      role: 'Product Manager',
      age: 32,
      weight: 35,
      traits: ['Detail-oriented', 'Goal-driven', 'Collaborative'],
      behaviors: ['Reviews analytics daily', 'Attends 12+ meetings/week', 'Plans sprints weekly'],
      goals: ['Deliver on roadmap', 'Improve team velocity', 'Reduce technical debt'],
      painPoints: ['Scattered data sources', 'Manual reporting', 'Slow decision cycles'],
    },
    {
      id: '2',
      name: 'Marcus Johnson',
      role: 'Engineering Lead',
      age: 38,
      weight: 40,
      traits: ['Technical', 'Pragmatic', 'Quality-focused'],
      behaviors: ['Code reviews daily', 'Mentors junior developers', 'Debugs production issues'],
      goals: ['Build scalable systems', 'Mentor team', 'Improve code quality'],
      painPoints: ['Manual deployment process', 'Frequent firefighting', 'Tech debt'],
    },
    {
      id: '3',
      name: 'Jamie Lee',
      role: 'Customer Success Manager',
      age: 28,
      weight: 25,
      traits: ['Empathetic', 'Proactive', 'Customer-centric'],
      behaviors: ['Daily customer calls', 'Shares feedback', 'Solves edge cases'],
      goals: ['Increase NPS', 'Reduce churn', 'Expand accounts'],
      painPoints: ['Poor product visibility', 'Slow support', 'Feature gaps'],
    },
  ]

  return (
    <div className="p-8 space-y-8">
      {/* Header */}
      <div className="space-y-4">
        <h1 className="font-serif text-4xl text-stone-100">User Personas</h1>
        <p className="text-lg text-stone-400">
          Meet the key user segments powering your solution.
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
          <span className="text-sm text-stone-300">Use industry benchmarks</span>
        </label>

        <button
          onClick={handleRegenerate}
          disabled={agentStatus === 'running'}
          className="btn-secondary flex items-center gap-2"
        >
          <RotateCcw className="w-4 h-4" />
          {agentStatus === 'running' ? 'Generating...' : 'Regenerate'}
        </button>
      </div>

      {/* Agent Status */}
      {agentStatus === 'running' && (
        <div className="p-4 rounded border border-amber-700 bg-amber-900 bg-opacity-20 flex gap-3">
          <Loader2 className="w-5 h-5 text-amber-500 animate-spin flex-shrink-0" />
          <div>
            <p className="font-medium text-amber-200">Persona Agent is synthesizing archetypes...</p>
            <p className="text-sm text-amber-300 mt-1">
              Clustering user behaviors and preferences
            </p>
          </div>
        </div>
      )}

      {/* Personas Grid */}
      {artifact ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {mockPersonas.map((persona) => (
            <div key={persona.id} className="card overflow-hidden">
              <div className="bg-gradient-to-b from-amber-900 to-stone-800 p-6 text-center">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-stone-700 flex items-center justify-center">
                  <span className="text-2xl font-serif text-amber-400">
                    {persona.name[0]}
                  </span>
                </div>
                <h3 className="font-serif text-lg text-stone-100">{persona.name}</h3>
                <p className="text-sm text-stone-400 mt-1">{persona.role}</p>
              </div>

              <div className="p-6 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-2 bg-stone-800 rounded text-center">
                    <p className="text-xs text-stone-500">Age</p>
                    <p className="font-serif text-lg text-stone-100">{persona.age}</p>
                  </div>
                  <div className="p-2 bg-stone-800 rounded text-center">
                    <p className="text-xs text-stone-500">Weight</p>
                    <p className="font-serif text-lg text-amber-500">{persona.weight}%</p>
                  </div>
                </div>

                <button
                  onClick={() =>
                    setExpandedId(expandedId === persona.id ? null : persona.id)
                  }
                  className="w-full py-2 px-4 rounded border border-stone-700 hover:border-amber-500 transition-colors text-sm text-stone-300"
                >
                  {expandedId === persona.id ? 'Hide Details' : 'View Details'}
                </button>

                {expandedId === persona.id && (
                  <div className="space-y-3 pt-4 border-t border-stone-700">
                    <div>
                      <p className="text-xs font-semibold text-stone-400 mb-2">Traits</p>
                      <div className="flex flex-wrap gap-1">
                        {persona.traits.map((trait) => (
                          <span
                            key={trait}
                            className="text-xs bg-stone-700 text-stone-300 px-2 py-1 rounded"
                          >
                            {trait}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-stone-400 mb-2">Goals</p>
                      <ul className="space-y-1">
                        {persona.goals.map((goal) => (
                          <li key={goal} className="text-xs text-stone-300">
                            • {goal}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-stone-400 mb-2">Pain Points</p>
                      <ul className="space-y-1">
                        {persona.painPoints.map((pain) => (
                          <li key={pain} className="text-xs text-red-300">
                            • {pain}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="p-8 rounded border border-dashed border-stone-700 text-center">
          <p className="text-stone-400 mb-3">No personas generated yet</p>
          <button onClick={handleRegenerate} className="btn-primary">
            Generate Personas
          </button>
        </div>
      )}
    </div>
  )
}
