# Outcome.Lab Architecture

## System Overview

Outcome.Lab is an AI-powered business discovery platform built on AWS. It orchestrates multiple AI agents powered by Bedrock to guide workshops through a structured discovery process.

```
┌─────────────────────────────────────────────────────────────────┐
│                         Frontend (React)                         │
│                  CloudFront + S3 Distribution                    │
└──────────────────────────────┬──────────────────────────────────┘
                               │ HTTPS
                               ▼
┌──────────────────────────────────────────────────────────────────┐
│                    API Gateway (Cognito Auth)                    │
│                      Regional REST API                           │
└──────────────────────┬───────────────────────────────────────────┘
                       │
        ┌──────────────┼──────────────┬──────────────┐
        │              │              │              │
        ▼              ▼              ▼              ▼
    Workshops   Pain Points      Agents      Knowledge Base
    Handler      Handler         Endpoints    Endpoints
        │              │              │              │
        └──────────────┼──────────────┴──────────────┘
                       │
        ┌──────────────┴──────────────┐
        │                             │
        ▼                             ▼
    DynamoDB                    Step Functions
   (5 Tables)              (Outcome Pipeline)
        │                             │
        │    ┌────────────────────────┼────────────────────────┐
        │    │                        │                        │
        │    ▼                        ▼                        ▼
        │  Agent          Bedrock             DynamoDB
        │  State       Invocations            Streams
        │  Table       (Claude Models)        Processing
        │    │                        │                        │
        └────┴────────────────────────┴────────────────────────┘
             │
        ┌────┴────────────────┐
        │                     │
        ▼                     ▼
    CloudWatch             KMS
     Logs              Encryption
```

## Stack Architecture

### 1. OutcomeLabCoreStack

**Purpose**: Foundational infrastructure for data storage, authentication, and content delivery.

**Components**:

#### Data Storage (DynamoDB)
```
Workshops Table
├── PK: workshopId
├── SK: createdAt
├── GSI: facilitatorIdIndex (pk: facilitatorId, sk: createdAt)
├── GSI: statusIndex (pk: status, sk: createdAt)
└── TTL: ttl

Artifacts Table
├── PK: artifactId
├── SK: version
├── GSI: workshopIdIndex (pk: workshopId, sk: createdAt)
├── GSI: artifactTypeIndex (pk: artifactType, sk: createdAt)
├── GSI: agentTypeIndex (pk: generatedByAgent, sk: createdAt)
└── Stream: NEW_AND_OLD_IMAGES

Pain Points Table
├── PK: painPointId
├── SK: workshopId
├── GSI: workshopIdIndex (pk: workshopId, sk: severity)
└── Fields: description, impactArea, frequency, rootCauses

Agents State Table
├── PK: executionId
├── SK: timestamp
├── GSI: workshopIdIndex (pk: workshopId, sk: timestamp)
├── GSI: agentNameIndex (pk: agentName, sk: timestamp)
├── Stream: NEW_AND_OLD_IMAGES
└── TTL: ttl (14 days)

Sessions Table
├── PK: sessionId
├── SK: timestamp
├── GSI: userIdIndex (pk: userId, sk: timestamp)
└── TTL: ttl (24 hours)
```

#### Security

**KMS Encryption**:
- Customer-managed key with automatic rotation
- Encrypts all DynamoDB tables
- Encrypts S3 buckets
- Encrypts Lambda environment variables

**Cognito Authentication**:
```
User Pool
├── MFA Required
├── Password Policy: 12+ chars, upper, lower, digits, symbols
├── User Groups:
│   ├── admin (precedence 1)
│   ├── facilitator (precedence 2)
│   └── participant (precedence 3)
├── OAuth 2.0 Support
└── Device Tracking

Identity Pool
├── Federated with User Pool
├── Authenticated Role (DynamoDB, S3 read/write)
└── Unauthenticated Role (minimal permissions)
```

#### Content Delivery

**S3 Buckets**:
- `raw-data`: Workshop uploads and user-generated content
- `artifacts-store`: Generated documents from agents (with CORS)
- `frontend`: SPA static assets
- `access-logs`: CloudFront and ALB logs

**CloudFront Distribution**:
- HTTPS only (TLS 1.2+)
- Compression enabled
- Security headers (CSP, X-Frame-Options, etc.)
- HTTP/2 and HTTP/3 support
- Custom SSL certificate (optional)

### 2. OutcomeLabAgentStack

