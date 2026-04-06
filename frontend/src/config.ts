interface RuntimeConfig {
  apiBaseUrl: string
  cognitoClientId: string
  cognitoUserPoolId: string
  cognitoRegion: string
  cognitoDomain: string
  environment: 'development' | 'production' | 'staging'
  wsBaseUrl?: string
}

let config: RuntimeConfig | null = null

export const loadConfig = async (): Promise<RuntimeConfig> => {
  if (config) {
    return config
  }

  try {
    const response = await fetch('/config.json')
    if (!response.ok) {
      throw new Error(`Failed to load config: ${response.statusText}`)
    }
    config = await response.json()
    return config
  } catch (error) {
    console.warn('Failed to load config from file, using environment variables', error)
    config = {
      apiBaseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000',
      cognitoClientId: import.meta.env.VITE_COGNITO_CLIENT_ID || '',
      cognitoUserPoolId: import.meta.env.VITE_COGNITO_USER_POOL_ID || '',
      cognitoRegion: import.meta.env.VITE_COGNITO_REGION || 'us-east-1',
      cognitoDomain: import.meta.env.VITE_COGNITO_DOMAIN || '',
      environment: (import.meta.env.VITE_ENVIRONMENT || 'development') as RuntimeConfig['environment'],
      wsBaseUrl: import.meta.env.VITE_WS_BASE_URL,
    }
    return config
  }
}

export const getConfig = (): RuntimeConfig => {
  if (!config) {
    throw new Error('Config not loaded. Call loadConfig() first.')
  }
  return config
}

export const resetConfig = (): void => {
  config = null
}
