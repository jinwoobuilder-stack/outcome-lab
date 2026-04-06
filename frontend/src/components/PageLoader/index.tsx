import { Loader2 } from 'lucide-react'

export function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-stone-950">
      <div className="flex flex-col items-center gap-4">
        <Loader2 className="w-12 h-12 text-amber-500 animate-spin" />
        <p className="text-stone-400 text-sm">Loading...</p>
      </div>
    </div>
  )
}

export function SkeletonLoader() {
  return (
    <div className="space-y-4 p-6">
      <div className="h-8 bg-stone-800 rounded animate-pulse" />
      <div className="space-y-2">
        <div className="h-4 bg-stone-800 rounded animate-pulse w-3/4" />
        <div className="h-4 bg-stone-800 rounded animate-pulse w-1/2" />
      </div>
      <div className="grid grid-cols-3 gap-4">
        <div className="h-32 bg-stone-800 rounded animate-pulse" />
        <div className="h-32 bg-stone-800 rounded animate-pulse" />
        <div className="h-32 bg-stone-800 rounded animate-pulse" />
      </div>
    </div>
  )
}
