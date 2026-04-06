import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import {
  Menu,
  X,
  Sparkles,
  Zap,
  Cloud,
  Database,
  BarChart3,
  FileText,
  ChevronDown,
} from 'lucide-react'
import { useWorkshopStore } from '@/store/workshopStore'
import { cn } from '@/lib/utils'

export function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const currentWorkshop = useWorkshopStore((state) => state.currentWorkshop)
  const signalCount = useWorkshopStore((state) => state.signalCount)
  const knowledgeBaseStatus = useWorkshopStore((state) => state.knowledgeBaseStatus)

  return (
    <div className="flex h-screen bg-stone-950 text-stone-100">
      {/* Sidebar */}
      <aside
        className={cn(
          'border-r border-stone-800 bg-stone-900 transition-all duration-300 flex flex-col overflow-hidden',
          sidebarOpen ? 'w-64' : 'w-20',
        )}
      >
        {/* Sidebar Header */}
        <div className="p-4 border-b border-stone-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-stone-800 rounded flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-amber-500" />
            </div>
            {sidebarOpen && (
              <div className="min-w-0">
                <h1 className="font-serif font-bold text-sm text-stone-100 truncate">
                  Outcome.Lab
                </h1>
                <p className="text-xs text-stone-500 truncate">Voice → Outcome</p>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar Content */}
        <div className="flex-1 overflow-y-auto scrollbar-hide space-y-6 p-4">
          {/* Pain Points Panel */}
          {sidebarOpen && (
            <div>
              <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wide mb-3">
                Pain Points
              </h3>
              {currentWorkshop?.painPoints && currentWorkshop.painPoints.length > 0 ? (
                <div className="space-y-2">
                  {currentWorkshop.painPoints.slice(0, 5).map((point) => (
                    <div
                      key={point.id}
                      className="p-2 rounded bg-stone-800 border border-stone-700 cursor-pointer hover:border-amber-500 transition-colors"
                    >
                      <p className="text-xs font-medium text-stone-100 line-clamp-2">
                        {point.title}
                      </p>
                      <div className="flex gap-2 mt-2">
                        <span
                          className={cn(
                            'text-xs px-2 py-1 rounded',
                            point.severity === 'critical'
                              ? 'bg-red-900 text-red-200'
                              : point.severity === 'high'
                                ? 'bg-orange-900 text-orange-200'
                                : 'bg-yellow-900 text-yellow-200',
                          )}
                        >
                          {point.severity}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-stone-500">No pain points detected yet</p>
              )}
            </div>
          )}

          {/* KB Status */}
          {sidebarOpen && (
            <div>
              <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wide mb-3">
                Knowledge Base
              </h3>
              <div
                className={cn(
                  'p-3 rounded border text-xs',
                  knowledgeBaseStatus === 'connected'
                    ? 'bg-emerald-900 border-emerald-700 text-emerald-200'
                    : knowledgeBaseStatus === 'connecting'
                      ? 'bg-amber-900 border-amber-700 text-amber-200'
                      : 'bg-stone-800 border-stone-700 text-stone-400',
                )}
              >
                <div className="flex items-center gap-2">
                  <div
                    className={cn(
                      'w-2 h-2 rounded-full',
                      knowledgeBaseStatus === 'connected' ? 'bg-emerald-400' : 'bg-stone-500',
                    )}
                  />
                  <span className="capitalize">{knowledgeBaseStatus}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar Footer */}
        <div className="border-t border-stone-800 p-4">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="w-full p-2 rounded hover:bg-stone-800 transition-colors"
            title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          >
            {sidebarOpen ? (
              <X className="w-4 h-4 mx-auto" />
            ) : (
              <Menu className="w-4 h-4 mx-auto" />
            )}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="border-b border-stone-800 bg-stone-900 px-8 py-4 flex items-center justify-between">
          <div className="flex-1">
            <h2 className="font-serif text-2xl text-stone-100">
              {currentWorkshop?.name || 'Outcome.Lab'}
            </h2>
            {currentWorkshop?.industry && (
              <p className="text-sm text-stone-500 mt-1">{currentWorkshop.industry}</p>
            )}
          </div>

          <div className="flex items-center gap-6">
            {/* Signal Count */}
            <div className="text-right">
              <p className="text-xs text-stone-500 uppercase tracking-wide">Signals</p>
              <p className="text-2xl font-serif text-amber-500">{signalCount}</p>
            </div>

            {/* Deploy Button */}
            <button className="btn-primary">
              <span className="flex items-center gap-2">
                <Cloud className="w-4 h-4" />
                Deploy Stack
              </span>
            </button>
          </div>
        </header>

        {/* Main Area */}
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>

        {/* Footer */}
        <footer className="border-t border-stone-800 bg-stone-950 px-8 py-4">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <p>Production-grade infrastructure by Outcome.Lab</p>
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4" />
                <span>RDS PostgreSQL</span>
              </div>
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4" />
                <span>S3 Artifacts</span>
              </div>
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4" />
                <span>Lambda Agents</span>
              </div>
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4" />
                <span>DynamoDB Cache</span>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  )
}
