# Outcome.Lab Frontend - Quick Start Guide

Get the Outcome.Lab frontend running in 5 minutes.

## Prerequisites

- Node.js 18+ installed
- npm or pnpm available
- Backend API running at `http://localhost:3000` (or configured endpoint)

## Installation

```bash
cd frontend
npm install
```

## Configuration

Create a `.env.local` file:

```bash
cp .env.example .env.local
```

For local development, the defaults should work:
```env
VITE_API_BASE_URL=http://localhost:3000
VITE_ENVIRONMENT=development
```

## Start Development Server

```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

## Demo Credentials

For the mock login page, use any email/password combination:
- Email: `demo@example.com`
- Password: `anything`

(The login is mocked for demo purposes; configure Cognito for production.)

## Project Layout

```
src/
├── pages/           Main tab pages (6 views)
├── components/      Shared UI components
├── store/           Zustand state (auth, workshop, config)
├── api/             API client functions
└── services/        Streaming and utilities
```

## Key Files to Know

- **src/App.tsx** - Router setup and lazy loading
- **src/store/workshopStore.ts** - Central state for agents and artifacts
- **src/api/agents.ts** - Agent generation endpoints
- **src/components/Layout/index.tsx** - Main page layout with sidebar
- **src/pages/Workshop/index.tsx** - Tab navigation

## Common Tasks

### View a specific tab

Navigate directly: `http://localhost:5173/workshop/123/asis-tobe`

Tab routes:
- `asis-tobe` - As-Is/To-Be Journey
- `persona` - User Personas
- `prd` - Product Requirements
- `research` - Market Research
- `prfaq` - Press Release & FAQ
- `mvp` - MVP Builder

### Add a new component

1. Create `src/components/MyComponent/index.tsx`
2. Export named component
3. Import in parent page
4. Follow existing component patterns (props, className, etc.)

### Update API endpoints

Edit the relevant file in `src/api/`:
- `agents.ts` - Agent generation
- `workshops.ts` - Workshop CRUD
- `knowledgeBase.ts` - KB queries

All use `getAPIClient()` for consistent auth/error handling.

### Modify the color scheme

Edit `tailwind.config.js` and `src/index.css`:
- Update stone/amber tokens
- Add new colors in `theme.extend.colors`
- Test in browser dev tools

### Stream agent responses

Use the `createSSEListener` function:

```typescript
import { createSSEListener } from '@/api/agents'

const unsubscribe = createSSEListener(
  workshopId,
  'journey', // agent type
  (chunk) => console.log('Chunk:', chunk),
  (artifact) => console.log('Done:', artifact),
  (error) => console.log('Error:', error)
)
```

## Build for Production

```bash
npm run build
```

Output in `dist/` directory. Test locally with:

```bash
npm run preview
```

## Troubleshooting

### "Cannot find module '@/...'?"
- Make sure paths are relative to `src/`
- Check `tsconfig.app.json` has correct paths

### API calls failing?
- Verify backend is running on configured port
- Check browser Network tab for actual URL
- Ensure `VITE_API_BASE_URL` is set correctly

### Styles not applying?
- Rebuild CSS: `npm run dev` (Tailwind watches automatically)
- Check class names spelled correctly
- Clear browser cache (Cmd+Shift+R)

### Type errors?
- Run `npm run type-check` to see all errors
- Check function signatures match API types
- Import types from correct files

## Next Steps

1. **Connect to real backend**: Update `VITE_API_BASE_URL` in `.env.local`
2. **Integrate Cognito**: Add Cognito config to `.env.local` and update login flow
3. **Hook up agents**: Implement actual API calls in `api/agents.ts`
4. **Test streaming**: Verify SSE events working end-to-end
5. **Deploy**: Push to Vercel, Netlify, or S3 + CloudFront

## Documentation

- Full README: [README.md](./README.md)
- Architecture details: [ARCHITECTURE.md](./ARCHITECTURE.md)
- Tech stack: [package.json](./package.json)

## Getting Help

- Check TypeScript errors: `npm run type-check`
- Debug in DevTools: F12 in browser
- Check API responses: Network tab in DevTools
- Review store state: Add logging to Zustand actions

## Git Workflow

```bash
# Create a feature branch
git checkout -b feature/agent-streaming

# Make changes, commit
git add .
git commit -m "feat: add SSE streaming for agents"

# Push and create PR
git push origin feature/agent-streaming
```

---

You're all set! The frontend is ready for development. Start by exploring the existing pages to understand the patterns, then begin connecting real API endpoints.
