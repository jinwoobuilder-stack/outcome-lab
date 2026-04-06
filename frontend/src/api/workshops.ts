import { getAPIClient } from './client'
import { Workshop } from '@/store/workshopStore'

export interface CreateWorkshopInput {
  name: string
  industry: string
  description?: string
}

export interface UpdateWorkshopInput {
  name?: string
  industry?: string
  description?: string
  status?: 'draft' | 'in-progress' | 'complete'
}

export const workshopsAPI = {
  async createWorkshop(input: CreateWorkshopInput): Promise<Workshop> {
    return getAPIClient().post('/api/workshops', input)
  },

  async listWorkshops(): Promise<Workshop[]> {
    return getAPIClient().get('/api/workshops')
  },

  async getWorkshop(id: string): Promise<Workshop> {
    return getAPIClient().get(`/api/workshops/${id}`)
  },

  async updateWorkshop(id: string, input: UpdateWorkshopInput): Promise<Workshop> {
    return getAPIClient().put(`/api/workshops/${id}`, input)
  },

  async deleteWorkshop(id: string): Promise<void> {
    return getAPIClient().delete(`/api/workshops/${id}`)
  },

  async getWorkshopStats(id: string): Promise<{
    painPointCount: number
    artifactCount: number
    lastUpdated: string
  }> {
    return getAPIClient().get(`/api/workshops/${id}/stats`)
  },
}
