# Outcome.Lab Frontend

A production-grade React frontend for the Outcome.Lab business discovery workshop tool. Built with React 19, Vite, Tailwind CSS 4, Zustand, and TanStack Query.

## Architecture

The frontend implements a modern, agentic approach to product discovery:

- **6 Specialized Tabs**: Each powered by an AI sub-agent (JourneyAgent, PersonaAgent, PRDAgent, ResearchAgent, NarrativeAgent, BuilderAgent)
- **Stone/Amber Color Palette**: Editorial, professional aesthetic reminiscent of premium consulting tools
- **Real-time Streaming**: Server-Sent Events (SSE) for live agent responses
- **Knowledge Base Integration**: Optional context injection for industry-specific enrichment

## Tech Stack

- **React 19** - UI framework
- **Vite** - Build tool and dev server
- **TypeScript** - Type safety
- **Tailwind CSS 4** - Utility-first styling
- **Zustand** - State management
- **TanStack Query** - Server state management and caching
- **React Router DOM** - Client-side routing
- **Lucide React** - Icon library

## Project Structure

```
src/
├── api/                  # API client and data fetching
│   ├── client.ts        # Base API client with auth
│   ├── agents.ts        # Agent-specific endpoints
│   ├── workshops.ts     # Workshop CRUD operations
│   └── knowledgeBase.ts # Knowledge base queries
├── components/          # Reusable UI components
│   ├── Layout/          # Main application layout
│   ├── ProtectedRoute/  # Auth-gated routes
│   ├── AgentPanel/      # Sub-agent mesh visualization
│   └── ...
├── pages/              # Full-page components
│   ├── Login/          # Authentication
│   ├── Dashboard/      # Workshop list
│   ├── Workshop/       # Main workspace container
│   ├── AsIsToBe/       # Journey mapping tab
│   ├── Persona/        # User personas tab
│   ├── PRD/            # Product requirements tab
│   ├── Research/       # Competitive analysis tab
│   ├── PRFAQ/          # Press release & FAQ tab
│   └── MVP/            # Code generation tab
├── store/              # Zustand state stores
│   ├── authStore.ts    # Authentication state
│   ├── configStore.ts  # Runtime configuration
│   └── workshopStore.ts # Workshop and agent state
├── services/           # Service layer
│   └── stream.ts       # SSE streaming utilities
├── lib/                # Utilities
│   └── utils.ts        # Helper functions
├── App.tsx             # Root component with routing
├── main.tsx            # Application entry point
└── index.css           # Global styles

```

## Getting Started

### Prerequisites

- Node.js 18+
- npm or pnpm

### Installation

```bash
cd frontend
npm install
```

### Environment Setup

Copy `.env.example` to `.env.local` and update with your configuration:

```bash
cp .env.example .env.local
```

```env
VITE_API_BASE_URL=http://localhost:3000
VITE_COGNITO_CLIENT_ID=your_client_id
VITE_COGNITO_USER_POOL_ID=your_user_pool_id
VITE_COGNITO_REGION=us-east-1
VITE_COGNITO_DOMAIN=your_domain
VITE_ENVIRONMENT=development
```

### Development Server

```bash
npm run dev
```

The application will be available at `http://localhost:5173`.

### Building for Production

```bash
npm run build
```

Output is generated in the `dist/` directory.

### Preview Production Build

```bash
npm run preview
```

## Features

### 1. As-Is/To-Be Journey Map
- Split-view comparison of current vs. target user experience
- Quantified metrics for both states
- Evidence chain linking to source pain points
- Editable narratives with KB enrichment

### 2. User Personas
- Grid of synthesized user archetypes
- Expandable persona cards with behaviors, goals, and pain points
- Weighted distribution showing user segment sizes
- Industry benchmark integration

### 3. Product Requirements Document
- Structured sections: Problem, Target Outcome, Success Metrics, Must-Have, Nice-to-Have, Out of Scope
- Inline evidence references to customer feedback
- Editable content with save functionality
- Export to DOCX capability

### 4. Market & Competitive Research
- Categorized research cards (Competitive, Behavioral, Market, Internal)
- Source attribution and full-text expansion
- Knowledge Base integration for industry benchmarks
- Manual source addition

### 5. Press Release & FAQ
- Working-backwards narrative format
- "For Immediate Release" press release
- Q&A section grounded in customer feedback
- Export capability

### 6. MVP Builder
- Step-by-step code generation visualization
- Real-time build progress tracking
- Live code preview with mock browser chrome
- Generated code display with copy-to-clipboard
- Kiro integration for enhanced preview