**Purpose**: AI agent orchestration using Bedrock and Step Functions.

**Components**:

#### Step Functions State Machine (Outcome Pipeline)

```
Input (workshopId, painPoints)
   │
   ├─► Pain Point Analysis
   │   │ Analyzes and categorizes pain points
   │   │ Output: structured pain categories
   │   └─► [painPointAnalysis]
   │
   ├─► Journey Agent (Claude Opus 4.6)
   │   │ Generates As-Is and To-Be user stories
   │   │ Input: workshop + pain points
   │   │ Output: user stories with acceptance criteria
   │   └─► [journey_output]
   │
   ├─► Persona Agent (Claude Sonnet 4.6)
   │   │ Synthesizes user archetypes from stories
   │   │ Input: journey data
   │   │ Output: detailed personas
   │   └─► [personas]
   │
   ├─► PRD Agent (Claude Opus 4.6)
   │   │ Drafts product requirements
   │   │ Input: personas + stories
   │   │ Output: PRD document
   │   └─► [prd]
   │
   ├─► Research Agent (Claude Sonnet 4.6)
   │   │ Researches competitive landscape + academic insights
   │   │ Input: problem statement from PRD
   │   │ Output: market analysis + best practices
   │   └─► [research]
   │
   ├─► Narrative Agent (Claude Opus 4.6)
   │   │ Creates PR-FAQ narrative (working backwards)
   │   │ Input: all prior outputs
   │   │ Output: press release + FAQ
   │   └─► [narrative]
   │
   ├─► Builder Agent (Claude Opus 4.6)
   │   │ Generates MVP code/architecture
   │   │ Input: PRD + best practices
   │   │ Output: code snippets + tech stack
   │   └─► [code]
   │
   └─► Output Artifacts
       ├─ Journey Stories
       ├─ Personas
       ├─ PRD
       ├─ Research Report
       ├─ PR-FAQ
       └─ MVP Implementation
```

**Lambda Functions** (one per agent):

Each Lambda function:
- Invokes Bedrock model (Claude Opus/Sonnet)
- Stores execution state in DynamoDB
- Writes artifacts to S3 and DynamoDB
- Has 15-minute timeout and 2GB ephemeral storage
- Logs to CloudWatch

**SQS Queues**:

```
Pain Point Queue
├── Visibility timeout: 15 min
├── Retention: 4 days
└── Messages: pain point analysis jobs

Agent Work Queue
├── Visibility timeout: 30 min
├── Retention: 4 days
└── Messages: async agent invocations
```

**DynamoDB Streams**:

Agents State Table → Stream Processor Lambda
- Processes state changes in real-time
- Updates WebSocket connections (future)
- Triggers notifications
- Writes to audit logs

### 3. OutcomeLabApiStack

**Purpose**: REST API for user interactions and external integrations.

**Components**:

#### API Gateway

**Authenticator**: Cognito User Pool authorizer
- Validates JWT tokens
- Enforces group-based authorization
- Caches authorization decisions

**Endpoints**:

```
POST /workshops
├── Create new workshop
├── Auth: admin, facilitator
└── Returns: workshopId

GET /workshops
├── List workshops (with filtering)
├── Auth: All authenticated users
├── Query params: facilitatorId, status
└── Returns: workshop array

GET /workshops/{workshopId}
├── Get workshop details
├── Auth: facilitator (owner) or admin
└── Returns: workshop object

PUT /workshops/{workshopId}
├── Update workshop
├── Auth: facilitator (owner) or admin
└── Returns: updated workshop

DELETE /workshops/{workshopId}
├── Soft delete workshop
├── Auth: facilitator (owner) or admin
└── Returns: success message

────────────────────────────────────

POST /pain-points
├── Create pain point
├── Auth: facilitator, participant
└── Body: workshopId, painPointText, severity, impactArea

GET /pain-points
├── List pain points for workshop
├── Query params: workshopId (required), severity (optional)
└── Returns: pain points array

PUT /pain-points/{painPointId}
├── Update pain point
├── Auth: creator or facilitator
└── Returns: updated pain point

DELETE /pain-points/{painPointId}
├── Delete pain point
├── Auth: creator or facilitator
└── Returns: success

────────────────────────────────────

POST /agents/journey
├── Invoke Journey Agent directly
├── Body: workshopId, pain points
└── Returns: artifactId

POST /agents/persona
├── Invoke Persona Agent directly
├── Body: workshopId, journey data
└── Returns: artifactId

POST /agents/prd
└── Similar to above

POST /agents/research
└── Similar to above

POST /agents/narrative
└── Similar to above

POST /agents/builder
└── Similar to above

────────────────────────────────────

POST /knowledge-base/query
├── RAG query to knowledge base
├── Body: query string, topK
└── Returns: relevant documents + snippets

POST /knowledge-base/sync
├── Sync knowledge base from source documents
├── Auth: admin only
└── Returns: sync status

────────────────────────────────────

POST /orchestrator/start
├── Start Outcome Pipeline
├── Body: workshopId
└── Returns: executionId

GET /orchestrator/status/{executionId}
├── Get pipeline execution status
├── Returns: execution status + progress

POST /orchestrator/stream
├── Server-Sent Events stream of agent outputs
├── Body: executionId
└── Returns: SSE stream
```

