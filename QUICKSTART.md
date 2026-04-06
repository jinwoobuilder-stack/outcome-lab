# Outcome.Lab CDK - Quick Start Guide

Get Outcome.Lab deployed to AWS in 15 minutes.

## Prerequisites

```bash
# Check prerequisites
node --version          # Need 18+
npm --version           # Need 8+
aws --version           # Need AWS CLI v2
cdk --version           # Need CDK CLI v2
```

## Deploy Now

### Step 1: Setup (2 min)

```bash
# Clone and install
git clone <repo-url> outcome-lab
cd outcome-lab
npm install

# Configure AWS
export AWS_PROFILE=default  # or your profile
export AWS_REGION=us-east-1
```

### Step 2: Bootstrap (1 min)

```bash
# One-time setup per account/region
cdk bootstrap
```

### Step 3: Deploy (10 min)

```bash
# Deploy all stacks
npm run cdk:deploy

# OR deploy sequentially
npm run cdk:deploy:core    # 5 min
npm run cdk:deploy:agents  # 3 min
npm run cdk:deploy:api     # 3 min
npm run cdk:deploy:kb      # 2 min
```

### Step 4: Get Outputs (1 min)

```bash
# Retrieve deployment outputs
aws cloudformation describe-stacks \
  --stack-name OutcomeLabCoreStack \
  --query 'Stacks[0].Outputs' \
  --output table
```

## Key Outputs

```
API Endpoint:     https://xxxxx.execute-api.us-east-1.amazonaws.com/
User Pool ID:     us-east-1_xxxxxx
Cognito Client:   xxxxxxxxxxxxxx
Frontend Domain:  dxxxxx.cloudfront.net
```

## Test the Deployment

### Create Admin User

```bash
USER_POOL_ID=us-east-1_xxxxxx  # From above

aws cognito-idp admin-create-user \
  --user-pool-id $USER_POOL_ID \
  --username admin@test.com \
  --temporary-password TempPass123!

aws cognito-idp admin-set-user-password \
  --user-pool-id $USER_POOL_ID \
  --username admin@test.com \
  --password AdminPass123! \
  --permanent

aws cognito-idp admin-add-user-to-group \
  --user-pool-id $USER_POOL_ID \
  --username admin@test.com \
  --group-name admin
```

### Login & Get Token

```bash
CLIENT_ID=xxxxxxxxxxxxxx  # From outputs

# Use AWS CLI to get token (or implement in your app)
aws cognito-idp initiate-auth \
  --client-id $CLIENT_ID \
  --auth-flow USER_PASSWORD_AUTH \
  --auth-parameters USERNAME=admin@test.com,PASSWORD=AdminPass123!
```

### Create Workshop

```bash
API_ENDPOINT=https://xxxxx.execute-api.us-east-1.amazonaws.com/
TOKEN=eyJhbGciOi...  # From above response

curl -X POST $API_ENDPOINT/workshops \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "facilitatorId": "fac001",
    "title": "Product Discovery",
    "description": "Test workshop"
  }'

# Response:
# {
#   "workshopId": "uuid",
#   "createdAt": "2024-01-15T10:00:00.000Z",
#   "status": "CREATED"
# }
```

### Add Pain Points

```bash
WORKSHOP_ID=uuid-from-above

curl -X POST $API_ENDPOINT/pain-points \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "workshopId": "'$WORKSHOP_ID'",
    "painPoint": "Slow data processing",
    "severity": "HIGH",
    "impactArea": "Operations"
  }'
```

### Start Pipeline

```bash
curl -X POST $API_ENDPOINT/orchestrator/start \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "workshopId": "'$WORKSHOP_ID'"
  }'

# Response:
# {
#   "executionId": "exec-uuid",
#   "status": "RUNNING"
# }
```

### Monitor Execution

```bash
EXECUTION_ID=exec-uuid

curl -X GET $API_ENDPOINT/orchestrator/status/$EXECUTION_ID \
  -H "Authorization: Bearer $TOKEN"

# Response shows progress through each agent
```

## View Logs

```bash
# Journey Agent logs
aws logs tail /aws/outcome-lab/journey-agent --follow

# API requests
aws logs tail /aws/outcome-lab/api-requests --follow

# Step Functions
aws stepfunctions describe-execution \
  --execution-arn arn:aws:states:us-east-1:ACCOUNT:execution:outcome-lab-dev-sm-outcome-pipeline:EXECUTION_ID
```

## Architecture

