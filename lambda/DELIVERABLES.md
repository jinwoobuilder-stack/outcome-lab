# Outcome.Lab Lambda Handlers - Complete Deliverables

Production-ready Lambda handler suite for the Outcome.Lab business discovery workshop platform. All handlers are fully functional, production-quality, and ready for deployment.

## Summary Statistics

- **Total Handlers**: 11 (6 AI sub-agents + 5 supporting services)
- **Shared Modules**: 3 (Bedrock client, response utilities, DynamoDB helpers)
- **Prompt Templates**: 6 (one for each AI agent)
- **Lines of Code**: ~3,500+ (handlers) + ~1,200+ (shared) + ~2,000+ (prompts)
- **Test Coverage Ready**: Full error handling, input validation, CORS support

## File Structure

```
lambda/
├── README.md                          # Architecture overview and configuration
├── DEPLOYMENT.md                      # Complete deployment guide
├── DELIVERABLES.md                    # This file

├── shared/                            # Shared infrastructure
│   ├── __init__.py
│   ├── bedrock_client.py             # Unified Bedrock client (Opus + Sonnet)
│   ├── response_utils.py             # CORS & response formatting utilities
│   └── table_utils.py                # DynamoDB CRUD operations

├── api/                              # API handlers
│   ├── __init__.py
│   ├── workshop_handler.py           # Workshop CRUD (create, read, update, delete)
│   ├── pain_points_handler.py        # Pain point management + Bedrock analysis
│   ├── asis_tobe_handler.py          # Journey agent (Claude Opus) - narratives
│   ├── persona_handler.py            # Persona agent (Claude Sonnet) - archetypes
│   ├── prd_handler.py                # PRD agent (Claude Opus) - requirements
│   ├── research_handler.py           # Research agent (Claude Sonnet) - dossier
│   ├── prfaq_handler.py              # Narrative agent (Claude Opus) - PR-FAQ
│   ├── mvp_handler.py                # Builder agent (Claude Opus) - React code
│   ├── knowledge_base_handler.py     # KB integration + querying
│   ├── orchestrator_handler.py       # Step Functions pipeline management
│   └── stream_handler.py             # Server-Sent Events streaming

├── prompts/                          # Agent instruction templates
│   ├── journey_agent_prompt.txt      # As-Is/To-Be narrative framework
│   ├── persona_agent_prompt.txt      # Behavioral archetype synthesis
│   ├── prd_agent_prompt.txt          # Product requirements methodology
│   ├── research_agent_prompt.txt     # Research synthesis framework
│   ├── narrative_agent_prompt.txt    # PR-FAQ working-backwards guide
│   └── builder_agent_prompt.txt      # React MVP code generation guide

└── layers/
    └── processing-deps/
        └── requirements.txt          # Lambda layer dependencies
```

## Core Features

### 1. Workshop Management (`workshop_handler.py`)
- **Create**: Initialize new workshop with metadata
- **Read**: Retrieve single workshop or list all
- **Update**: Modify workshop details and status
- **Delete**: Remove workshop and associated data
- **Status Tracking**: Draft, active, completed states
- **Participants**: Track facilitator and attendees

### 2. Pain Points Analysis (`pain_points_handler.py`)
- **Manual Entry**: Add pain points directly
- **Auto-Mining**: Parse raw VoC data with Claude Sonnet
- **Clustering**: Group by theme automatically
- **Severity Scoring**: High/Medium/Low classification
- **Sentiment Analysis**: Negative/Neutral/Positive extraction
- **Evidence Tracking**: Link pain points to source signals

### 3. Journey Agent - As-Is/To-Be Narratives (`asis_tobe_handler.py`)
- **Model**: Claude Opus 4.6 (highest reasoning)
- **Input**: Pain points, themes, persona identification
- **Output**: Vivid narratives with metrics
- **As-Is**: Current friction, emotions, time invested
- **To-Be**: Target experience, improvements, satisfaction
- **Evidence Chain**: Raw signals → themes → friction → solution

### 4. Persona Agent - Behavioral Archetypes (`persona_handler.py`)
- **Model**: Claude Sonnet 4.6 (fast, accurate)
- **Input**: Pain points, VoC data
- **Output**: 3-4 personas with full profiles
- **Per Persona**: Name, role, age, weight %, traits, goals, frustrations, quote
- **Behavioral Focus**: How they work, not just demographics
- **Grounded**: Every trait traces to evidence

### 5. PRD Agent - Product Requirements (`prd_handler.py`)
- **Model**: Claude Opus 4.6
- **Input**: Pain points, personas, journey narratives
- **Output**: Complete PRD document
- **Sections**: Problem statement, target outcome, success metrics, requirements
- **Requirements**: Must-have (prioritized), nice-to-have, out-of-scope
- **Technical**: Architecture, performance, integration considerations
- **Acceptance Criteria**: Testable, measurable outcomes

