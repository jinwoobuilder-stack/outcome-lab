import { create } from 'zustand'

export type AgentStatus = 'idle' | 'running' | 'complete' | 'error'
export type AgentType = 'journey' | 'persona' | 'prd' | 'research' | 'narrative' | 'builder'

export interface PainPoint {
  id: string
  title: string
  description: string
  severity: 'critical' | 'high' | 'medium' | 'low'
  frequency: number
  sentimentScore: number
  quote?: string
  sourceChannels: string[]
  evidence: string[]
}

export interface Agent {
  id: AgentType
  name: string
  role: string
  model: string
  status: AgentStatus
  lastRun?: Date
  error?: string
}

export interface Workshop {
  id: string
  name: string
  industry: string
  description?: string
  painPoints: PainPoint[]
  status: 'draft' | 'in-progress' | 'complete'
  createdAt: Date
  updatedAt: Date
}

export interface Artifact {
  id: string
  type: AgentType
  content: string
  metadata?: Record<string, any>
  createdAt: Date
}

interface WorkshopState {
  currentWorkshop: Workshop | null
  agents: Record<AgentType, Agent>
  artifacts: Record<AgentType, Artifact | null>
  selectedPainPoint: PainPoint | null
  knowledgeBaseStatus: 'disconnected' | 'connecting' | 'connected' | 'error'
  knowledgeBaseError?: string
  signalCount: number
  pipelineProgress: number

  // Workshop actions
  setCurrentWorkshop: (workshop: Workshop | null) => void
  updateWorkshop: (updates: Partial<Workshop>) => void

  // Agent actions
  setAgentStatus: (agentType: AgentType, status: AgentStatus, error?: string) => void
  getAgentStatus: (agentType: AgentType) => AgentStatus

  // Artifact actions
  setArtifact: (type: AgentType, artifact: Artifact) => void
  getArtifact: (type: AgentType) => Artifact | null

  // Pain point actions
  setPainPoints: (painPoints: PainPoint[]) => void
  addPainPoint: (painPoint: PainPoint) => void
  removePainPoint: (id: string) => void
  setSelectedPainPoint: (painPoint: PainPoint | null) => void

  // Knowledge base actions
  setKnowledgeBaseStatus: (status: 'disconnected' | 'connecting' | 'connected' | 'error', error?: string) => void

  // Signal actions
  setSignalCount: (count: number) => void

  // Pipeline actions
  setPipelineProgress: (progress: number) => void

  // Reset
  reset: () => void
}

const initialAgents: Record<AgentType, Agent> = {
  journey: {
    id: 'journey',
    name: 'Journey Agent',
    role: 'Maps user experience from pain to outcome',
    model: 'Claude Opus',
    status: 'idle',
  },
  persona: {
    id: 'persona',
    name: 'Persona Agent',
    role: 'Synthesizes user archetypes',
    model: 'Claude Opus',
    status: 'idle',
  },
  prd: {
    id: 'prd',
    name: 'PRD Agent',
    role: 'Drafts product requirements',
    model: 'Claude Sonnet',
    status: 'idle',
  },
  research: {
    id: 'research',
    name: 'Research Agent',
    role: 'Analyzes competitive landscape',
    model: 'Claude Opus',
    status: 'idle',
  },
  narrative: {
    id: 'narrative',
    name: 'Narrative Agent',
    role: 'Crafts working-backwards narratives',
    model: 'Claude Sonnet',
    status: 'idle',
  },
  builder: {
    id: 'builder',
    name: 'Builder Agent',
    role: 'Generates live code preview',
    model: 'Claude Opus',
    status: 'idle',
  },
}

export const useWorkshopStore = create<WorkshopState>((set, get) => ({
  currentWorkshop: null,
  agents: initialAgents,
  artifacts: {
    journey: null,
    persona: null,
    prd: null,
    research: null,
    narrative: null,
    builder: null,
  },
  selectedPainPoint: null,
  knowledgeBaseStatus: 'disconnected',
  signalCount: 0,
  pipelineProgress: 0,

  setCurrentWorkshop: (workshop) => {
    set({ currentWorkshop: workshop })
  },

  updateWorkshop: (updates) => {
    set((state) => {
      if (!state.currentWorkshop) return state
      return {
        currentWorkshop: {
          ...state.currentWorkshop,
          ...updates,
          updatedAt: new Date(),
        },
      }
    })
  },

  setAgentStatus: (agentType, status, error) => {
    set((state) => ({
      agents: {
        ...state.agents,
        [agentType]: {
          ...state.agents[agentType],
          status,
          lastRun: new Date(),
          error,
        },
      },
    }))
  },

  getAgentStatus: (agentType) => {
    return get().agents[agentType]?.status || 'idle'
  },

  setArtifact: (type, artifact) => {
    set((state) => ({
      artifacts: {
        ...state.artifacts,
        [type]: artifact,
      },
    }))
  },

  getArtifact: (type) => {
    return get().artifacts[type]
  },

  setPainPoints: (painPoints) => {
    set((state) => {
      if (!state.currentWorkshop) return state
      return {
        currentWorkshop: {
          ...state.currentWorkshop,
          painPoints,
          updatedAt: new Date(),
        },
      }
    })
  },

  addPainPoint: (painPoint) => {
    set((state) => {
      if (!state.currentWorkshop) return state
      return {
        currentWorkshop: {
          ...state.currentWorkshop,
          painPoints: [...state.currentWorkshop.painPoints, painPoint],
          updatedAt: new Date(),
        },
      }
    })
  },

  removePainPoint: (id) => {
    set((state) => {
      if (!state.currentWorkshop) return state
      return {
        currentWorkshop: {
          ...state.currentWorkshop,
          painPoints: state.currentWorkshop.painPoints.filter((p) => p.id !== id),
          updatedAt: new Date(),
        },
      }
    })
  },

  setSelectedPainPoint: (painPoint) => {
    set({ selectedPainPoint: painPoint })
  },

  setKnowledgeBaseStatus: (status, error) => {
    set({ knowledgeBaseStatus: status, knowledgeBaseError: error })
  },

  setSignalCount: (count) => {
    set({ signalCount: count })
  },

  setPipelineProgress: (progress) => {
    set({ pipelineProgress: Math.min(100, Math.max(0, progress)) })
  },

  reset: () => {
    set({
      currentWorkshop: null,
      agents: initialAgents,
      artifacts: {
        journey: null,
        persona: null,
        prd: null,
        research: null,
        narrative: null,
        builder: null,
      },
      selectedPainPoint: null,
      knowledgeBaseStatus: 'disconnected',
      signalCount: 0,
      pipelineProgress: 0,
    })
  },
}))
