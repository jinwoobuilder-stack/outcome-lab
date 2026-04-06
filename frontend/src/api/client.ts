import { getConfig } from '@/config'
import { useAuthStore } from '@/store/authStore'

export class APIError extends Error {
  constructor(
    public status: number,
    public data: any,
    message: string,
  ) {
    super(message)
    this.name = 'APIError'
  }
}

interface FetchOptions extends RequestInit {
  timeout?: number
}

class APIClient {
  private baseUrl: string

  constructor(baseUrl?: string) {
    this.baseUrl = baseUrl || getConfig().apiBaseUrl
  }

  private getHeaders(): HeadersInit {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    }

    const token = useAuthStore.getState().token
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }

    return headers
  }

  private async fetchWithTimeout(
    url: string,
    options: FetchOptions = {},
  ): Promise<Response> {
    const timeout = options.timeout || 30000
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), timeout)

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      })
      clearTimeout(timeoutId)
      return response
    } catch (error) {
      clearTimeout(timeoutId)
      throw error
    }
  }

  async request<T = any>(
    endpoint: string,
    options: FetchOptions = {},
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`
    const headers = { ...this.getHeaders(), ...options.headers }

    const response = await this.fetchWithTimeout(url, {
      ...options,
      headers,
    })

    if (!response.ok) {
      let data: any
      try {
        data = await response.json()
      } catch {
        data = { message: response.statusText }
      }
      throw new APIError(
        response.status,
        data,
        data?.message || `API request failed with status ${response.status}`,
      )
    }

    if (response.status === 204) {
      return {} as T
    }

    try {
      return await response.json()
    } catch {
      return {} as T
    }
  }

  async get<T = any>(
    endpoint: string,
    options: FetchOptions = {},
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'GET',
    })
  }

  async post<T = any>(
    endpoint: string,
    body?: any,
    options: FetchOptions = {},
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    })
  }

  async put<T = any>(
    endpoint: string,
    body?: any,
    options: FetchOptions = {},
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    })
  }

  async patch<T = any>(
    endpoint: string,
    body?: any,
    options: FetchOptions = {},
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
    })
  }

  async delete<T = any>(
    endpoint: string,
    options: FetchOptions = {},
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'DELETE',
    })
  }
}

export const createAPIClient = (baseUrl?: string) => {
  return new APIClient(baseUrl)
}

let clientInstance: APIClient | null = null

export const getAPIClient = (): APIClient => {
  if (!clientInstance) {
    clientInstance = createAPIClient()
  }
  return clientInstance
}

export const resetAPIClient = (): void => {
  clientInstance = null
}
