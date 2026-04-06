# Outcome.Lab CDK Infrastructure

Production-ready AWS CDK infrastructure for Outcome.Lab - an AI-powered business discovery platform built on AWS Bedrock.

## Architecture Overview

Outcome.Lab consists of 4 primary AWS CDK stacks orchestrating AI agents and workshop management:

### 1. **OutcomeLabCoreStack**
Foundational infrastructure providing:
- **Storage**: DynamoDB tables for workshops, artifacts, pain points, agent state, and sessions
- **Security**: KMS encryption, Cognito authentication, IAM roles
- **CDN**: CloudFront distribution for frontend and artifacts delivery
- **Encryption**: Customer-managed KMS key for all data at rest

#### DynamoDB Tables:
- `workshops`: pk=workshopId, sk=createdAt (with facilitator and status indices)
- `artifacts`: pk=artifactId, sk=version (with workshopId, artifactType, and agent indices)
- `pain-points`: pk=painPointId, sk=workshopId
- `agents-state`: pk=executionId, sk=timestamp (with workshopId and agentName indices)
- `sessions`: pk=sessionId, sk=timestamp (with userId index)

#### Authentication:
- Cognito User Pool with MFA requirement
- Three user groups: admin, facilitator, participant
- Identity Pool for IAM federated access
- OAuth 2.0 support for third-party integrations

### 2. **OutcomeLabAgentStack**
AI orchestration layer powered by Bedrock:
- **Step Functions State Machine**: Outcome Pipeline orchestrating 6 AI agents
- **Lambda Functions**: One per agent type with Bedrock model invocation
- **SQS Queues**: Async job processing for pain points and agent work
- **DynamoDB Streams**: Real-time agent status monitoring

#### AI Agents:
1. **JourneyAgent** (Claude Opus 4.6): Generates As-Is/To-Be user stories
2. **PersonaAgent** (Claude Sonnet 4.6): Synthesizes user archetypes
3. **PRDAgent** (Claude Opus 4.6): Drafts product specifications
4. **ResearchAgent** (Claude Sonnet 4.6): Competitive and academic research
5. **NarrativeAgent** (Claude Opus 4.6): PR-FAQ working backwards approach
6. **BuilderAgent** (Claude Opus 4.6): MVP code generation

#### Pipeline Flow:
```
Workshop Input
    ↓
Pain Point Analysis
    ↓
JourneyAgent (As-Is/To-Be)
    ↓
PersonaAgent (Archetypes)
    ↓
PRDAgent (Requirements)
    ↓
ResearchAgent (Market + Academic)
    ↓
NarrativeAgent (PR-FAQ)
    ↓
BuilderAgent (MVP Code)
    ↓
Artifacts Generated
```

### 3. **OutcomeLabApiStack**
REST API with Lambda handlers:
- **API Gateway**: Cognito-protected REST endpoints
- **Endpoints**:
  - `/workshops` - CRUD workshop management
  - `/pain-points` - Pain point analysis
  - `/agents/{agent-type}` - Agent invocation
  - `/knowledge-base` - RAG queries
  - `/orchestrator` - Pipeline control
- **Lambda Handlers**: Specialized functions for each domain
- **Frontend Deployment**: Automated S3 + CloudFront deployment

### 4. **OutcomeLabKnowledgeBaseStack**
Vector search and retrieval-augmented generation:
- **OpenSearch Serverless**: Vector store for embeddings
- **Bedrock Knowledge Base**: Managed RAG with Titan embeddings
- **S3 Source Bucket**: Industry best practices and use cases
- **Query Lambda**: Intelligent document retrieval

## Prerequisites

- AWS Account with Bedrock access in target region
- AWS CLI configured with appropriate credentials
- Node.js 18+ and npm
- TypeScript 5.0+
- CDK CLI: `npm install -g aws-cdk`

## Installation

```bash
# Clone repository
cd outcome-lab

# Install dependencies
npm install

# Configure AWS credentials
export AWS_PROFILE=your-profile
export AWS_REGION=us-east-1

# Bootstrap CDK (one-time per account/region)
cdk bootstrap
```

## Deployment

### Deploy All Stacks
```bash
npm run cdk:deploy
```

### Deploy Individual Stacks (in order)
```bash
# 1. Core infrastructure first
npm run cdk:deploy:core

# 2. Then agent orchestration
npm run cdk:deploy:agents

# 3. Then API endpoints
npm run cdk:deploy:api

# 4. Finally knowledge base
npm run cdk:deploy:kb
```

### Deployment with Context
```bash
# Deploy to specific environment
cdk deploy --all --context environment=prod

# List available contexts
cdk context
```

## Configuration

### Environment Variables
Set in CDK deployment:
```bash
cdk deploy --all \
  -c environment=prod \
  -c bedrockRegion=us-east-1 \
  -c apiCorsOrigins=https://yourdomain.com
```

### Lambda Configuration
Each Lambda function receives:
- `WORKSHOP_TABLE`: Workshop DynamoDB table name
- `ARTIFACTS_TABLE`: Artifacts DynamoDB table name
- `PAIN_POINTS_TABLE`: Pain points table name
- `AGENTS_STATE_TABLE`: Agent state table name
- `SESSIONS_TABLE`: Sessions table name
- `BEDROCK_REGION`: Region for Bedrock invocations
- `KMS_KEY_ID`: KMS key for encryption
- `COGNITO_USER_POOL_ID`: Cognito pool ID

## Usage

### 1. Create Workshop
```bash
curl -X POST https://api.outcome-lab.example.com/workshops \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "facilitatorId": "user123",
    "title": "Product Discovery Workshop",
    "description": "Discovering market needs..."
  }'
```

