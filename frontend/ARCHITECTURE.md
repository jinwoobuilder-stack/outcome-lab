# Outcome.Lab Frontend - Architecture Guide

## Overview

Outcome.Lab is a production-grade React frontend for an agentic business discovery tool. It orchestrates 6 specialized AI sub-agents (JourneyAgent, PersonaAgent, PRDAgent, ResearchAgent, NarrativeAgent, BuilderAgent) to transform customer pain points into shippable MVPs.

## Core Design Principles

1. **Agentic Orchestration**: Each tab is powered by a dedicated Claude Opus/Sonnet agent with streaming response support
2. **Editorial Aesthetic**: Stone/amber color palette with serif headings—feels like McKinsey meets Notion, not generic SaaS
3. **Real-time Synthesis**: Server-Sent Events for live artifact generation with progress indication
4. **Type-Safe State**: Zustand stores with full TypeScript coverage for workshop, agent, and auth state
5. **Knowledge Base Context**: Optional injection of VoC data lake insights into agent prompts

## Application Flow

### 1. Authentication
- Login page with Cognito integration (mock in demo)
- Token stored in auth store with session persistence
- ProtectedRoute wrapper guards authenticated pages

### 2. Workshop Selection
- Dashboard lists all workshops with metadata
- Create new workshop modal
- Each workshop contains 1-N pain points from VoC data lake

### 3. Main Workspace (6-Tab Layout)
```
Left Sidebar:
  - Pain Points Panel (selectable, expandable with evidence)
  - Sub-Agent Mesh (status indicators for all 6 agents)
  - Knowledge Base connection status

Main Area:
  - Numbered tabs 01-06
  - Tab-specific content powered by agents
  - Progress indicators while agents run
  - Edit-in-place for generated content

Header:
  - Workshop name/industry
  - Signal count from VoC data lake
  - "Deploy Stack" button

Footer:
  - AWS infrastructure badge (RDS, S3, Lambda, DynamoDB)
```

### 4. Agent Execution Flow

**Manual Trigger**:
1. User clicks "Regenerate" on a tab
2. Agent status → "running"
3. Request sent to backend: `POST /api/agents/{type}/generate`
4. Streaming response via SSE
5. UI updates with streamed chunks
6. On completion: artifact stored in workshopStore
7. Agent status → "complete"

**Full Pipeline**:
1. User clicks "Run Full Pipeline"
2. Sequential execution: Journey → Persona → PRD → Research → Narrative → Builder
3. Progress bar shows overall completion
4. Each agent may reference previous artifacts for context
5. Final MVP is live-preview ready

## State Architecture

### Zustand Stores

**authStore.ts**
```typescript
{
  user: AuthUser | null
  token: string | null
  isAuthenticated: boolean
  isLoading: boolean
  error: string | null
}
```
- Persisted to localStorage
- Used to inject Authorization header into all API calls

**configStore.ts**
```typescript
{
  config: RuntimeConfig | null
  isLoading: boolean
  error: string | null
}
```
- Loads from `/config.json` on app init
- Falls back to environment variables
- Centralizes API URLs, Cognito settings, environment detection

**workshopStore.ts**
```typescript
{
  currentWorkshop: Workshop
  agents: Record<AgentType, Agent> // 6 agents with status + lastRun
  artifacts: Record<AgentType, Artifact | null> // Generated content per agent
  selectedPainPoint: PainPoint | null
  knowledgeBaseStatus: 'connected' | 'connecting' | 'disconnected' | 'error'
  signalCount: number
  pipelineProgress: number
}
```
- Single source of truth for workshop context
- Reactive updates trigger component re-renders
- No persistence (loaded from API on workshop selection)

## Data Flow

### Query → Component → Store → UI

1. **TanStack Query** fetches data from API
2. Component subscribes to relevant store slices
3. Store updates trigger Zustand subscribers
4. UI re-renders with latest data
5. **SSE Streaming** updates store in real-time during agent execution

