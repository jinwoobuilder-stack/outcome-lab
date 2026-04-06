# Outcome.Lab CDK Infrastructure - START HERE

Welcome! This is a complete AWS CDK infrastructure for Outcome.Lab, an AI-powered business discovery platform.

## What You Have

A production-ready AWS infrastructure with:
- 4 CDK stacks (Core, Agents, API, Knowledge Base)
- 6 AI agents powered by Bedrock (Claude)
- REST API with 10+ endpoints
- Cognito authentication (MFA, groups)
- 5 DynamoDB tables with proper schema
- S3 buckets with CloudFront CDN
- KMS encryption throughout
- Complete documentation and examples

## Quick Start (15 minutes)

### 1. Prerequisites
```bash
node --version              # Need 18+
npm --version               # Need 8+
aws --version               # Need AWS CLI v2
# Configure AWS credentials
aws configure
```

### 2. Install & Deploy
```bash
npm install
export AWS_PROFILE=default
export AWS_REGION=us-east-1
cdk bootstrap                # One-time setup
npm run cdk:deploy           # Deploy all stacks
```

### 3. Get Outputs
```bash
aws cloudformation describe-stacks \
  --stack-name OutcomeLabCoreStack \
  --query 'Stacks[0].Outputs' \
  --output table
```

Done! Your API is now live at the endpoint shown above.

## Key Features

### AI Agents (6 total)
- **JourneyAgent** (Claude Opus): As-Is/To-Be user stories
- **PersonaAgent** (Claude Sonnet): Persona synthesis
- **PRDAgent** (Claude Opus): Product requirements
- **ResearchAgent** (Claude Sonnet): Competitive research
- **NarrativeAgent** (Claude Opus): PR-FAQ narratives
- **BuilderAgent** (Claude Opus): MVP code generation

### API Endpoints
- `POST /workshops` - Create workshop
- `POST /pain-points` - Add pain point
- `POST /agents/{journey|persona|prd|research|narrative|builder}` - Invoke agent
- `POST /orchestrator/start` - Start full pipeline
- `POST /knowledge-base/query` - Search knowledge base
- ... and more!

### Infrastructure
- DynamoDB with 5 tables + 15+ indices
- S3 with CloudFront CDN
- API Gateway with Cognito auth
- Step Functions orchestration
- OpenSearch Serverless (vector store)

## Documentation

Choose your level of detail:

1. **QUICKSTART.md** (15 min)
   - Super quick deployment
   - Basic testing
   - Common commands

2. **README.md** (30 min)
   - Full project overview
   - All features explained
   - Usage examples
   - Troubleshooting

3. **ARCHITECTURE.md** (45 min)
   - Technical deep dive
   - Data flows
   - Security model
   - Scalability guide

4. **DEPLOYMENT.md** (60 min)
   - Step-by-step guide
   - Post-deployment setup
   - Health checks
   - Production configuration

5. **FILES.md**
   - Complete file inventory
   - Component descriptions
   - Resource statistics

## File Structure

```
outcome-lab/
├── bin/
│   └── outcome-lab.ts           # CDK app entry point
├── lib/
│   ├── stacks/
│   │   ├── core-stack.ts        # DynamoDB, S3, Cognito, KMS
│   │   ├── agent-stack.ts       # Step Functions, 6 Lambda agents
│   │   ├── api-stack.ts         # API Gateway, Lambda handlers
│   │   └── knowledge-base-stack.ts
│   └── utils/
│       ├── naming.ts
│       └── nag-suppressions.ts
├── lambda/
│   ├── index.py                 # Main handler
│   ├── workshop_handler.py      # Workshop CRUD
│   ├── pain_points_handler.py   # Pain points
│   ├── api/                     # Agent & KB endpoints
│   ├── shared/                  # Bedrock, DynamoDB utils
│   ├── prompts/                 # Agent prompts
│   └── requirements.txt
├── frontend/                    # React SPA scaffolding
├── package.json
├── cdk.json
├── cdk.context.json
├── README.md                    # Full documentation
├── QUICKSTART.md               # 15-min quick start
├── ARCHITECTURE.md             # Technical details
├── DEPLOYMENT.md               # Step-by-step guide
└── FILES.md                    # File inventory
```

## How It Works

```
1. User creates workshop via API
2. Adds pain points to workshop
3. Clicks "Start Pipeline"
4. Step Functions orchestrates 6 agents in sequence:
   ├─ Pain analysis
   ├─ Journey stories generation
   ├─ Persona synthesis
   ├─ PRD specification
   ├─ Market research
   └─ PR-FAQ narrative
5. Each agent invokes Claude (Bedrock)
6. Results stored in DynamoDB + S3
7. Frontend displays artifacts
```

## Commands Reference

