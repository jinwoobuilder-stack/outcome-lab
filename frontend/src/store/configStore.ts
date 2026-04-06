import { create } from 'zustand'

interface RuntimeConfig {
  apiBaseUrl: string
  cognitoClientId: string
  cognitoUserPoolId: string
  cognitoRegion: string
  cognitoDomain: string
  environment: 'development' | 'production' | 'staging'
  wsBaseUrl?: string
}

interface ConfigState {
  config: RuntimeConfig | null
  isLoading: boolean
  error: string | null

  setConfig: (config: RuntimeConfig) => void
  setLoading: (isLoading: boolean) => void
  setError: (error: string | null) => void
}

export const useConfigStore = create<ConfigState>((set) => ({
  config: null,
  isLoading: false,
  error: null,

  setConfig: (config) => {
    set({ config, error: null })
  },

  setLoading: (isLoading) => {
    set({ isLoading })
  },

  setError: (error) => {
    set({ error })
  },
}))
