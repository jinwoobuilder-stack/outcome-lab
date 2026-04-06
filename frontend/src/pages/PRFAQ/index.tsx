import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2, RotateCcw, Download, Edit2, Check, X } from 'lucide-react'
import { useWorkshopStore } from '@/store/workshopStore'
import { agentsAPI } from '@/api/agents'
import { SkeletonLoader } from '@/components/PageLoader'

interface PRFAQContent {
  headline: string
  subheadline: string
  body: string[]
  faqs: Array<{ q: string; a: string }>
}

export function PRFAQView() {
  const currentWorkshop = useWorkshopStore((state) => state.currentWorkshop)
  const artifact = useWorkshopStore((state) => state.artifacts.narrative)
  const agentStatus = useWorkshopStore((state) => state.agents.narrative.status)
  const setAgentStatus = useWorkshopStore((state) => state.setAgentStatus)
  const setArtifact = useWorkshopStore((state) => state.setArtifact)

  const [editingField, setEditingField] = useState<string | null>(null)
  const [editValue, setEditValue] = useState('')
  const [useKB, setUseKB] = useState(true)

  const { isLoading } = useQuery({
    queryKey: ['artifact', currentWorkshop?.id, 'narrative'],
    queryFn: () =>
      currentWorkshop ? agentsAPI.getAgentResult(currentWorkshop.id, 'narrative') : null,
    enabled: !!currentWorkshop,
  })

  const handleRegenerate = async () => {
    if (!currentWorkshop) return

    setAgentStatus('narrative', 'running')
    try {
      const result = await agentsAPI.generatePRFAQ({
        workshopId: currentWorkshop.id,
        painPoints: currentWorkshop.painPoints.map((p) => p.title),
        industry: currentWorkshop.industry,
        useKnowledgeBase: useKB,
      })
      setArtifact('narrative', result)
      setAgentStatus('narrative', 'complete')
    } catch (error) {
      setAgentStatus('narrative', 'error', String(error))
    }
  }

  if (isLoading) {
    return <SkeletonLoader />
  }

  const mockContent: PRFAQContent = {
    headline: 'Introducing Analytics Pro: Real-time Insights at Your Fingertips',
    subheadline: 'The unified analytics platform that transforms data chaos into decision clarity',
    body: [
      'Organizations are drowning in data but starving for insights. Teams spend hours piecing together information from scattered sources, missing critical signals and delaying decisions. Analytics Pro solves this by unifying all data into one source of truth with real-time dashboards and AI-powered insights.',
      'Today, we are excited to announce Analytics Pro, the modern analytics platform built for teams that refuse to compromise on speed, simplicity, or insight quality. With Analytics Pro, your team can make data-driven decisions in minutes, not days.',
      'Analytics Pro is available starting today at [pricing]. Join hundreds of leading companies already using Analytics Pro to transform their decision-making processes.',
    ],
    faqs: [
      {
        q: 'What makes Analytics Pro different from existing solutions?',
        a: 'Unlike legacy tools, Analytics Pro is built on modern cloud architecture with real-time processing, AI-powered insights, and a mobile-first interface. Setup takes minutes, not months.',
      },
      {
        q: 'How long does implementation take?',
        a: 'Most customers are up and running within 24 hours. Our automated data connectors handle 500+ data sources out of the box.',
      },
      {
        q: 'Is my data secure?',
        a: 'Yes. We use enterprise-grade encryption, SOC 2 compliance, and granular role-based access controls to ensure your data is protected.',
      },
      {
        q: 'What about data privacy regulations?',
        a: 'Analytics Pro is GDPR, CCPA, and HIPAA compliant with built-in data residency controls.',
      },
    ],
  }

  return (
    <div className="p-8 space-y-8">
      {/* Header */}
      <div className="space-y-4">
        <h1 className="font-serif text-4xl text-stone-100">Press Release & FAQ</h1>
        <p className="text-lg text-stone-400">
          Working backwards from the customer perspective.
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
          <span className="text-sm text-stone-300">Ground in customer feedback</span>
        </label>

        <button
          onClick={handleRegenerate}
          disabled={agentStatus === 'running'}
          className="btn-secondary flex items-center gap-2"
        >
          <RotateCcw className="w-4 h-4" />
          {agentStatus === 'running' ? 'Crafting...' : 'Regenerate'}
        </button>

        <button className="btn-secondary flex items-center gap-2">
          <Download className="w-4 h-4" />
          Export
        </button>
      </div>

      {/* Agent Status */}
      {agentStatus === 'running' && (
        <div className="p-4 rounded border border-amber-700 bg-amber-900 bg-opacity-20 flex gap-3">
          <Loader2 className="w-5 h-5 text-amber-500 animate-spin flex-shrink-0" />
          <div>
            <p className="font-medium text-amber-200">Narrative Agent is crafting the story...</p>
            <p className="text-sm text-amber-300 mt-1">
              Working backwards from customer benefits to product narrative
            </p>
          </div>
        </div>
      )}

      {/* Content */}
      {artifact ? (
        <div className="space-y-8">
          {/* Press Release */}
          <div className="panel space-y-6">
            {/* Header */}
            <div className="text-center space-y-3 border-b border-stone-700 pb-6">
              <p className="text-xs font-semibold text-stone-500 uppercase tracking-widest">
                FOR IMMEDIATE RELEASE
              </p>
              <h2 className="font-serif text-3xl text-stone-100 leading-tight">
                {mockContent.headline}
              </h2>
              <p className="text-lg text-stone-400 italic max-w-2xl mx-auto">
                {mockContent.subheadline}
              </p>
              <p className="text-sm text-stone-500">
                {new Date().toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </p>
            </div>

            {/* Body */}
            <div className="space-y-4">
              {mockContent.body.map((paragraph, idx) => (
                <p key={idx} className="text-stone-300 leading-relaxed text-base">
                  {paragraph}
                </p>
              ))}
            </div>

            {/* Footer */}
            <div className="pt-4 border-t border-stone-700 text-xs text-stone-500 space-y-2">
              <p>###</p>
              <p>
                <strong>About Analytics Pro:</strong> Leading organizations use Analytics Pro to
                transform data into decisions.
              </p>
              <p>
                <strong>Media Contact:</strong> press@analyticspro.com
              </p>
            </div>
          </div>

          {/* FAQ Section */}
          <div className="space-y-4">
            <h2 className="font-serif text-2xl text-stone-100">Frequently Asked Questions</h2>

            <div className="space-y-3">
              {mockContent.faqs.map((item, idx) => (
                <div key={idx} className="panel space-y-3">
                  <h3 className="font-serif text-lg text-amber-400">{item.q}</h3>
                  <p className="text-stone-300 text-sm leading-relaxed">{item.a}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="p-8 rounded border border-dashed border-stone-700 text-center">
          <p className="text-stone-400 mb-3">No PR/FAQ generated yet</p>
          <button onClick={handleRegenerate} className="btn-primary">
            Generate PR-FAQ
          </button>
        </div>
      )}
    </div>
  )
}