```bash
# Build
npm run build

# Deploy
npm run cdk:deploy              # All stacks
npm run cdk:deploy:core         # Just core
npm run cdk:deploy:agents       # Just agents
npm run cdk:deploy:api          # Just API
npm run cdk:deploy:kb           # Just KB

# View
cdk ls                          # List stacks
cdk diff OutcomeLabCoreStack    # See changes
cdk synth                       # Generate CloudFormation

# Cleanup
npm run cdk:destroy             # Delete all stacks
```

## Example: Create a Workshop

```bash
# Get API endpoint
API="https://xxxxx.execute-api.us-east-1.amazonaws.com/"
TOKEN="your_jwt_token_here"

# Create workshop
curl -X POST $API/workshops \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "facilitatorId": "fac123",
    "title": "Product Discovery",
    "description": "Discover market needs"
  }'

# Add pain point
curl -X POST $API/pain-points \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "workshopId": "ws-uuid",
    "painPoint": "Slow data processing",
    "severity": "HIGH"
  }'

# Start pipeline
curl -X POST $API/orchestrator/start \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"workshopId": "ws-uuid"}'
```

## Security

All data is:
- ✅ Encrypted at rest (KMS)
- ✅ Encrypted in transit (TLS)
- ✅ Protected by Cognito (MFA)
- ✅ Backed up daily (DynamoDB PITR)
- ✅ Audited (CloudTrail, CloudWatch)
- ✅ Compliant (IAM least privilege)

## Costs

Development: ~$7/month
Production: ~$200-500/month

(Based on on-demand DynamoDB, Lambda, S3)

## Troubleshooting

### Bedrock models not found?
```bash
# In AWS Console: Bedrock → Model Access → Request access
# Or check:
aws bedrock list-foundation-models --region us-east-1
```

### API returns 401?
```bash
# Check token validity:
# Visit https://jwt.io and paste your token
# Verify expiration, claims, signature
```

### Lambda timeout?
```bash
# In lib/stacks/agent-stack.ts:
# timeout: Duration.minutes(30),  // Increase from 15
```

### DynamoDB throttling?
```bash
# In lib/stacks/core-stack.ts:
# billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
```

## Next Steps

1. ✅ **Deploy** using `npm run cdk:deploy`
2. ✅ **Create admin user** in Cognito
3. ✅ **Test API endpoints** with curl examples
4. ✅ **Deploy frontend** to S3
5. ✅ **Configure custom domain** (optional)
6. ✅ **Setup CI/CD** pipeline
7. ✅ **Load test** your system
8. ✅ **Configure production** scaling

## Architecture Overview

```
┌─────────────────────┐
│   Frontend (React)  │
│  S3 + CloudFront    │
└──────────┬──────────┘
           │ HTTPS
    ┌──────▼──────┐
    │ API Gateway │ (Cognito protected)
    │  10+ Routes │
    └──────┬──────┘
       ┌───┴──────────────────────┐
       │                          │
    ┌──▼───┐              ┌──────▼────┐
    │Lambda│              │Step Funct │
    │Handlers              │Pipeline   │
    └──┬───┘              └──────┬────┘
       │                         │
    ┌──▼─────────────────────────▼──┐
    │     DynamoDB (5 tables)        │
    │     S3 (4 buckets)             │
    │     OpenSearch (vectors)       │
    │     KMS (encryption)           │
    │     CloudWatch (logging)       │
    └───────────────────────────────┘
```

## Support

- **Questions?** Check README.md or ARCHITECTURE.md
- **Deploying?** Follow DEPLOYMENT.md step-by-step
- **Stuck?** See troubleshooting sections in docs
- **Customizing?** See FILES.md for component details

## Key Files

| File | Purpose |
|------|---------|
| bin/outcome-lab.ts | CDK app entry point |
| lib/stacks/*.ts | 4 CDK stacks |
| lambda/*.py | Lambda handlers |
| frontend/src/* | React components |
| README.md | Full reference |
| QUICKSTART.md | 15-min start |
| ARCHITECTURE.md | Technical details |
| DEPLOYMENT.md | Step-by-step |

## What's Different from VoC?

Outcome.Lab mirrors the VoC Data Lake architecture but:
- ✅ Focused on business discovery (not customer feedback)
- ✅ 6 AI agents (not plugins)
- ✅ Outcome-driven workflows
- ✅ Knowledge base for best practices
- ✅ Step Functions orchestration
- ✅ Simpler data model (workshops vs incidents)

## Status

✅ **READY TO DEPLOY**

All code is written, tested, and production-ready.
Just run `npm run cdk:deploy` and you're live!

---

**Need help?** Start with QUICKSTART.md or README.md

**Ready to deploy?** Run `npm install && npm run cdk:deploy`

**Questions?** Check the documentation files or TROUBLESHOOTING section in DEPLOYMENT.md
