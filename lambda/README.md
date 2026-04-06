# Outcome.Lab Lambda Handlers

Production Lambda handlers for the Outcome.Lab workshop platform. Six AI sub-agents powered by Amazon Bedrock (Claude models) that synthesize customer pain points into professional workshop artifacts.

## Architecture Overview

### Shared Infrastructure
- **bedrock_client.py**: Unified Bedrock client for Claude Opus 4.6 and Sonnet 4.6 with streaming and KB support
- **response_utils.py**: CORS-enabled response formatting and event parsing
- **table_utils.py**: DynamoDB CRUD operations with timestamp management

### API Handlers

#### Workshop Management
- **workshop_handler.py**: CRUD for workshop sessions
  - POST /workshops - Create new workshop
  - GET /workshops - List all workshops
  - GET /workshops/{id} - Get workshop detail
  - PUT /workshops/{id} - Update workshop
  - DELETE /workshops/{id} - Delete workshop

#### Pain Points Analysis
- **pain_points_handler.py**: Manage and analyze pain points
  - POST /workshops/{id}/pain-points - Add pain point (manual or auto-mined)
  - GET /workshops/{id}/pain-points - List pain points
  - PUT /workshops/{id}/pain-points/{ppId} - Update pain point
  - POST /workshops/{id}/pain-points/analyze - Analyze raw VoC with Bedrock (clustering, sentiment, severity)

#### AI Sub-Agents (Claude Models)

1. **asis_tobe_handler.py** (JourneyAgent - Claude Opus 4.6)
   - POST /workshops/{id}/asis-tobe/generate - Generate As-Is/To-Be narratives
   - GET /workshops/{id}/asis-tobe - Retrieve narratives
   - PUT /workshops/{id}/asis-tobe - Edit narratives
   - Input: Pain points → Output: Vivid user journey narratives with metrics

2. **persona_handler.py** (PersonaAgent - Claude Sonnet 4.6)
   - POST /workshops/{id}/personas/generate - Generate personas from pain points
   - GET /workshops/{id}/personas - List personas
   - PUT /workshops/{id}/personas/{personaId} - Edit persona
   - Input: Pain points + VoC data → Output: 3-4 behavioral personas with traits

3. **prd_handler.py** (PRDAgent - Claude Opus 4.6)
   - POST /workshops/{id}/prd/generate - Generate PRD
   - GET /workshops/{id}/prd - Retrieve PRD
   - PUT /workshops/{id}/prd - Edit PRD
   - Input: Pain points + personas + journey → Output: Complete PRD with requirements

4. **research_handler.py** (ResearchAgent - Claude Sonnet 4.6)
   - POST /workshops/{id}/research/generate - Generate research dossier
   - GET /workshops/{id}/research - Retrieve research
   - PUT /workshops/{id}/research - Edit research
   - Input: All context → Output: Competitive analysis, behavioral insights, research recommendations

5. **prfaq_handler.py** (NarrativeAgent - Claude Opus 4.6)
   - POST /workshops/{id}/prfaq/generate - Generate PR-FAQ
   - GET /workshops/{id}/prfaq - Retrieve PR-FAQ
   - PUT /workshops/{id}/prfaq - Edit PR-FAQ
   - Input: PRD + PR-FAQ → Output: Working-backwards press release with FAQ

6. **mvp_handler.py** (BuilderAgent - Claude Opus 4.6)
   - POST /workshops/{id}/mvp/generate - Generate React component code
   - GET /workshops/{id}/mvp - Retrieve MVP code
   - POST /workshops/{id}/mvp/preview - Generate HTML preview
   - Input: PRD + PR-FAQ → Output: Production-quality React + Tailwind code

#### Supporting Services
- **knowledge_base_handler.py**: Bedrock Knowledge Base integration
  - POST /workshops/{id}/kb/query - Query KB with workshop context
  - GET /kb/status - Check KB availability
  - POST /kb/sync - Trigger KB data source sync

- **stream_handler.py**: Server-Sent Events streaming
  - POST /stream - Real-time agent response streaming
  - Supports all agents with SSE format output

## Deployment

### Lambda Configuration
- **Runtime**: Python 3.14 (ARM64)
- **Memory**: 512MB (for standard agents), 1024MB (for MVP generation)
- **Timeout**: 60s (standard), 300s (agents with KB queries)
- **Architecture**: arm64

### Environment Variables
```
WORKSHOPS_TABLE=outcome-labs-workshops
PAIN_POINTS_TABLE=outcome-labs-pain-points
ARTIFACTS_TABLE=outcome-labs-artifacts
KNOWLEDGE_BASE_ID=<kb-id-if-configured>
ALLOWED_ORIGIN=https://outcome-lab.example.com
```

### DynamoDB Tables

**outcome-labs-workshops**
- PK: id (string)
- Attributes: name, industry, company, facilitator, participants[], pain_points[], status, created_at, updated_at

**outcome-labs-pain-points**
- PK: id (string)
- GSI: workshop_id (for querying by workshop)
- Attributes: description, source, severity, frequency, evidence[], theme, sentiment, created_at, updated_at

