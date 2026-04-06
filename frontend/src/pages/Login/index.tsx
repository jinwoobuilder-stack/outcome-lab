import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'

export function LoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const setUser = useAuthStore((state) => state.setUser)
  const setToken = useAuthStore((state) => state.setToken)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setIsLoading(true)

    try {
      // For demo purposes, mock authentication
      if (!email || !password) {
        throw new Error('Please enter email and password')
      }

      // Simulate API call
      await new Promise((resolve) => setTimeout(resolve, 1000))

      const mockToken = 'mock_token_' + Date.now()
      const mockUser = {
        id: '1',
        email,
        name: email.split('@')[0],
        sub: 'sub_123',
      }

      setToken(mockToken)
      setUser(mockUser)
      navigate('/')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-stone-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="w-16 h-16 bg-stone-800 rounded-lg flex items-center justify-center">
              <Sparkles className="w-10 h-10 text-amber-500" />
            </div>
          </div>
          <h1 className="font-serif text-4xl text-stone-100 mb-2">Outcome.Lab</h1>
          <p className="text-stone-500">From customer pain to shippable MVP</p>
        </div>

        {/* Form Card */}
        <div className="panel space-y-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-stone-300 mb-2">
                Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="input-field"
                disabled={isLoading}
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-stone-300 mb-2">
                Password
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input-field"
                disabled={isLoading}
              />
            </div>

            {error && (
              <div className="p-3 rounded bg-red-900 bg-opacity-20 border border-red-700">
                <p className="text-sm text-red-200">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary w-full"
            >
              {isLoading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-stone-700" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-stone-800 text-stone-500">Or</span>
            </div>
          </div>

          <button
            type="button"
            disabled={isLoading}
            className="btn-secondary w-full"
          >
            Sign in with SSO
          </button>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-stone-600 mt-6">
          Demo credentials available. Contact your admin for access.
        </p>
      </div>
    </div>
  )
}