#### Lambda Handlers

**workshop_handler.py**
- CRUD workshop operations
- Validates authorization (facilitator must own workshop)
- Logs to CloudWatch

**pain_points_handler.py**
- Pain point management
- Filters by workshop ID
- Severity-based sorting

**journey_handler.py** ... **builder_handler.py**
- Direct agent invocation
- Handle streaming responses
- Write to artifacts table

**knowledge_base_handler.py**
- Query OpenSearch vector store
- Retrieve with RAG
- Sync source documents from S3

**orchestrator_handler.py**
- Start Step Functions execution
- Monitor execution status
- Stream agent outputs via WebSocket/SSE

#### Frontend Deployment

- SPA built with React/Vue/Svelte
- Deployed to S3
- Served through CloudFront
- Runtime config loaded from API
- Cognito integration for auth

### 4. OutcomeLabKnowledgeBaseStack

**Purpose**: Vector search and retrieval-augmented generation for industry best practices.

**Components**:

#### OpenSearch Serverless Collection

```
Collection: outcome-lab-{env}-vectors
├── Vector dimension: 1536 (Titan embeddings)
├── Index: vectors
├── Replication config: Redundant (HA)
├── Encryption: AWS managed or KMS
└── Data planes: Private endpoints (optional)

Data Access Policy:
├── Bedrock service access
├── Lambda function access
└── OpenSearch Dashboards access
```

#### Knowledge Base Source

**S3 Bucket**: `kb-sources`
- Industry best practices
- Case studies
- Technical documentation
- Competitor analysis
- Academic research

**Document Ingestion**:
```
Source Documents (PDF, MD, TXT)
    │
    ├─► Bedrock KB Indexer
    │   ├─ Split by chunks (512 tokens, 50 overlap)
    │   ├─ Generate embeddings (Titan)
    │   └─ Store in OpenSearch
    │
    └─► Query Interface
        ├─ Generate embedding for query
        ├─ Vector similarity search
        └─ Return top K documents
```

#### Lambda Functions

**kb_query.py**
- Query knowledge base
- Support semantic search
- Return relevant docs + scores

**kb_sync.py**
- Index new documents
- Update embeddings
- Manage document lifecycle

## Data Flow Examples

### Workshop Creation Flow

```
User (Frontend)
  │
  ├─► Cognito Login
  │   └─► JWT Token
  │
  └─► POST /workshops
      │
      ├─► API Gateway
      │   └─► Cognito Authorizer (validate JWT)
      │
      ├─► workshop_handler Lambda
      │   └─► Generate workshopId
      │
      ├─► DynamoDB
      │   └─► Put item to workshops table
      │
      └─► Response: {workshopId, status: "CREATED"}
```

### Outcome Pipeline Flow

```
User triggers Outcome Pipeline
  │
  └─► POST /orchestrator/start
      │
      ├─► orchestrator_handler Lambda
      │   └─► stepfunctions.start_execution()
      │
      ├─► Step Functions State Machine
      │   │
      │   ├─► Pain Point Analysis
      │   │   └─► pain_analysis Lambda
      │   │       └─► DynamoDB query pain points
      │   │
      │   ├─► Journey Agent
      │   │   └─► journey_handler Lambda
      │   │       └─► bedrock.invoke_model(claude-opus)
      │   │           └─► DynamoDB: agents_state table
      │   │               └─► DynamoDB: artifacts table
      │   │                   └─► S3: artifacts-store
      │   │
      │   ├─► Persona Agent
      │   │   └─► Similar flow...
      │   │
      │   └─► ... (other agents)
      │
      └─► Response: {executionId}
          (Client polls or uses SSE for updates)
```

