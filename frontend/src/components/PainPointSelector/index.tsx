import { useState } from 'react'
import { useWorkshopStore, PainPoint } from '@/store/workshopStore'
import { ChevronDown, Plus, Zap } from 'lucide-react'
import { cn } from '@/lib/utils'

interface PainPointSelectorProps {
  className?: string
}

export function PainPointSelector({ className }: PainPointSelectorProps) {
  const painPoints = useWorkshopStore((state) => state.currentWorkshop?.painPoints || [])
  const selectedPainPoint = useWorkshopStore((state) => state.selectedPainPoint)
  const setSelectedPainPoint = useWorkshopStore((state) => state.setSelectedPainPoint)
  const addPainPoint = useWorkshopStore((state) => state.addPainPoint)

  const [expandedId, setExpandedId] = useState<string | null>(null)

  const handleAddPainPoint = () => {
    const newPainPoint: PainPoint = {
      id: `pain-${Date.now()}`,
      title: 'New Pain Point',
      description: 'Describe the pain point here',
      severity: 'high',
      frequency: 50,
      sentimentScore: -0.7,
      sourceChannels: [],
      evidence: [],
    }
    addPainPoint(newPainPoint)
  }

  return (
    <div className={cn('space-y-3', className)}>
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wide">
          Pain Points
        </h3>
        <button
          onClick={handleAddPainPoint}
          className="p-1.5 hover:bg-stone-800 rounded transition-colors"
          title="Add pain point"
        >
          <Plus className="w-4 h-4 text-stone-400" />
        </button>
      </div>

      {painPoints.length === 0 ? (
        <div className="p-4 rounded border border-dashed border-stone-700 text-center">
          <Zap className="w-6 h-6 mx-auto text-stone-600 mb-2" />
          <p className="text-xs text-stone-500 mb-3">No pain points yet</p>
          <button onClick={handleAddPainPoint} className="btn-secondary text-xs">
            Auto-mine from VoC
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {painPoints.map((point) => (
            <div
              key={point.id}
              className={cn(
                'rounded border transition-all',
                selectedPainPoint?.id === point.id
                  ? 'bg-stone-800 border-amber-500'
                  : 'bg-stone-800 border-stone-700 hover:border-stone-600',
              )}
            >
              <button
                onClick={() => {
                  setSelectedPainPoint(
                    selectedPainPoint?.id === point.id ? null : point,
                  )
                  setExpandedId(expandedId === point.id ? null : point.id)
                }}
                className="w-full p-3 flex items-start gap-3 hover:bg-stone-700 transition-colors"
              >
                <ChevronDown
                  className={cn(
                    'w-4 h-4 flex-shrink-0 mt-0.5 transition-transform',
                    expandedId === point.id ? 'rotate-180' : '',
                  )}
                />

                <div className="flex-1 text-left min-w-0">
                  <p className="text-sm font-medium text-stone-100">{point.title}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <span
                      className={cn(
                        'text-xs px-2 py-1 rounded capitalize',
                        point.severity === 'critical'
                          ? 'bg-red-900 text-red-200'
                          : point.severity === 'high'
                            ? 'bg-orange-900 text-orange-200'
                            : 'bg-yellow-900 text-yellow-200',
                      )}
                    >
                      {point.severity}
                    </span>
                    <span className="text-xs text-stone-500">
                      {point.frequency}% frequency
                    </span>
                  </div>
                </div>
              </button>

              {expandedId === point.id && (
                <div className="border-t border-stone-700 px-3 py-3 space-y-3">
                  <div>
                    <p className="text-xs font-semibold text-stone-400 mb-1">Description</p>
                    <p className="text-sm text-stone-300">{point.description}</p>
                  </div>

                  {point.quote && (
                    <div>
                      <p className="text-xs font-semibold text-stone-400 mb-1">Customer Quote</p>
                      <p className="text-sm text-stone-300 italic">"{point.quote}"</p>
                    </div>
                  )}

                  <div>
                    <p className="text-xs font-semibold text-stone-400 mb-1">Source Channels</p>
                    <div className="flex flex-wrap gap-1">
                      {point.sourceChannels.length > 0 ? (
                        point.sourceChannels.map((channel) => (
                          <span
                            key={channel}
                            className="text-xs bg-stone-700 text-stone-300 px-2 py-1 rounded"
                          >
                            {channel}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-stone-500">No sources</span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