Example (AsIsToBeView):
```
user clicks "Regenerate"
  → setAgentStatus('journey', 'running')
  → API call starts streaming
  → onChunk() updates UI incrementally
  → onComplete() saves artifact to store
  → component re-renders with new content
```

## Component Hierarchy

```
App (Router setup)
└── Layout (Authenticated wrapper)
    ├── Sidebar
    │   ├── PainPointSelector
    │   ├── AgentPanel (6 agent cards)
    │   └── KB status
    ├── Header
    │   └── WorkshopControls (Pipeline buttons)
    ├── Main Area (Outlet for active tab)
    │   ├── AsIsToBeView
    │   ├── PersonaView
    │   ├── PRDView
    │   ├── ResearchView
    │   ├── PRFAQView
    │   └── MVPView
    └── Footer (Infrastructure badge)
```

## API Contract

### Agents Endpoints

**Generate Artifact**
```
POST /api/agents/{type}/generate
Body: {
  workshopId: string
  painPoints: string[]
  industry: string
  useKnowledgeBase?: boolean
  previousArtifacts?: Record<string, any>
}
Response: Artifact {
  id: string
  type: AgentType
  content: string
  metadata?: Record<string, any>
  createdAt: Date
}
```

**Stream Response** (SSE)
```
GET /api/agents/{type}/stream?workshopId=...
Headers: Authorization: Bearer <token>

Server sends:
data: {"type":"chunk","content":"..."}
data: {"type":"chunk","content":"..."}
data: {"type":"complete","artifact":{...}}
```

**Result Cache**
```
GET /api/agents/{type}/result?workshopId=...
Response: Artifact | null
```

### Workshop Endpoints

**CRUD Operations**
```
GET    /api/workshops              List all
POST   /api/workshops              Create new
GET    /api/workshops/:id          Get one
PUT    /api/workshops/:id          Update
DELETE /api/workshops/:id          Delete

GET    /api/workshops/:id/stats    Metadata
```

### Knowledge Base Endpoints

**Query**
```
GET /api/kb/query?q=...&industry=...&limit=5
Response: KBQueryResult[]
```

**Status**
```
GET /api/kb/status
Response: {
  status: 'connected' | 'disconnected'
  lastSync?: string
  dataSourceCount: number
  documentCount: number
}
```

## Styling System

### Color Tokens

**Primary: Stone** (Neutral backgrounds)
- stone-950: Darkest (page bg)
- stone-900: Cards, panels
- stone-800: Inputs, hover states
- stone-700: Borders
- stone-600: Subtle text
- stone-400-100: Text hierarchy

**Accent: Amber** (CTAs, highlights)
- amber-500: Primary action buttons
- amber-400: Hover/active states
- amber-600-700: Darker accents

**Domain-Specific**:
- **Rose**: As-Is state (current pain)
- **Emerald**: To-Be state (target outcome)
- **Blue**: Personas
- **Violet**: Research
- **Indigo**: PR-FAQ
- **Emerald**: MVP/Code

### Typography

**Headings** (Georgia, serif)
- h1: text-5xl
- h2: text-4xl
- h3: text-3xl
- h4: text-2xl
- h5: text-xl
- h6: text-lg

**Body** (system-ui, sans-serif)
- Default: text-base (16px)
- Reduced: text-sm (14px)
- Small: text-xs (12px)

**Mono** (ui-monospace)
- Code blocks, API responses
- text-xs, font-mono

### Spacing

4px baseline with 8, 16, 24, 32, 40, 48px multiples
Implemented via Tailwind's standard spacing scale

## Performance Optimizations

1. **Code Splitting**
   - Pages lazy-loaded with React.lazy()
   - Route-based bundle splitting with Vite
   - Vendor chunks: react, query, ui

2. **Query Caching**
   - 5-minute stale time (data is fresh for 5min)
   - 10-minute garbage collection (remove unused queries)
   - Workshop queries cached per ID

