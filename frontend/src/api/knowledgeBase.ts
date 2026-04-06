import { getAPIClient } from './client'

export interface KBQueryResult {
  id: string
  content: string
  source: string
  relevanceScore: number
  metadata?: Record<string, any>
}

export interface KBStatus {
  status: 'connected' | 'disconnected' | 'error'
  lastSync?: string
  dataSourceCount: number
  documentCount: number
  error?: string
}

export const knowledgeBaseAPI = {
  async queryKB(
    query: string,
    industry?: string,
    limit: number = 5,
  ): Promise<KBQueryResult[]> {
    const params = new URLSearchParams()
    params.append('q', query)
    if (industry) {
      params.append('industry', industry)
    }
    params.append('limit', limit.toString())

    return getAPIClient().get(`/api/kb/query?${params.toString()}`)
  },

  async getKBStatus(): Promise<KBStatus> {
    return getAPIClient().get('/api/kb/status')
  },

  async syncKB(): Promise<{
    status: 'syncing' | 'synced'
    syncId: string
  }> {
    return getAPIClient().post('/api/kb/sync')
  },

  async getSyncStatus(syncId: string): Promise<{
    status: 'running' | 'complete' | 'error'
    progress: number
    error?: string
  }> {
    return getAPIClient().get(`/api/kb/sync/${syncId}`)
  },

  async addDataSource(source: {
    type: 'url' | 'document' | 'api'
    url?: string
    content?: string
    metadata?: Record<string, any>
  }): Promise<{
    id: string
    status: 'processing' | 'ready'
  }> {
    return getAPIClient().post('/api/kb/sources', source)
  },

  async deleteDataSource(sourceId: string): Promise<void> {
    return getAPIClient().delete(`/api/kb/sources/${sourceId}`)
  },

  async listDataSources(): Promise<Array<{
    id: string
    type: string
    url?: string
    documentCount: number
    lastSync: string
  }>> {
    return getAPIClient().get('/api/kb/sources')
  },
}