```
Your Frontend (React/Vue)
    ↓ HTTPS
API Gateway (Cognito protected)
    ├─ /workshops → Lambda → DynamoDB
    ├─ /pain-points → Lambda → DynamoDB
    ├─ /agents/* → Lambda → Bedrock (Claude)
    └─ /orchestrator → Lambda → Step Functions
         ↓
    Step Functions Pipeline
    ├─ Pain Analysis
    ├─ Journey Agent (Opus)
    ├─ Persona Agent (Sonnet)
    ├─ PRD Agent (Opus)
    ├─ Research Agent (Sonnet)
    ├─ Narrative Agent (Opus)
    └─ Builder Agent (Opus)
         ↓
    DynamoDB (artifacts, state)
    S3 (output documents)
    OpenSearch (KB vector store)
```

## Common Commands

```bash
# Synthesize (preview changes)
npm run cdk:synth

# Deploy with approval
npm run cdk:deploy

# Deploy without prompts (CI/CD)
cdk deploy --all --require-approval never

# View deployed resources
aws cloudformation describe-stack-resources \
  --stack-name OutcomeLabCoreStack

# View logs
aws logs tail /aws/outcome-lab/ --follow

# Destroy everything
npm run cdk:destroy

# Context settings
cdk ls  # List stacks
cdk diff OutcomeLabCoreStack  # View changes
```

## Customization

### Change Environment

```bash
# Deploy to production
cdk deploy --all -c environment=prod

# Deploy to specific region
cdk deploy --all --region eu-west-1
```

### Modify Stacks

Edit `lib/stacks/*.ts`:
- **core-stack.ts**: DynamoDB, S3, Cognito, CloudFront
- **agent-stack.ts**: Agents, Step Functions, SQS
- **api-stack.ts**: API endpoints, Lambda handlers
- **knowledge-base-stack.ts**: OpenSearch, KB

Redeploy:
```bash
npm run cdk:synth
npm run cdk:deploy
```

### Add Lambda Handler

1. Create `lambda/my-handler.py`
2. Add to `api-stack.ts` endpoint
3. Redeploy

```bash
npm run cdk:deploy:api
```

## Costs

Monthly estimate (development):
- DynamoDB: $2 (on-demand, low usage)
- Lambda: $3 (free tier + minimal usage)
- S3: $1 (storage)
- API Gateway: $1 (minimal requests)
- **Total**: ~$7/month

Production (high usage):
- Scale DynamoDB to provisioned capacity
- Enable Lambda provisioned concurrency
- Enable CloudFront caching
- **Estimated**: $200-500/month

## Troubleshooting

### Bedrock Models Not Found

```bash
# Enable model access in AWS Console
# Bedrock → Model Access → Request access

# Or verify via CLI
aws bedrock list-foundation-models --region us-east-1 | grep claude
```

### Cognito Token Errors

```bash
# Verify user exists
aws cognito-idp admin-get-user \
  --user-pool-id $USER_POOL_ID \
  --username admin@test.com

# Reset password
aws cognito-idp admin-set-user-password \
  --user-pool-id $USER_POOL_ID \
  --username admin@test.com \
  --password NewPass123! \
  --permanent
```

### Lambda Timeout

In `agent-stack.ts`:
```typescript
timeout: Duration.minutes(30),  // Increase from 15
```

### API Gateway 403

```bash
# Check authorizer
aws apigateway get-authorizers --rest-api-id $API_ID

# Verify token
# Use https://jwt.io to decode token
```

## Next Steps

1. **Build Frontend**: React app to call API
2. **Configure Domain**: Custom domain with Route 53
3. **Setup CI/CD**: GitHub Actions or CodePipeline
4. **Add Monitoring**: CloudWatch dashboards
5. **Scale Production**: Reserved capacity, multi-region

## Documentation

- **README.md** - Full reference
- **ARCHITECTURE.md** - Technical details
- **DEPLOYMENT.md** - Step-by-step guide
- **FILES.md** - File inventory

## Support

```bash
# Check stack status
aws cloudformation describe-stacks --stack-name OutcomeLabCoreStack

# View recent events
aws cloudformation describe-stack-events \
  --stack-name OutcomeLabCoreStack \
  --query 'StackEvents[0:10]'

# Check Lambda errors
aws logs filter-log-events \
  --log-group-name /aws/outcome-lab/journey-agent \
  --filter-pattern "ERROR"
```

## Summary

✅ Deploy: 15 minutes
✅ Test: 5 minutes
✅ Customize: Depends on changes
✅ Monitor: CloudWatch, AWS Console

You now have:
- 5 DynamoDB tables
- 4 S3 buckets
- API Gateway with 10+ endpoints
- 6 AI agents (Claude Opus/Sonnet)
- Step Functions pipeline
- Cognito authentication
- CloudFront CDN

**Ready to build outcome-driven workshops!**
