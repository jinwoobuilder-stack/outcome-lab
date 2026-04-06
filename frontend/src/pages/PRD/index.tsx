import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2, RotateCcw, Download, Edit2, Check, X } from 'lucide-react'
import { useWorkshopStore } from '@/store/workshopStore'
import { agentsAPI } from '@/api/agents'
import { SkeletonLoader } from '@/components/PageLoader'

export function PRDView() {
  const currentWorkshop = useWorkshopStore((state) => state.currentWorkshop)
  const artifact = useWorkshopStore((state) => state.artifacts.prd)
  const agentStatus = useWorkshopStore((state) => state.agents.prd.status)
  const setAgentStatus = useWorkshopStore((state) => state.setAgentStatus)
  const setArtifact = useWorkshopStore((state) => state.setArtifact)

  const [editingSection, setEditingSection] = useState<string | null>(null)
  const [editValue, setEditValue] = useState('')
  const [useKB, setUseKB] = useState(true)

  const { isLoading } = useQuery({
    queryKey: ['artifact', currentWorkshop?.id, 'prd'],
    queryFn: () =>
      currentWorkshop ? agentsAPI.getAgentResult(currentWorkshop.id, 'prd') : null,
    enabled: !!currentWorkshop,
  })

  const handleRegenerate = async () => {
    if (!currentWorkshop) return

    setAgentStatus('prd', 'running')
    try {
      const result = await agentsAPI.generatePRD({
        workshopId: currentWorkshop.id,
        painPoints: currentWorkshop.painPoints.map((p) => p.title),
        industry: currentWorkshop.industry,
        useKnowledgeBase: useKB,
      })
      setArtifact('prd', result)
      setAgentStatus('prd', 'complete')
    } catch (error) {
      setAgentStatus('prd', 'error', String(error))
    }
  }

  const handleEditSection = (section: string) => {
    setEditingSection(section)
    setEditValue('')
  }

  const handleSaveEdit = () => {
    if (artifact) {
      const updated = { ...artifact }
      setArtifact('prd', updated)
      setEditingSection(null)
    }
  }

  if (isLoading) {
    return <SkeletonLoader />
  }

  const sections = [
    { id: 'problem', label: 'Problem', color: 'border-rose-500' },
    { id: 'outcome', label: 'Target Outcome', color: 'border-emerald-500' },
    { id: 'metrics', label: 'Success Metrics', color: 'border-amber-500' },
    { id: 'must-have', label: 'Must-Have', color: 'border-blue-500' },
    { id: 'nice-to-have', label: 'Nice-to-Have', color: 'border-violet-500' },
    { id: 'out-of-scope', label: 'Out of Scope', color: 'border-stone-500' },
  ]

  return (
    <div className="p-8 space-y-8">
      {/* Header */}
      <div className="space-y-4">
        <h1 className="font-serif text-4xl text-stone-100">Product Requirements Document</h1>
        <p className="text-lg text-stone-400">Define the product vision and requirements.</p>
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
          <span className="text-sm text-stone-300">Reference industry standards</span>
        </label>

        <button
          onClick={handleRegenerate}
          disabled={agentStatus === 'running'}
          className="btn-secondary flex items-center gap-2"
        >
          <RotateCcw className="w-4 h-4" />
          {agentStatus === 'running' ? 'Generating...' : 'Regenerate'}
        </button>

        <button className="btn-secondary flex items-center gap-2">
          <Download className="w-4 h-4" />
          Export as DOCX
        </button>
      </div>

      {/* Agent Status */}
      {agentStatus === 'running' && (
        <div className="p-4 rounded border border-amber-700 bg-amber-900 bg-opacity-20 flex gap-3">
          <Loader2 className="w-5 h-5 text-amber-500 animate-spin flex-shrink-0" />
          <div>
            <p className="font-medium text-amber-200">PRD Agent is drafting requirements...</p>
            <p className="text-sm text-amber-300 mt-1">
              Structuring problem statement, success criteria, and feature sets
            </p>
          </div>
        </div>
      )}

      {/* PRD Content */}
      {artifact ? (
        <div className="space-y-6">
          {sections.map((section) => (
            <div
              key={section.id}
              className={`panel border-l-4 ${section.color} space-y-3`}
            >
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-2xl text-stone-100">{section.label}</h2>
                {editingSection !== section.id && (
                  <button
                    onClick={() => handleEditSection(section.id)}
                    className="p-2 hover:bg-stone-700 rounded transition-colors"
                  >
                    <Edit2 className="w-4 h-4 text-stone-400 hover:text-stone-200" />
                  </button>
                )}
              </div>

              {editingSection === section.id ? (
                <div className="space-y-3">
                  <textarea
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    className="textarea-field"
                    rows={4}
                    placeholder="Edit content..."
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={handleSaveEdit}
                      className="btn-primary flex items-center gap-2"
                    >
                      <Check className="w-4 h-4" />
                      Save
                    </button>
                    <button
                      onClick={() => setEditingSection(null)}
                      className="btn-secondary flex items-center gap-2"
                    >
                      <X className="w-4 h-4" />
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="prose-dark text-sm text-stone-300 leading-relaxed">
                  <p>
                    {section.id === 'problem' &&
                      'Users struggle with scattered data sources and manual reporting, creating decision friction and delayed insights.'}
                    {section.id === 'outcome' &&
                      'Enable data-driven decisions with unified analytics and real-time dashboards, reducing decision cycles from days to minutes.'}
                    {section.id === 'metrics' &&
                      'Increase decision velocity by 5x. Reduce manual reporting time by 80%. Achieve 90% dashboard adoption within 6 months.'}
                    {section.id === 'must-have' &&
                      'Real-time data ingestion, unified analytics dashboard, role-based access control, mobile responsiveness.'}
                    {section.id === 'nice-to-have' &&
                      'AI-powered insights, predictive analytics, custom report builder, Slack integration, API access.'}
                    {section.id === 'out-of-scope' &&
                      'Historical data migration, custom ETL pipelines, white-label deployment.'}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="p-8 rounded border border-dashed border-stone-700 text-center">
          <p className="text-stone-400 mb-3">No PRD generated yet</p>
          <button onClick={handleRegenerate} className="btn-primary">
            Generate PRD
          </button>
        </div>
      )}
    </div>
  )
}