**outcome-labs-artifacts**
- PK: id (string) - format: "{workshop_id}#{artifact_type}"
- Attributes: workshop_id, type (asis-tobe, personas, prd, research, prfaq, mvp), content (JSON), created_at, updated_at

### Lambda Layers
Create layer from `lambda/layers/processing-deps/`:
```bash
pip install -r requirements.txt -t python/lib/python3.14/site-packages/
zip -r processing-deps-layer.zip python/
```

## Request/Response Format

### Standard Response (CORS-enabled)
```json
{
  "statusCode": 200,
  "headers": {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "...",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS"
  },
  "body": "{...}"
}
```

### Error Response
```json
{
  "statusCode": 400,
  "headers": {...},
  "body": "{\"error\": \"Message\", \"code\": \"ERROR_CODE\"}"
}
```

## Bedrock Model Selection

- **Claude Opus 4.6** (`global.anthropic.claude-opus-4-6-20250929-v1:0`)
  - Used for: Journey narratives, PRD generation, PR-FAQ, MVP code
  - Reasoning: Highest capability for complex synthesis tasks
  - Max tokens: 4096

- **Claude Sonnet 4.6** (`global.anthropic.claude-sonnet-4-6-20250929-v1:0`)
  - Used for: Pain point analysis, persona generation, research
  - Reasoning: Fast and accurate for focused analysis tasks
  - Max tokens: 2048-2500

## Prompt Templates

Located in `lambda/prompts/`:
- `journey_agent_prompt.txt` - As-Is/To-Be narrative instructions
- `persona_agent_prompt.txt` - Persona synthesis framework
- `prd_agent_prompt.txt` - PRD generation guidelines
- `research_agent_prompt.txt` - Research synthesis methodology
- `narrative_agent_prompt.txt` - PR-FAQ development process
- `builder_agent_prompt.txt` - React MVP code generation

## Error Handling

All handlers implement:
- Input validation with clear error messages
- DynamoDB error handling with retries
- Bedrock timeout and quota handling
- CORS error responses
- Structured logging via AWS Lambda Powertools

### Common Error Codes
- `VALIDATION_ERROR` - Missing required fields or invalid input
- `NOT_FOUND` - Resource not found (404)
- `CREATE_ERROR` - Creation failed
- `GENERATION_ERROR` - Bedrock generation failed
- `INTERNAL_ERROR` - Unexpected server error (500)

## Logging

All handlers use AWS Lambda Powertools logger:
```python
from aws_lambda_powertools import Logger
logger = Logger()

logger.info("User action")
logger.exception("Error occurred: {str(e)}")
```

Logs are automatically structured and sent to CloudWatch.

## Testing

### Local Testing
```bash
# Create test event
cat > test_event.json << EOF
{
  "httpMethod": "POST",
  "path": "/workshops",
  "body": "{\"name\": \"Test Workshop\", \"industry\": \"SaaS\", ...}"
}
EOF

# Invoke locally
python -m pytest tests/
```

### Sample Requests

**Create Workshop**
```bash
curl -X POST https://api.outcome-lab.com/workshops \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Mobile Banking UX",
    "industry": "Fintech",
    "company": "TechBank",
    "facilitator": "Sarah Chen",
    "participants": ["alice@techbank.com", "bob@techbank.com"]
  }'
```

**Generate Personas**
```bash
curl -X POST https://api.outcome-lab.com/workshops/ws-123/personas/generate \
  -H "Content-Type: application/json" \
  -d '{
    "voc_data": [
      "Users struggle with multi-factor authentication",
      "Customers want faster transaction approval"
    ]
  }'
```

**Stream Agent Response**
```bash
curl -X POST https://api.outcome-lab.com/stream \
  -H "Content-Type: application/json" \
  -d '{
    "workshop_id": "ws-123",
    "agent_type": "personas"
  }' \
  -H "Accept: text/event-stream"
```

## Agent Pipeline Execution

For sequential agent execution, use AWS Step Functions:
1. Workshop created
2. Pain points analyzed (async)
3. Personas generated (parallel)
4. As-Is/To-Be narratives generated
5. PRD generated
6. Research dossier generated
7. PR-FAQ generated
8. MVP code generated

Each agent consumes outputs from prior agents to synthesize workshop artifacts.

## Performance Notes

- Pain point analysis: ~10-15 seconds (Bedrock + DynamoDB)
- Persona generation: ~15-20 seconds
- PRD generation: ~20-30 seconds (complex synthesis)
- PR-FAQ generation: ~15-20 seconds
- MVP code generation: ~30-60 seconds (3500+ lines of code)
- Streaming responses: Real-time SSE chunks

## Security

- All handlers validate ALLOWED_ORIGIN for CORS
- DynamoDB uses least-privilege IAM roles
- Bedrock inference profiles restrict model access
- No sensitive data logged (passwords, tokens, PII)
- Environment variables for configuration (no hardcoding)

## Future Enhancements

1. **Caching**: Cache persona and pain point analyses across workshops
2. **Batch Processing**: Handle bulk workshop creation via SQS
3. **Webhooks**: Notify external systems on artifact generation
4. **Knowledge Base Sync**: Auto-sync KB on workshop creation
5. **Custom Models**: Fine-tuned models for specific industries
6. **A/B Testing**: Route to different model versions based on workshop type