## State Management

### Zustand Stores

**authStore**: User authentication state
- Current user, token, auth status
- Login/logout operations
- Session persistence

**configStore**: Runtime configuration
- API base URLs
- Cognito settings
- Environment detection

**workshopStore**: Workshop and agent state
- Current workshop context
- Per-agent status tracking
- Generated artifacts (one per agent)
- Pain points and knowledge base connection
- Pipeline progress

## API Integration

All API calls go through a centralized client with:
- Automatic Cognito token injection
- Error handling and retry logic
- Request timeout management
- Proper Content-Type headers

### Key Endpoints

```
POST   /api/agents/{type}/generate     Generate artifact for agent
GET    /api/agents/{type}/result       Retrieve cached artifact
GET    /api/agents/{type}/stream       SSE stream for live generation
POST   /api/agents/pipeline/run        Trigger full pipeline
GET    /api/agents/pipeline/status/:id Monitor pipeline progress

GET    /api/workshops                  List workshops
POST   /api/workshops                  Create workshop
GET    /api/workshops/:id              Get workshop
PUT    /api/workshops/:id              Update workshop

GET    /api/kb/query                   Query knowledge base
GET    /api/kb/status                  Check KB connection
POST   /api/kb/sync                    Trigger KB sync
```

## Streaming Support

Real-time agent responses use Server-Sent Events:

```typescript
const unsubscribe = createSSEListener(
  workshopId,
  'journey',
  (chunk) => { /* Update UI with chunk */ },
  (artifact) => { /* Handle completion */ },
  (error) => { /* Handle error */ }
)
```

## Styling

### Design System

The app uses a **stone/amber color palette** with serif headings and sans-serif body text for an editorial, premium consulting feel.

**Color Tokens**:
- **Stone**: Neutral backgrounds and borders (stone-50 to stone-950)
- **Amber**: Primary accent color for CTAs and highlights (amber-50 to amber-950)
- **Domain-specific**: Rose (As-Is), Emerald (To-Be), Blue (Personas), etc.

**Typography**:
- Headings: Georgia (serif)
- Body: system-ui (sans-serif)
- Mono: ui-monospace

**Spacing**: 4px baseline with 8px, 16px, 24px multiples

### Component Classes

Tailwind CSS class utilities for common patterns:
- `.btn-primary`, `.btn-secondary`, `.btn-ghost` - Buttons
- `.card`, `.card-hover`, `.panel` - Containers
- `.badge`, `.badge-success`, `.badge-warning`, etc. - Status indicators
- `.input-field`, `.textarea-field` - Form controls
- `.prose-dark` - Text content

## Performance Optimizations

- **Code splitting**: Lazy-loaded pages with route-based chunks
- **Query caching**: 5-minute stale time, 10-minute garbage collection
- **Vendor bundling**: Separate chunks for React, Query, UI dependencies
- **Image optimization**: None currently; can be added with image processing
- **Type safety**: Full TypeScript compilation with strict mode

## Testing

Currently no test files included. Recommended additions:
- Unit tests for utility functions (Jest + React Testing Library)
- Component tests for complex UI logic
- E2E tests for main user flows (Playwright/Cypress)

## Security

- **No secrets in code**: All credentials via environment variables
- **Auth token management**: Automatic injection, proper refresh handling
- **CORS**: Configured per API client
- **XSS protection**: React's built-in escaping
- **CSRF**: Token passed in Authorization header

## Known Limitations & TODOs

- [ ] Real database integration (currently mock data in some components)
- [ ] Persistent artifact editing (edits not saved to backend)
- [ ] Real streaming implementation from backend
- [ ] Image/avatar support in personas
- [ ] Full Cognito integration with sign-up flows
- [ ] Accessibility improvements (ARIA labels, keyboard navigation)
- [ ] Mobile responsiveness polish
- [ ] Dark mode toggle (currently dark-only)
- [ ] Analytics and error tracking

## Contributing

When adding new features:

1. Keep components focused and composable
2. Use the Zustand stores for shared state
3. Place API calls in the `api/` folder
4. Follow the stone/amber design system
5. Add TypeScript types for all props and responses
6. Update this README with new endpoints/features

## Deployment

The frontend is built as a static SPA suitable for:
- AWS S3 + CloudFront
- Vercel
- Netlify
- Any static hosting service

Remember to:
- Set proper cache headers for `index.html` (no-cache)
- Set aggressive caching for `/assets/*` (immutable)
- Configure environment variables per deployment
- Test production build locally before deploying

## License

Proprietary - Outcome.Lab