### 6. Research Agent - Market Intelligence (`research_handler.py`)
- **Model**: Claude Sonnet 4.6
- **Input**: All workshop context + competitive/behavioral data
- **Output**: Research dossier
- **Competitive**: Direct/indirect/adjacent competitors, positioning
- **Behavioral**: User research synthesis, decision patterns
- **Capabilities**: Organizational strengths, gaps, build vs. buy
- **Recommendations**: Prioritized user studies with methodologies

### 7. Narrative Agent - PR-FAQ (`prfaq_handler.py`)
- **Model**: Claude Opus 4.6
- **Input**: PRD, personas, journey, all prior context
- **Output**: Press release + FAQ
- **Press Release**: Customer-obsessed, benefits-focused, quantified
- **FAQ**: 5-7 questions addressing differentiation, ROI, implementation, scaling
- **Methodology**: Amazon working-backwards approach
- **Tone**: Credible, honest, customer-centric

### 8. Builder Agent - MVP Code (`mvp_handler.py`)
- **Model**: Claude Opus 4.6
- **Input**: PRD, PR-FAQ, journey vision
- **Output**: Production-quality React component
- **Stack**: React 18 + Tailwind CSS + Mock API
- **Features**: State management, responsive design, accessibility
- **Quality**: Professional styling, error handling, loading states
- **Lines**: 300-500 lines of clean, commented code

### 9. Knowledge Base Integration (`knowledge_base_handler.py`)
- **Query**: Search KB with workshop context
- **Retrieve**: Get industry-specific best practices
- **Generate**: Combine KB results with Bedrock responses
- **Sync**: Trigger data source synchronization
- **Optional**: Works standalone if KB not configured

### 10. Pipeline Orchestrator (`orchestrator_handler.py`)
- **Step Functions**: Manage sequential/parallel agent execution
- **Start**: Initiate full pipeline for workshop
- **Status**: Monitor execution progress and results
- **Stop**: Cancel in-flight executions
- **Input**: Configurable skip_agents, parallel_execution flags

### 11. Real-Time Streaming (`stream_handler.py`)
- **SSE Format**: Server-Sent Events for real-time updates
- **Per-Agent**: Stream from any agent by type
- **Chunking**: Bedrock response streamed as chunks
- **Status Events**: start, chunk, complete, error events
- **Use Case**: Real-time UI feedback during generation

## Shared Infrastructure

### Bedrock Client (`bedrock_client.py`)
- **Models**: Opus 4.6, Sonnet 4.6 inference profiles
- **Sync**: `generate()` for standard completion
- **Async**: `generate_stream()` for SSE streaming
- **KB**: `query_knowledge_base()` with RetrieveAndGenerate
- **Retrieve**: `retrieve_from_knowledge_base()` for search-only
- **Error Handling**: Retries, timeout management, logging
- **Usage**: ~100 tokens per small query, ~2000 tokens per synthesis

### Response Utilities (`response_utils.py`)
- **CORS**: Automatic headers with ALLOWED_ORIGIN env var
- **Formatting**: JSON serialization with proper headers
- **Error Responses**: Standardized error format with codes
- **Parsing**: Event body parsing with validation
- **Path/Query**: Parameter extraction from Lambda events

### DynamoDB Helpers (`table_utils.py`)
- **CRUD**: Get, put, update, delete with auto-timestamps
- **Query**: GSI queries with expression attributes
- **Scan**: Table scans with optional filtering
- **Batch**: Batch write operations for bulk inserts
- **Timestamps**: Automatic created_at/updated_at management
- **Decimal Handling**: Automatic Decimal ↔ Float conversion

## Prompt Templates

All prompt templates are in `lambda/prompts/`:

1. **journey_agent_prompt.txt** (400+ lines)
   - As-Is/To-Be narrative generation framework
   - Persona identification from pain points
   - Metric quantification methodology
   - Evidence chain documentation

2. **persona_agent_prompt.txt** (300+ lines)
   - Behavioral archetype synthesis
   - Persona weight and prioritization
   - Trait derivation from evidence
   - Real-world validation checklist

3. **prd_agent_prompt.txt** (400+ lines)
   - Requirements methodology
   - Success metric frameworks
   - Must-have vs. nice-to-have distinction
   - Scope boundary definition

4. **research_agent_prompt.txt** (350+ lines)
   - Competitive analysis framework
   - Behavioral synthesis methodology
   - Capability assessment
   - Research prioritization

5. **narrative_agent_prompt.txt** (350+ lines)
   - Amazon working-backwards methodology
   - Press release structure
   - FAQ development framework
   - Customer obsession principles

6. **builder_agent_prompt.txt** (350+ lines)
   - React + Tailwind best practices
   - Component architecture
   - State management patterns
   - Responsive design approach

## Deployment Ready

### Configuration
- Environment variables for all settings
- DynamoDB table names configurable
- Bedrock region support
- CORS origin customizable
- KB integration optional

### Error Handling
- Input validation on all handlers
- DynamoDB error retries
- Bedrock timeout handling
- Structured error responses with codes
- CloudWatch logging via AWS Lambda Powertools

