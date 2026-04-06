import { Download, Share2, Play, AlertCircle } from 'lucide-react'
import { useWorkshopStore } from '@/store/workshopStore'
import { cn } from '@/lib/utils'

interface WorkshopControlsProps {
  onRunPipeline?: () => void
  onExport?: () => void
  onShare?: () => void
  isRunning?: boolean
  className?: string
}

export function WorkshopControls({
  onRunPipeline,
  onExport,
  onShare,
  isRunning = false,
  className,
}: WorkshopControlsProps) {
  const currentWorkshop = useWorkshopStore((state) => state.currentWorkshop)
  const pipelineProgress = useWorkshopStore((state) => state.pipelineProgress)

  return (
    <div className={cn('space-y-4', className)}>
      {/* Pipeline Progress */}
      {isRunning && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-stone-100">Running pipeline</p>
            <p className="text-sm text-stone-500">{Math.round(pipelineProgress)}%</p>
          </div>
          <div className="w-full h-2 bg-stone-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-amber-400 transition-all duration-300"
              style={{ width: `${pipelineProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* Control Buttons */}
      <div className="space-y-2">
        <button
          onClick={onRunPipeline}
          disabled={isRunning}
          className={cn('btn-primary w-full flex items-center justify-center gap-2', {
            'opacity-50 cursor-not-allowed': isRunning,
          })}
        >
          <Play className="w-4 h-4" />
          {isRunning ? 'Running Pipeline' : 'Run Full Pipeline'}
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={onExport}
            disabled={isRunning}
            className="btn-secondary flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Export</span>
          </button>

          <button
            onClick={onShare}
            disabled={isRunning}
            className="btn-secondary flex items-center justify-center gap-2"
          >
            <Share2 className="w-4 h-4" />
            <span className="hidden sm:inline">Share</span>
          </button>
        </div>
      </div>

      {/* Status Message */}
      {!currentWorkshop && (
        <div className="p-3 rounded border border-amber-700 bg-amber-900 bg-opacity-20 flex gap-2">
          <AlertCircle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-amber-200">No workshop selected</p>
        </div>
      )}
    </div>
  )
}
