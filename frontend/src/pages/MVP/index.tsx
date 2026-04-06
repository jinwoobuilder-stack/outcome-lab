import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2, Play, ExternalLink, Copy, Check } from 'lucide-react'
import { useWorkshopStore } from '@/store/workshopStore'
import { agentsAPI } from '@/api/agents'
import { SkeletonLoader } from '@/components/PageLoader'

interface BuildStep {
  id: string
  label: string
  status: 'pending' | 'running' | 'complete' | 'error'
}

export function MVPView() {
  const currentWorkshop = useWorkshopStore((state) => state.currentWorkshop)
  const artifact = useWorkshopStore((state) => state.artifacts.builder)
  const agentStatus = useWorkshopStore((state) => state.agents.builder.status)
  const setPipelineProgress = useWorkshopStore((state) => state.setPipelineProgress)
  const setAgentStatus = useWorkshopStore((state) => state.setAgentStatus)
  const setArtifact = useWorkshopStore((state) => state.setArtifact)

  const [buildSteps, setBuildSteps] = useState<BuildStep[]>([
    { id: '1', label: 'Reading PRD + PR-FAQ', status: 'pending' },
    { id: '2', label: 'Generating component tree', status: 'pending' },
    { id: '3', label: 'Scaffolding React + Tailwind', status: 'pending' },
    { id: '4', label: 'Wiring mock API + state', status: 'pending' },
    { id: '5', label: 'Running type checks', status: 'pending' },
    { id: '6', label: 'Rendering live preview', status: 'pending' },
  ])

  const [isCopied, setIsCopied] = useState(false)
  const [buildTime, setBuildTime] = useState(0)

  const { isLoading } = useQuery({
    queryKey: ['artifact', currentWorkshop?.id, 'builder'],
    queryFn: () =>
      currentWorkshop ? agentsAPI.getAgentResult(currentWorkshop.id, 'builder') : null,
    enabled: !!currentWorkshop,
  })

  const handleBuildMVP = async () => {
    if (!currentWorkshop) return

    setAgentStatus('builder', 'running')
    setBuildTime(0)
    let stepIndex = 0

    // Simulate build process
    const interval = setInterval(() => {
      setBuildTime((t) => t + 100)
      setPipelineProgress((stepIndex / buildSteps.length) * 100)

      setBuildSteps((steps) => {
        const updated = [...steps]
        if (stepIndex < updated.length) {
          updated[stepIndex] = { ...updated[stepIndex], status: 'running' }
          if (stepIndex > 0) {
            updated[stepIndex - 1] = { ...updated[stepIndex - 1], status: 'complete' }
          }
        }
        return updated
      })

      stepIndex++
    }, 500)

    try {
      await new Promise((resolve) => setTimeout(resolve, 3000))

      const result = await agentsAPI.generateMVP({
        workshopId: currentWorkshop.id,
        painPoints: currentWorkshop.painPoints.map((p) => p.title),
        industry: currentWorkshop.industry,
      })

      setArtifact('builder', result)
      setBuildSteps((steps) =>
        steps.map((step) => ({
          ...step,
          status: 'complete',
        })),
      )
      setAgentStatus('builder', 'complete')
      setPipelineProgress(100)
    } catch (error) {
      setAgentStatus('builder', 'error', String(error))
      setPipelineProgress(0)
    } finally {
      clearInterval(interval)
    }
  }

  const handleCopyCode = () => {
    setIsCopied(true)
    setTimeout(() => setIsCopied(false), 2000)
  }

  if (isLoading) {
    return <SkeletonLoader />
  }

  const completedSteps = buildSteps.filter((s) => s.status === 'complete').length
  const buildProgress = (completedSteps / buildSteps.length) * 100

  return (
    <div className="p-8 space-y-8">
      {/* Header */}
      <div className="space-y-4">
        <h1 className="font-serif text-4xl text-stone-100">Build MVP from PRD</h1>
        <p className="text-lg text-stone-400">
          Generate a live, runnable prototype directly from your product requirements.
        </p>
      </div>

      {/* Build Button */}
      {!artifact && agentStatus !== 'running' && (
        <button onClick={handleBuildMVP} className="btn-primary flex items-center gap-2 text-lg px-6 py-3">
          <Play className="w-5 h-5" />
          Build MVP from PRD
        </button>
      )}

      {/* Build Steps */}
      <div className="space-y-3">
        <h2 className="font-serif text-xl text-stone-100">Build Progress</h2>
        {agentStatus === 'running' && (
          <div className="space-y-2 mb-4">
            <div className="flex justify-between text-xs">
              <span className="text-stone-400">Progress</span>
              <span className="text-amber-400">{Math.round(buildProgress)}%</span>
            </div>
            <div className="w-full h-2 bg-stone-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all duration-300"
                style={{ width: `${buildProgress}%` }}
              />
            </div>
          </div>
        )}

        <div className="space-y-2">
          {buildSteps.map((step) => (
            <div
              key={step.id}
              className={`p-4 rounded border transition-all ${
                step.status === 'complete'
                  ? 'bg-emerald-900 bg-opacity-20 border-emerald-700'
                  : step.status === 'running'
                    ? 'bg-amber-900 bg-opacity-20 border-amber-700'
                    : 'bg-stone-800 border-stone-700'
              }`}
            >
              <div className="flex items-center gap-3">
                {step.status === 'complete' && (
                  <div className="w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center flex-shrink-0">
                    <Check className="w-4 h-4 text-emerald-950" />
                  </div>
                )}
                {step.status === 'running' && (
                  <Loader2 className="w-6 h-6 text-amber-500 animate-spin flex-shrink-0" />
                )}
                {step.status === 'pending' && (
                  <div className="w-6 h-6 rounded-full bg-stone-700 flex-shrink-0" />
                )}
                <span className="text-sm font-medium text-stone-100">{step.label}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Build Time */}
      {buildTime > 0 && (
        <div className="text-center p-4 rounded bg-stone-800 border border-stone-700">
          <p className="text-sm text-stone-500">Build completed in</p>
          <p className="font-serif text-3xl text-amber-500">{(buildTime / 1000).toFixed(1)}s</p>
        </div>
      )}

      {/* Live Preview */}
      {artifact && (
        <div className="space-y-4">
          <h2 className="font-serif text-2xl text-stone-100">Live Preview</h2>

          <div className="rounded border border-stone-700 bg-stone-800 overflow-hidden">
            {/* Browser Chrome */}
            <div className="bg-stone-900 border-b border-stone-700 px-4 py-3 flex items-center gap-2">
              <div className="flex gap-1">
                <div className="w-3 h-3 rounded-full bg-red-500" />
                <div className="w-3 h-3 rounded-full bg-amber-500" />
                <div className="w-3 h-3 rounded-full bg-emerald-500" />
              </div>
              <div className="flex-1 text-center">
                <p className="text-xs text-stone-500">localhost:3000/dashboard</p>
              </div>
            </div>

            {/* Content Area */}
            <div className="p-8 space-y-6 min-h-96">
              <div className="space-y-2">
                <h1 className="font-serif text-4xl text-stone-100">Analytics Dashboard</h1>
                <p className="text-stone-400">Real-time insights at your fingertips</p>
              </div>

              <div className="grid grid-cols-3 gap-4">
                {['Revenue', 'Active Users', 'Churn Rate'].map((metric) => (
                  <div key={metric} className="p-4 bg-stone-700 rounded">
                    <p className="text-xs text-stone-500 mb-2">{metric}</p>
                    <p className="font-serif text-3xl text-amber-500">$1.2M</p>
                  </div>
                ))}
              </div>

              <div className="p-4 bg-stone-700 rounded">
                <p className="text-sm font-medium text-stone-300 mb-3">Sample Chart</p>
                <div className="h-40 flex items-end gap-2">
                  {[40, 60, 50, 80, 70, 90].map((height, idx) => (
                    <div
                      key={idx}
                      className="flex-1 bg-amber-500 rounded-t"
                      style={{ height: `${height}%` }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Generated Code */}
          <div className="space-y-3">
            <h3 className="font-serif text-xl text-stone-100">Generated Code</h3>
            <div className="relative rounded border border-stone-700 bg-stone-900 overflow-hidden">
              <button
                onClick={handleCopyCode}
                className="absolute top-3 right-3 p-2 hover:bg-stone-800 rounded transition-colors"
              >
                {isCopied ? (
                  <Check className="w-4 h-4 text-emerald-500" />
                ) : (
                  <Copy className="w-4 h-4 text-stone-600" />
                )}
              </button>

              <pre className="p-6 text-sm font-mono text-stone-300 overflow-x-auto scrollbar-hide">
                {`export default function Dashboard() {
  return (
    <div className="p-8 space-y-6">
      <h1>Analytics Dashboard</h1>
      <div className="grid grid-cols-3 gap-4">
        {/* KPI cards */}
      </div>
      {/* Charts and tables */}
    </div>
  )
}`}
              </pre>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-4">
            <div className="panel text-center">
              <p className="text-xs text-stone-500 mb-1">Lines of Code</p>
              <p className="font-serif text-2xl text-stone-100">1,284</p>
            </div>
            <div className="panel text-center">
              <p className="text-xs text-stone-500 mb-1">Components</p>
              <p className="font-serif text-2xl text-stone-100">18</p>
            </div>
            <div className="panel text-center">
              <p className="text-xs text-stone-500 mb-1">Status</p>
              <p className="font-serif text-2xl text-emerald-500">Sandboxed</p>
            </div>
          </div>

          {/* Kiro Button */}
          <button className="btn-primary w-full flex items-center justify-center gap-2 text-lg">
            <ExternalLink className="w-5 h-5" />
            Open in Kiro
          </button>
        </div>
      )}
    </div>
  )
}
