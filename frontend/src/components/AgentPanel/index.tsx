import { useWorkshopStore, AgentType } from '@/store/workshopStore'
import { Loader2, CheckCircle2, AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

const agentConfig: Record<AgentType, { tab: string; color: string }> = {
  journey: { tab: '01', color: 'bg-rose-500' },
  persona: { tab: '02', color: 'bg-blue-500' },
  prd: { tab: '03', color: 'bg-cyan-500' },
  research: { tab: '04', color: 'bg-violet-500' },
  narrative: { tab: '05', color: 'bg-indigo-500' },
  builder: { tab: '06', color: 'bg-emerald-500' },
}

interface AgentPanelProps {
  className?: string
}

export function AgentPanel({ className }: AgentPanelProps) {
  const agents = useWorkshopStore((state) => state.agents)

  return (
    <div className={cn('space-y-3', className)}>
      <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wide">
        Sub-Agent Mesh
      </h3>

      <div className="space-y-2">
        {Object.entries(agents).map(([key, agent]) => {
          const config = agentConfig[key as AgentType]
          const isRunning = agent.status === 'running'
          const isComplete = agent.status === 'complete'
          const isError = agent.status === 'error'

          return (
            <div
              key={agent.id}
              className={cn(
                'p-3 rounded border transition-all',
                agent.status === 'running'
                  ? 'bg-stone-800 border-amber-500'
                  : 'bg-stone-800 border-stone-700 hover:border-stone-600',
              )}
            >
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        'text-xs font-bold text-stone-950 w-8 h-8 flex items-center justify-center rounded',
                        config.color,
                      )}
                    >
                      {config.tab}
                    </span>
                    {isRunning && (
                      <Loader2 className="w-4 h-4 text-amber-500 animate-spin" />
                    )}
                    {isComplete && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                    {isError && <AlertCircle className="w-4 h-4 text-red-500" />}
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-stone-100">{agent.name}</p>
                  <p className="text-xs text-stone-500 mt-1">{agent.role}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-xs text-stone-600 bg-stone-900 px-2 py-1 rounded">
                      {agent.model}
                    </span>
                    <span
                      className={cn(
                        'text-xs px-2 py-1 rounded capitalize',
                        agent.status === 'running'
                          ? 'bg-amber-900 text-amber-200'
                          : agent.status === 'complete'
                            ? 'bg-emerald-900 text-emerald-200'
                            : agent.status === 'error'
                              ? 'bg-red-900 text-red-200'
                              : 'bg-stone-700 text-stone-400',
                      )}
                    >
                      {agent.status}
                    </span>
                  </div>
                </div>
              </div>

              {isError && agent.error && (
                <p className="text-xs text-red-400 mt-2 p-2 bg-red-900 bg-opacity-20 rounded">
                  {agent.error}
                </p>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
