import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2, RotateCcw, Plus, ChevronDown } from 'lucide-react'
import { useWorkshopStore } from '@/store/workshopStore'
import { agentsAPI } from '@/api/agents'
import { SkeletonLoader } from '@/components/PageLoader'

interface ResearchCard {
  id: string
  type: 'competitive' | 'behavioral' | 'internal' | 'market'
  title: string
  content: string
  source?: string
}

export function ResearchView() {
  const currentWorkshop = useWorkshopStore((state) => state.currentWorkshop)
  const artifact = useWorkshopStore((state) => state.artifacts.research)
  const agentStatus = useWorkshopStore((state) => state.agents.research.status)
  const setAgentStatus = useWorkshopStore((state) => state.setAgentStatus)
  const setArtifact = useWorkshopStore((state) => state.setArtifact)

  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [useKB, setUseKB] = useState(true)

  const { isLoading } = useQuery({
    queryKey: ['artifact', currentWorkshop?.id, 'research'],
    queryFn: () =>
      currentWorkshop ? agentsAPI.getAgentResult(currentWorkshop.id, 'research') : null,
    enabled: !!currentWorkshop,
  })

  const handleRegenerate = async () => {
    if (!currentWorkshop) return

    setAgentStatus('research', 'running')
    try {
      const result = await agentsAPI.generateResearch({
        workshopId: currentWorkshop.id,
        painPoints: currentWorkshop.painPoints.map((p) => p.title),
        industry: currentWorkshop.industry,
        useKnowledgeBase: useKB,
      })
      setArtifact('research', result)
      setAgentStatus('research', 'complete')
    } catch (error) {
      setAgentStatus('research', 'error', String(error))
    }
  }

  if (isLoading) {
    return <SkeletonLoader />
  }

  const mockResearch: ResearchCard[] = [
    {
      id: '1',
      type: 'competitive',
      title: 'Competitor Analysis: Market Leaders',
      source: 'G2, Capterra, Industry Reports',
      content:
        'Top 5 competitors (Tableau, Looker, Power BI) command 60% market share. Key differentiators: ease of use, integration breadth, and pricing flexibility.',
    },
    {
      id: '2',
      type: 'behavioral',
      title: 'User Behavior Patterns',
      source: 'VoC Synthesis, Behavioral Data',
      content:
        'Power users spend 3+ hours/day in analytics tools. 40% of time spent creating custom reports. Mobile usage growing 25% YoY.',
    },
    {
      id: '3',
      type: 'market',
      title: 'Market Size & Growth',
      source: 'Gartner, IDC, Forrester',
      content:
        'Analytics market projected $20B by 2028. CAGR of 15% driven by AI/ML adoption and real-time data demands.',
    },
    {
      id: '4',
      type: 'internal',
      title: 'Internal Capabilities Assessment',
      source: 'Technical Audit, Team Feedback',
      content:
        'Current stack supports 1M+ events/day. Engineering team has expertise in distributed systems and real-time processing.',
    },
  ]

  const typeColors: Record<string, string> = {
    competitive: 'border-blue-500 bg-blue-900 bg-opacity-10',
    behavioral: 'border-violet-500 bg-violet-900 bg-opacity-10',
    market: 'border-emerald-500 bg-emerald-900 bg-opacity-10',
    internal: 'border-amber-500 bg-amber-900 bg-opacity-10',
  }

  const typeIcons: Record<string, string> = {
    competitive: '🎯',
    behavioral: '📊',
    market: '📈',
    internal: '🔧',
  }

  return (
    <div className="p-8 space-y-8">
      {/* Header */}
      <div className="space-y-4">
        <h1 className="font-serif text-4xl text-stone-100">Market & Competitive Research</h1>
        <p className="text-lg text-stone-400">
          Understand the competitive landscape and market dynamics.
        </p>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-4 flex-wrap">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={useKB}
            onChange={(e) => setUseKB(e.target.checked)}
            className="w-4 h-4"
          />
          <span className="text-sm text-stone-300">Pull from Knowledge Base</span>
        </label>

        <button
          onClick={handleRegenerate}
          disabled={agentStatus === 'running'}
          className="btn-secondary flex items-center gap-2"
        >
          <RotateCcw className="w-4 h-4" />
          {agentStatus === 'running' ? 'Analyzing...' : 'Regenerate'}
        </button>

        <button className="btn-secondary flex items-center gap-2">
          <Plus className="w-4 h-4" />
          Add Source
        </button>
      </div>

      {/* Agent Status */}
      {agentStatus === 'running' && (
        <div className="p-4 rounded border border-amber-700 bg-amber-900 bg-opacity-20 flex gap-3">
          <Loader2 className="w-5 h-5 text-amber-500 animate-spin flex-shrink-0" />
          <div>
            <p className="font-medium text-amber-200">Research Agent is gathering insights...</p>
            <p className="text-sm text-amber-300 mt-1">
              Analyzing competitors, market trends, and user behaviors
            </p>
          </div>
        </div>
      )}

      {/* Research Cards Grid */}
      {artifact ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {mockResearch.map((card) => (
            <div
              key={card.id}
              className={`card overflow-hidden border-l-4 transition-all ${typeColors[card.type]}`}
            >
              <button
                onClick={() => setExpandedId(expandedId === card.id ? null : card.id)}
                className="w-full p-6 text-left hover:bg-stone-800 hover:bg-opacity-50 transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="text-2xl">{typeIcons[card.type]}</span>
                      <h3 className="font-serif text-lg text-stone-100">{card.title}</h3>
                    </div>
                    {card.source && (
                      <p className="text-xs text-stone-500 mb-3">{card.source}</p>
                    )}
                    <p className="text-sm text-stone-300 line-clamp-2">{card.content}</p>
                  </div>
                  <ChevronDown
                    className={`w-5 h-5 text-stone-600 transition-transform flex-shrink-0 ${
                      expandedId === card.id ? 'rotate-180' : ''
                    }`}
                  />
                </div>
              </button>

              {expandedId === card.id && (
                <div className="border-t border-stone-700 px-6 py-4 bg-stone-800 bg-opacity-30">
                  <p className="text-sm text-stone-300 leading-relaxed">{card.content}</p>
                  <button className="mt-4 btn-secondary text-xs">
                    View Full Report
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="p-8 rounded border border-dashed border-stone-700 text-center">
          <p className="text-stone-400 mb-3">No research compiled yet</p>
          <button onClick={handleRegenerate} className="btn-primary">
            Generate Research
          </button>
        </div>
      )}
    </div>
  )
}