### Knowledge Base Query Flow

```
Agent generating output
  │
  └─► Needs domain knowledge
      │
      ├─► kb_query Lambda
      │   │
      │   ├─► bedrock.invoke_model(titan-embed)
      │   │   └─► Embed query text
      │   │
      │   ├─► OpenSearch query
      │   │   └─► Vector similarity search
      │   │
      │   └─► Return top K documents
      │
      └─► Agent incorporates into prompt
```

## Security Model

### Authentication & Authorization

```
Unauthenticated User
  │
  └─► Cognito Login Page
      │
      ├─► Username/Password
      │   └─► TOTP/SMS MFA
      │
      └─► JWT Token (1 hour validity)
          │
          └─► API Gateway Request
              │
              ├─► Cognito Authorizer
              │   └─► Validate token signature
              │       └─► Check expiration
              │           └─► Validate claims
              │
              ├─► Grant/Deny
              │   │
              │   ├─► GRANT: API call proceeds
              │   │
              │   └─► DENY: 401 Unauthorized
              │
              └─► Resource-level checks
                  ├─ Workshop: facilitator must own it
                  ├─ Pain points: creator or facilitator
                  └─ Admin endpoints: admin group only
```

### Encryption

```
Data at Rest
├─ DynamoDB: KMS customer-managed key
├─ S3: KMS customer-managed key
└─ Secrets Manager: KMS customer-managed key

Data in Transit
├─ API Gateway: TLS 1.2+
├─ CloudFront: TLS 1.2+
├─ DynamoDB: HTTPS
└─ Bedrock: HTTPS

Keys at Rest
├─ KMS key stored in AWS CloudHSM (optional)
├─ Key rotation: Annual (enabled)
└─ Access via IAM policies only
```

### Audit & Compliance

```
CloudTrail
├─ All API calls logged
├─ S3 bucket access logged
└─ DynamoDB operations logged

CloudWatch Logs
├─ API Gateway access logs
├─ Lambda execution logs
├─ DynamoDB streams logs
└─ Retention: 14 days (configurable)

X-Ray (optional)
├─ Request tracing
├─ Latency analysis
└─ Error tracking
```

## Scalability Considerations

### Compute

**Lambda**:
- Concurrent execution limits: 1000 (default, adjustable)
- Timeout: 15 min (agents), 30 sec (API)
- Memory: 1GB-10GB options
- Ephemeral storage: 512MB-10GB

**Step Functions**:
- Parallel execution limit: 40000
- State history retention: 1 year (configurable)

### Storage

**DynamoDB**:
- PAY_PER_REQUEST: Unlimited throughput
- Provisioned: Configure based on workload
- Global tables: Multi-region (optional)

**S3**:
- No limits on object count
- Bucket size: unlimited
- Transfer acceleration: Optional

**OpenSearch Serverless**:
- Auto-scales based on load
- No manual capacity management
- Pay per OCU (On-Demand Compute Unit)

### Network

**API Gateway**:
- Regional endpoint: Limits 10k/s default
- Throttling policies: Configurable
- Caching: Configurable per endpoint

**CloudFront**:
- Edge locations: Global
- Caching: HTTP/1.1, 2, 3
- DDoS protection: AWS Shield Standard

## Cost Optimization

### Recommendations

1. **DynamoDB**: Use on-demand for unpredictable workloads
2. **S3**: Enable Intelligent-Tiering for artifact storage
3. **Lambda**: Use ARM64 (Graviton) for 20% cost savings
4. **CloudFront**: Enable compression and caching
5. **OpenSearch**: Use serverless model for cost predictability

### Monitoring

- CloudWatch dashboards for cost tracking
- Set budget alerts in AWS Billing Console
- Reserved capacity for production workloads
- Autoscaling policies for variable demand

## Disaster Recovery

### Backup Strategy

- DynamoDB: Point-in-time recovery (enabled)
- S3: Versioning enabled, cross-region replication (optional)
- KMS keys: Multi-region backup (AWS managed)

### Recovery Time Objectives (RTO)

- **Critical data loss**: < 1 hour (DynamoDB PITR)
- **Service unavailability**: < 5 minutes (multi-region failover)

### High Availability

- Multi-AZ deployment (automatic)
- DynamoDB replication across AZs
- API Gateway regional endpoint with scaling
- CloudFront global edge network