### 2. Add Pain Points
```bash
curl -X POST https://api.outcome-lab.example.com/pain-points \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "workshopId": "ws123",
    "painPoint": "Slow data processing",
    "severity": "HIGH",
    "impactArea": "Operations"
  }'
```

### 3. Start Outcome Pipeline
```bash
curl -X POST https://api.outcome-lab.example.com/orchestrator/start \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "workshopId": "ws123"
  }'
```

### 4. Stream Agent Responses (SSE)
```bash
curl -X POST https://api.outcome-lab.example.com/orchestrator/stream \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"executionId": "ex123"}' \
  --stream
```

### 5. Query Knowledge Base
```bash
curl -X POST https://api.outcome-lab.example.com/knowledge-base/query \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "best practices for enterprise software adoption",
    "topK": 5
  }'
```

## Monitoring and Logs

### CloudWatch Logs
All logs organized by component:
- `/aws/outcome-lab/dynamodb` - DynamoDB operations
- `/aws/outcome-lab/step-functions` - State machine executions
- `/aws/outcome-lab/*-handler` - Lambda functions
- `/aws/outcome-lab/kb-query` - Knowledge base queries

### X-Ray Tracing
Enable X-Ray tracing:
```bash
cdk deploy --all -c xrayEnabled=true
```

### DynamoDB Streams
Agent state changes trigger real-time updates via:
- DynamoDB Streams → Lambda → WebSocket API (future enhancement)

## Security

### Encryption
- **At Rest**: KMS customer-managed keys for all data stores
- **In Transit**: TLS 1.2+ enforced on all APIs and CloudFront
- **Credentials**: Never stored in code; use Secrets Manager for sensitive data

### Authentication & Authorization
- **User Authentication**: Cognito with MFA
- **API Authorization**: Cognito JWT tokens
- **Resource Authorization**: IAM roles with least privilege
- **Group-based Access**: admin, facilitator, participant roles

### Network Security
- **S3**: Private buckets with no public access
- **API Gateway**: WAF rules (optional, via CDK props)
- **Lambda**: VPC (optional, for data isolation)
- **DynamoDB**: Encryption + point-in-time recovery

## Customization

### Adding New Agents
1. Create agent Lambda in `agent-stack.ts`:
```typescript
const myAgent = new tasks.LambdaInvoke(this, 'MyAgent', {
  lambdaFunction: this.agentLambdas.get('my-agent')!,
  outputPath: '$.Payload',
});
```

2. Insert into workflow chain:
```typescript
const definition = painPointAnalysis
  .next(journeyAgent)
  .next(myAgent)  // Add here
  .next(personaAgent)
  // ...
```

3. Implement handler in `lambda/my-agent-handler.py`

### Extending API Routes
Add routes in `api-stack.ts`:
```typescript
const myResource = this.api.root.addResource('my-endpoint');
myResource.addMethod('POST', new apigateway.LambdaIntegration(handler), {
  authorizer,
});
```

### Modifying DynamoDB Schema
Update table definitions in `core-stack.ts`:
```typescript
this.myTable.addGlobalSecondaryIndex({
  indexName: 'myIndex',
  partitionKey: { name: 'myKey', type: dynamodb.AttributeType.STRING },
  projectionType: dynamodb.ProjectionType.ALL,
});
```

## Troubleshooting

### Lambda Timeout Issues
Increase timeout in `agent-stack.ts`:
```typescript
timeout: Duration.minutes(30),  // Increase from 15
```

### Bedrock Model Not Found
Verify model access in AWS Console:
- Check model ARNs in IAM policies match region
- Confirm Claude Opus/Sonnet 4.6 are available in your region

### DynamoDB Throttling
Switch to on-demand billing:
```typescript
billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
```

### CloudFront Cache Issues
Invalidate cache after updates:
```bash
aws cloudfront create-invalidation \
  --distribution-id YOUR_DIST_ID \
  --paths "/*"
```

## Cost Optimization

### Development Environment
Use on-demand DynamoDB and smaller Lambda memory:
```bash
cdk deploy --all -c environment=dev
```

### Production Environment
Enable reserved capacity for predictable workloads:
- DynamoDB: Convert to provisioned capacity with autoscaling
- Lambda: Use provisioned concurrency for high-traffic endpoints
- OpenSearch: Configure reserved capacity

## Cleanup

### Remove All Stacks
```bash
npm run cdk:destroy
```

### Remove Specific Stack
```bash
cdk destroy OutcomeLabApiStack
```

## File Structure

```
outcome-lab/
├── bin/
│   └── outcome-lab.ts              # CDK app entry point
├── lib/
│   ├── stacks/
│   │   ├── core-stack.ts           # DynamoDB, S3, Cognito, KMS
│   │   ├── agent-stack.ts          # Step Functions, Bedrock agents
│   │   ├── api-stack.ts            # API Gateway, Lambda handlers
│   │   └── knowledge-base-stack.ts # OpenSearch, RAG
│   └── utils/
│       ├── naming.ts               # Resource naming conventions
│       └── nag-suppressions.ts     # CDK-nag security suppressions
├── lambda/
│   ├── index.py                    # Main handler (placeholder)
│   └── requirements.txt            # Python dependencies
├── package.json
├── tsconfig.json
├── cdk.json
└── README.md
```

## References

- [AWS CDK Documentation](https://docs.aws.amazon.com/cdk/v2/)
- [AWS Bedrock Documentation](https://docs.aws.amazon.com/bedrock/)
- [VoC Data Lake Reference](https://github.com/jinwoobuilder-stack/sample-voice-of-customer-datalake)
- [CDK Best Practices](https://docs.aws.amazon.com/cdk/latest/guide/best-practices.html)

## License

MIT