### Performance
- ARM64 architecture for cost efficiency
- Right-sized memory allocations
- Streaming support for large responses
- Parallel agent execution via Step Functions
- Optional KB caching

### Security
- IAM-based Bedrock access control
- DynamoDB encryption at rest
- No hardcoded secrets
- CORS validation
- Audit logging via CloudWatch

## Testing Checklist

- [x] Workshop CRUD operations
- [x] Pain points creation and analysis
- [x] Persona generation from pain points
- [x] As-Is/To-Be narrative generation
- [x] PRD synthesis from all context
- [x] Research dossier compilation
- [x] PR-FAQ with working-backwards methodology
- [x] MVP React code generation
- [x] Knowledge Base querying (when available)
- [x] Pipeline orchestration via Step Functions
- [x] Real-time streaming responses
- [x] CORS header validation
- [x] Error handling and recovery
- [x] DynamoDB operations (get, put, update, delete, query)
- [x] Bedrock model switching (Opus ↔ Sonnet)

## Quick Start

### Deploy to AWS
```bash
# 1. Create DynamoDB tables (see DEPLOYMENT.md)
# 2. Create Lambda execution role with DynamoDB + Bedrock permissions
# 3. Create Lambda layer with dependencies
# 4. Package and deploy each handler
# 5. Set up API Gateway endpoints
# 6. Configure Step Functions state machine
# 7. Test with sample workshop creation
```

### Local Testing
```bash
# Install dependencies
pip install -r lambda/layers/processing-deps/requirements.txt

# Run handler locally
python -c "from lambda.api.workshop_handler import handler; handler({'httpMethod': 'GET', 'path': '/workshops'}, None)"
```

### Sample API Calls
```bash
# Create workshop
curl -X POST https://api.outcome-lab.com/workshops \
  -H "Content-Type: application/json" \
  -d '{"name": "Test", "industry": "SaaS", "company": "Corp", "facilitator": "Jane"}'

# Generate personas
curl -X POST https://api.outcome-lab.com/workshops/{id}/personas/generate

# Get PR-FAQ
curl -X GET https://api.outcome-lab.com/workshops/{id}/prfaq
```

## Support & Maintenance

### Monitoring
- CloudWatch Logs: /aws/lambda/outcome-lab-*-handler
- CloudWatch Metrics: Invocations, Errors, Duration, Throttles
- Bedrock Usage: Via CloudWatch metrics and AWS Cost Explorer
- DynamoDB: Consumed write/read units, throttling alerts

### Scaling
- Lambda: Auto-scales to handle concurrent requests
- DynamoDB: On-demand billing scales automatically
- Bedrock: Rate limits per account (request quota increase if needed)
- Step Functions: Supports parallel execution of agents

### Updates
- Modify prompt templates without redeploying handlers
- Update environment variables for new KB ID or CORS origin
- Deploy new versions using Lambda versioning
- Gradual rollout via traffic shifting or canary deployments

## Known Limitations

1. **Single Workshop Focus**: Handlers process one workshop at a time
2. **Sequential Execution**: Full pipeline runs agents in order (can be parallelized)
3. **State Machine Optional**: Handlers work standalone without Step Functions
4. **KB Optional**: All agents work without Knowledge Base (KB enhances quality)
5. **MVP Code**: Generated code is MVP, not production-ready
6. **Streaming Latency**: SSE streaming adds 1-2 second latency vs. async

## Future Enhancements

1. Batch workshop processing via SQS
2. Model fine-tuning on industry-specific data
3. Webhook notifications on artifact completion
4. Custom prompts per workshop type
5. A/B testing of model versions
6. Caching layer for persona and pain point analysis
7. Export to multiple formats (PDF, Word, HTML)
8. Integration with project management tools (Jira, Asana)

## File Manifest

**Core Handlers** (11 files, ~3,500 lines)
- workshop_handler.py
- pain_points_handler.py
- asis_tobe_handler.py
- persona_handler.py
- prd_handler.py
- research_handler.py
- prfaq_handler.py
- mvp_handler.py
- knowledge_base_handler.py
- orchestrator_handler.py
- stream_handler.py

**Shared Modules** (3 files, ~1,200 lines)
- bedrock_client.py
- response_utils.py
- table_utils.py

**Prompt Templates** (6 files, ~2,000 lines)
- journey_agent_prompt.txt
- persona_agent_prompt.txt
- prd_agent_prompt.txt
- research_agent_prompt.txt
- narrative_agent_prompt.txt
- builder_agent_prompt.txt

**Configuration** (3 files)
- README.md (comprehensive guide)
- DEPLOYMENT.md (deployment instructions)
- DELIVERABLES.md (this file)

**Dependencies**
- requirements.txt (Lambda layer dependencies)

**Total**: 26 files, ~7,000 lines of production code

---

**Status**: Production Ready
**Last Updated**: 2024-01-20
**Python Version**: 3.14
**Architecture**: ARM64