3. **Component Memoization**
   - PainPointSelector memoized (prevents re-renders)
   - AgentPanel memoized (status updates don't re-render siblings)

4. **Type Checking**
   - Full TypeScript compilation pre-build
   - Strict mode enabled (no implicit any)
   - Catches errors at dev time, not runtime

## Security Measures

1. **Authentication**
   - Token stored in auth store (not localStorage for XSS protection)
   - Cognito integration for production
   - ProtectedRoute guards all authenticated pages

2. **API Security**
   - Bearer token injected in Authorization header
   - No credentials in URLs or body
   - CORS configured server-side

3. **XSS Protection**
   - React auto-escapes all string interpolations
   - User-generated content (edits) sanitized server-side
   - No dangerouslySetInnerHTML usage

4. **Environment Variables**
   - No secrets in code (config loaded from /config.json)
   - VITE_ prefix for client-side exposure
   - .env.local gitignored

## Streaming Implementation

The app supports real-time agent responses via Server-Sent Events:

```typescript
// Create listener
const unsubscribe = createSSEListener(
  workshopId,
  'journey',
  (chunk) => {
    // Streaming chunk arrived
    appendToUI(chunk)
  },
  (artifact) => {
    // Generation complete
    saveToStore(artifact)
    updateAgentStatus('complete')
  },
  (error) => {
    // Stream error
    updateAgentStatus('error', error)
  }
)

// Later: cleanup
unsubscribe()
```

Server sends:
```
data: {"type":"chunk","content":"The user journey..."}
data: {"type":"chunk","content":" begins with frustration..."}
data: {"type":"complete","artifact":{...full artifact...}}
```

## Testing Strategy

**Recommended Test Coverage**:

1. **Unit Tests** (Jest)
   - Store logic (Zustand)
   - Utility functions
   - API client error handling

2. **Component Tests** (React Testing Library)
   - Layout rendering
   - Protected routes
   - Form submissions
   - Loading states

3. **E2E Tests** (Playwright)
   - Login flow
   - Create workshop
   - Run agents
   - Tab navigation

4. **Visual Regression** (Percy/Chromatic)
   - Color palette adherence
   - Typography hierarchy
   - Responsive breakpoints

## Deployment Checklist

- [ ] Environment variables configured
- [ ] API base URL points to production backend
- [ ] Cognito domain and client ID configured
- [ ] Build succeeds with `npm run build`
- [ ] No warnings in production build
- [ ] Bundle size analyzed (target: <300KB gzipped)
- [ ] Cache headers configured (index.html: no-cache, assets: immutable)
- [ ] CORS headers allow frontend domain
- [ ] SSL/TLS enabled on API
- [ ] Error tracking (e.g., Sentry) integrated
- [ ] Analytics instrumented (e.g., Mixpanel)
- [ ] CDN configured for static assets
- [ ] Performance budgets monitored

## Future Enhancements

1. **Persona Builder**: Interactive UI to create/refine personas
2. **Artifact Versioning**: Compare older agent outputs
3. **Collaboration**: Multi-user workshop editing
4. **Custom Themes**: User-selected color palettes
5. **Mobile App**: React Native version
6. **Offline Mode**: Local artifact caching
7. **Webhooks**: Real-time updates via WebSocket
8. **AI-Powered Editing**: Suggestions based on KB
9. **Export Formats**: HTML, Markdown, Figma, Notion
10. **Analytics Dashboard**: Workshop metrics and agent performance

## Troubleshooting

### Agent appears stuck in "running"
- Check browser console for SSE errors
- Verify API endpoint accessible
- Check Authorization header in network tab

### Artifacts not saving
- Verify API response includes full artifact object
- Check workshop ID matches current context
- Ensure token hasn't expired

### Knowledge Base not connecting
- Check KB status endpoint responds
- Verify industry field populated
- Check VoC Data Lake is running upstream

### Build fails with type errors
- Run `npm run type-check` to see all errors
- Ensure all imports have proper @/ alias
- Check store types match component usage

## References

- React 19 Docs: https://react.dev
- Tailwind CSS 4: https://tailwindcss.com
- Zustand: https://github.com/pmndrs/zustand
- TanStack Query: https://tanstack.com/query
- Vite: https://vitejs.dev
- TypeScript: https://www.typescriptlang.org
