import { getAPIClient } from './client'
import { AgentType, Artifact } from '@/store/workshopStore'

export interface GenerateAgentInput {
  workshopId: string
  painPoints: string[]
  industry: string
  useKnowledgeBase?: boolean
  previousArtifacts?: Record<string, any>
}

export interface AgentResponse {
  id: string
  status: 'running' | 'complete' | 'error'
  result?: any
  error?: string
}

export const agentsAPI = {
  async generateAsIsToBe(input: GenerateAgentInput): Promise<Artifact> {
    return getAPIClient().post('/api/agents/journey/generate', input)
  },

  async generatePersonas(input: GenerateAgentInput): Promise<Artifact> {
    return getAPIClient().post('/api/agents/persona/generate', input)
  },

  async generatePRD(input: GenerateAgentInput): Promise<Artifact> {
    return getAPIClient().post('/api/agents/prd/generate', input)
  },

  async generateResearch(input: GenerateAgentInput): Promise<Artifact> {
    return getAPIClient().post('/api/agents/research/generate', input)
  },

  async generatePRFAQ(input: GenerateAgentInput): Promise<Artifact> {
    return getAPIClient().post('/api/agents/narrative/generate', input)
  },

  async generateMVP(input: GenerateAgentInput): Promise<Artifact> {
    return getAPIClient().post('/api/agents/builder/generate', input)
  },

  async getAgentResult(workshopId: string, agentType: AgentType): Promise<Artifact | null> {
    return getAPIClient().get(`/api/agents/${agentType}/result?workshopId=${workshopId}`)
  },

  async getAgentStatus(workshopId: string, agentType: AgentType): Promise<AgentResponse> {
    return getAPIClient().get(`/api/agents/${agentType}/status?workshopId=${workshopId}`)
  },

  async runPipeline(workshopId: string): Promise<{
    taskId: string
    status: 'queued' | 'running'
  }> {
    return getAPIClient().post('/api/agents/pipeline/run', { workshopId })
  },

  async getPipelineStatus(taskId: string): Promise<{
    status: 'queued' | 'running' | 'complete' | 'error'
    progress: number
    results?: Record<AgentType, Artifact>
    error?: string
  }> {
    return getAPIClient().get(`/api/agents/pipeline/status/${taskId}`)
  },
}

export const createSSEListener = (
  workshopId: string,
  agentType: AgentType,
  onChunk: (chunk: string) => void,
  onComplete: (artifact: Artifact) => void,
  onError: (error: string) => void,
): (() => void) => {
  const eventSource = new EventSource(
    `/api/agents/${agentType}/stream?workshopId=${workshopId}`,
  )

  eventSource.onmessage = (event) => {
    const data = JSON.parse(event.data)
    if (data.type === 'chunk') {
      onChunk(data.content)
    } else if (data.type === 'complete') {
      onComplete(data.artifact)
      eventSource.close()
    }
  }

  eventSource.onerror = (error) => {
    onError('Streaming connection failed')
    eventSource.close()
  }

  return () => {
    eventSource.close()
  }
}
