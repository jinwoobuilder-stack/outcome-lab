# Outcome.Lab Deployment Guide

Complete step-by-step guide for deploying Outcome.Lab to AWS.

## Prerequisites Checklist

- [ ] AWS Account with appropriate permissions
- [ ] AWS CLI v2 installed and configured
- [ ] Node.js 18+ and npm installed
- [ ] TypeScript 5.0+ installed
- [ ] CDK CLI v2 installed (`npm install -g aws-cdk`)
- [ ] Bedrock model access enabled (Claude Opus/Sonnet)
- [ ] Git and GitHub access (if using version control)

## Step 1: Environment Setup

### 1.1 Install Dependencies

```bash
cd outcome-lab
npm install
```

### 1.2 Configure AWS Credentials

```bash
# Option A: Using AWS CLI named profile
aws configure --profile outcome-lab
# Enter: Access Key ID, Secret Access Key, Region (us-east-1 recommended)

# Option B: Using environment variables
export AWS_PROFILE=outcome-lab
export AWS_REGION=us-east-1
export CDK_DEFAULT_ACCOUNT=123456789012  # Your AWS account ID
export CDK_DEFAULT_REGION=us-east-1
```

### 1.3 Verify AWS Access

```bash
# Check AWS credentials
aws sts get-caller-identity

# Expected output:
# {
#   "UserId": "AIDAI...",
#   "Account": "123456789012",
#   "Arn": "arn:aws:iam::123456789012:user/..."
# }
```

### 1.4 Enable Bedrock Models

Navigate to AWS Console → Bedrock → Model Access:

1. Search for "Claude Opus 4" (Anthropic)
2. Click "Request access"
3. Agree to terms
4. Wait for approval (usually instant for on-demand)
5. Repeat for "Claude Sonnet 4"
6. Repeat for "Titan Embeddings" (for knowledge base)

Verify:
```bash
aws bedrock list-foundation-models --region us-east-1 | grep -E "opus|sonnet"
```

## Step 2: CDK Bootstrap

Required for first deployment in your account/region:

```bash
# Bootstrap your account for CDK
cdk bootstrap aws://123456789012/us-east-1

# If using named profile:
cdk bootstrap aws://123456789012/us-east-1 --profile outcome-lab

# Expected output:
# ✅ Environment aws://123456789012/us-east-1 bootstrapped.
```

## Step 3: Synthesize and Validate

### 3.1 Synthesize CloudFormation Template

```bash
npm run cdk:synth
```

This generates `cdk.out/` with CloudFormation templates. Review any warnings.

### 3.2 Validate Syntax

```bash
cdk ls

# Expected output:
# OutcomeLabCoreStack
# OutcomeLabAgentStack
# OutcomeLabApiStack
# OutcomeLabKnowledgeBaseStack
```

### 3.3 Preview Changes (for subsequent deployments)

```bash
cdk diff OutcomeLabCoreStack
# Shows added/removed/modified resources
```

## Step 4: Deploy Stacks

### Option A: Deploy All Stacks (Recommended First Time)

```bash
npm run cdk:deploy

# Requires interactive approval:
# ? Do you wish to continue with these changes (y/n)?
# y
```

**Deployment time**: ~15-20 minutes total

### Option B: Deploy Stacks Sequentially

For more control and faster iterations:

```bash
# 1. Core Stack (foundational infrastructure)
echo "Deploying Core Stack..."
npm run cdk:deploy:core
# ✅ OutcomeLabCoreStack deployment complete (~5 min)

# 2. Agent Stack (depends on Core)
echo "Deploying Agent Stack..."
npm run cdk:deploy:agents
# ✅ OutcomeLabAgentStack deployment complete (~5 min)

# 3. API Stack (depends on Core + Agent)
echo "Deploying API Stack..."
npm run cdk:deploy:api
# ✅ OutcomeLabApiStack deployment complete (~5 min)

# 4. Knowledge Base Stack (depends on Core)
echo "Deploying Knowledge Base Stack..."
npm run cdk:deploy:kb
# ✅ OutcomeLabKnowledgeBaseStack deployment complete (~3 min)
```

### Option C: Deploy with Custom Context

```bash
# Deploy to production environment
cdk deploy --all \
  --context environment=prod \
  --require-approval never  # Skip confirmation for CI/CD

# Deploy to specific region
cdk deploy --all \
  --region eu-west-1
```

## Step 5: Post-Deployment Configuration

### 5.1 Retrieve Outputs

```bash
# Get CloudFormation outputs
aws cloudformation describe-stacks \
  --stack-name OutcomeLabCoreStack \
  --query 'Stacks[0].Outputs[*].[OutputKey,OutputValue]' \
  --output table

# Expected outputs:
# ├─ KmsKeyArn
# ├─ WorkshopTableName
# ├─ UserPoolId
# ├─ UserPoolClientId
# ├─ FrontendBucketName
# └─ DistributionDomain
```

### 5.2 Create Initial Admin User

```bash
# Get User Pool ID
USER_POOL_ID=$(aws cloudformation describe-stacks \
  --stack-name OutcomeLabCoreStack \
  --query 'Stacks[0].Outputs[?OutputKey==`UserPoolId`].OutputValue' \
  --output text)

# Create admin user
aws cognito-idp admin-create-user \
  --user-pool-id $USER_POOL_ID \
  --username admin@outcome-lab.com \
  --temporary-password TempPass123! \
  --message-action SUPPRESS

# Set permanent password
aws cognito-idp admin-set-user-password \
  --user-pool-id $USER_POOL_ID \
  --username admin@outcome-lab.com \
  --password SecureAdminPass123! \
  --permanent

# Add to admin group
aws cognito-idp admin-add-user-to-group \
  --user-pool-id $USER_POOL_ID \
  --username admin@outcome-lab.com \
  --group-name admin

echo "✅ Admin user created: admin@outcome-lab.com"
```

### 5.3 Enable MFA for Admin User

```bash
# For SMS-based MFA (requires phone number)
aws cognito-idp admin-set-user-mfa-preference \
  --user-pool-id $USER_POOL_ID \
  --username admin@outcome-lab.com \
  --sms-mfa-settings Priority=1,Enabled=true

# For TOTP (authenticator app)
# Configure in frontend Cognito hosted UI
```

### 5.4 Create Test Users

```bash
# Create facilitator user
aws cognito-idp admin-create-user \
  --user-pool-id $USER_POOL_ID \
  --username facilitator@outcome-lab.com \
  --temporary-password TempPass123! \
  --message-action SUPPRESS

aws cognito-idp admin-set-user-password \
  --user-pool-id $USER_POOL_ID \
  --username facilitator@outcome-lab.com \
  --password SecureFacilitatorPass123! \
  --permanent

aws cognito-idp admin-add-user-to-group \
  --user-pool-id $USER_POOL_ID \
  --username facilitator@outcome-lab.com \
  --group-name facilitator

# Create participant user
aws cognito-idp admin-create-user \
  --user-pool-id $USER_POOL_ID \
  --username participant@outcome-lab.com \
  --temporary-password TempPass123! \
  --message-action SUPPRESS

aws cognito-idp admin-set-user-password \
  --user-pool-id $USER_POOL_ID \
  --username participant@outcome-lab.com \
  --password SecureParticipantPass123! \
  --permanent

aws cognito-idp admin-add-user-to-group \
  --user-pool-id $USER_POOL_ID \
  --username participant@outcome-lab.com \
  --group-name participant

echo "✅ Test users created"
```

### 5.5 Deploy Frontend

```bash
# Get CloudFront distribution info
FRONTEND_BUCKET=$(aws cloudformation describe-stacks \
  --stack-name OutcomeLabCoreStack \
  --query 'Stacks[0].Outputs[?OutputKey==`FrontendBucketName`].OutputValue' \
  --output text)

DISTRIBUTION_ID=$(aws cloudformation describe-stacks \
  --stack-name OutcomeLabCoreStack \
  --query 'Stacks[0].Outputs[?OutputKey==`DistributionId`].OutputValue' \
  --output text)

# Build frontend
cd frontend
npm install
npm run build

# Deploy to S3
aws s3 sync ./dist s3://$FRONTEND_BUCKET/ \
  --delete \
  --cache-control max-age=3600

# Invalidate CloudFront cache
aws cloudfront create-invalidation \
  --distribution-id $DISTRIBUTION_ID \
  --paths "/*"

echo "✅ Frontend deployed to CloudFront"
```

### 5.6 Populate Knowledge Base

```bash
# Get KB bucket name
KB_BUCKET=$(aws cloudformation describe-stacks \
  --stack-name OutcomeLabKnowledgeBaseStack \
  --query 'Stacks[0].Outputs[?OutputKey==`KBSourceBucketName`].OutputValue' \
  --output text)

# Upload sample documents
aws s3 cp ./kb-sources/ s3://$KB_BUCKET/ --recursive

# Trigger KB sync
API_ENDPOINT=$(aws cloudformation describe-stacks \
  --stack-name OutcomeLabApiStack \
  --query 'Stacks[0].Outputs[?OutputKey==`ApiEndpoint`].OutputValue' \
  --output text)

curl -X POST $API_ENDPOINT/knowledge-base/sync \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json"

echo "✅ Knowledge base synced"
```

## Step 6: Health Checks

### 6.1 API Health

```bash
# Get API endpoint
API_ENDPOINT=$(aws cloudformation describe-stacks \
  --stack-name OutcomeLabApiStack \
  --query 'Stacks[0].Outputs[?OutputKey==`ApiEndpoint`].OutputValue' \
  --output text)

# Test unauthenticated endpoint (should fail)
curl -X GET $API_ENDPOINT/workshops
# Expected: 401 Unauthorized

echo "✅ API is healthy and requires authentication"
```

### 6.2 DynamoDB Connectivity

```bash
WORKSHOP_TABLE=$(aws cloudformation describe-stacks \
  --stack-name OutcomeLabCoreStack \
  --query 'Stacks[0].Outputs[?OutputKey==`WorkshopTableName`].OutputValue' \
  --output text)

aws dynamodb describe-table --table-name $WORKSHOP_TABLE

echo "✅ DynamoDB is accessible"
```

### 6.3 Bedrock Models

```bash
# Test Claude Opus invocation
aws bedrock-runtime invoke-model \
  --model-id anthropic.claude-opus-4-1-20250805-v1 \
  --body '{"anthropic_version":"bedrock-2023-06-01","max_tokens":100,"messages":[{"role":"user","content":"Hello"}]}' \
  /dev/stdout | jq '.content[0].text'

echo "✅ Bedrock models are accessible"
```

### 6.4 CloudWatch Logs

```bash
# Check Lambda execution logs
aws logs tail /aws/outcome-lab/journey-agent --follow

# Check API Gateway logs
aws logs tail /aws/api-gateway/outcome-lab-api --follow

echo "✅ CloudWatch logs are being recorded"
```

## Step 7: Verify Deployment

### 7.1 Create Test Workshop

```bash
# Get user token
USER_POOL_ID=$(aws cloudformation describe-stacks \
  --stack-name OutcomeLabCoreStack \
  --query 'Stacks[0].Outputs[?OutputKey==`UserPoolId`].OutputValue' \
  --output text)

CLIENT_ID=$(aws cloudformation describe-stacks \
  --stack-name OutcomeLabCoreStack \
  --query 'Stacks[0].Outputs[?OutputKey==`UserPoolClientId`].OutputValue' \
  --output text)

# Authenticate (using AWS CLI, boto3, or SDK)
# Get token and save to $TOKEN variable

# Create workshop
curl -X POST $API_ENDPOINT/workshops \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "facilitatorId": "facilitator123",
    "title": "Test Workshop",
    "description": "Testing deployment"
  }'

echo "✅ Workshop creation successful"
```

### 7.2 Monitor Step Functions

```bash
# List recent executions
aws stepfunctions list-executions \
  --state-machine-arn arn:aws:states:us-east-1:ACCOUNT:stateMachine:outcome-lab-dev-sm-outcome-pipeline

echo "✅ Step Functions available for testing"
```

## Step 8: Configure Custom Domain (Optional)

```bash
# Create CloudFront distribution custom domain
# 1. Generate or import SSL certificate in ACM
# 2. Update CloudFront distribution alternate domain names
# 3. Add CNAME record to your DNS provider

# Update API Gateway custom domain
# 1. Create API Gateway domain name
# 2. Link to regional endpoint
# 3. Add CNAME record to DNS

echo "✅ Custom domain configured"
```

## Step 9: Setup Monitoring & Alarms

```bash
# Create SNS topic for alarms
aws sns create-topic --name outcome-lab-alerts

# Create CloudWatch alarm for Lambda errors
aws cloudwatch put-metric-alarm \
  --alarm-name outcome-lab-lambda-errors \
  --alarm-description "Alert on Lambda errors" \
  --metric-name Errors \
  --namespace AWS/Lambda \
  --statistic Sum \
  --period 60 \
  --threshold 5 \
  --comparison-operator GreaterThanThreshold \
  --alarm-actions arn:aws:sns:us-east-1:ACCOUNT:outcome-lab-alerts

# Create Dashboard
aws cloudwatch put-dashboard \
  --dashboard-name OutcomeLabDashboard \
  --dashboard-body file://dashboard.json

echo "✅ Monitoring configured"
```

## Step 10: Backup & Disaster Recovery

```bash
# Enable DynamoDB backups
aws dynamodb create-backup \
  --table-name $WORKSHOP_TABLE \
  --backup-name workshop-backup-$(date +%Y%m%d)

# Enable S3 bucket versioning (already enabled)
# Enable cross-region replication (optional)

aws s3api put-bucket-replication \
  --bucket $FRONTEND_BUCKET \
  --replication-configuration file://replication.json

echo "✅ Backup strategy configured"
```

## Troubleshooting

### Deployment Fails with Permission Error

```bash
# Solution: Check IAM permissions
aws iam get-user
# Ensure user has: CloudFormation, DynamoDB, S3, Lambda, Bedrock, Cognito, KMS permissions
```

### Bedrock Models Not Available

```bash
# Solution: Request model access in Bedrock console
# Or check region availability
aws bedrock list-foundation-models --region us-east-1
```

### Lambda Timeout During Deployment

```bash
# Solution: Increase CDK deployment timeout
cdk deploy --method direct
```

### DynamoDB Throttling

```bash
# Solution: Switch to PAY_PER_REQUEST billing in core-stack.ts
billingMode: dynamodb.BillingMode.PAY_PER_REQUEST
```

### CloudFront Cache Issues

```bash
# Clear cache
aws cloudfront create-invalidation \
  --distribution-id $DISTRIBUTION_ID \
  --paths "/*"
```

## Rollback

If deployment fails or needs to be reverted:

```bash
# Rollback specific stack
aws cloudformation cancel-update-stack \
  --stack-name OutcomeLabCoreStack

# Or delete stacks (WARNING: Deletes data)
cdk destroy OutcomeLabApiStack OutcomeLabAgentStack

# Data in DynamoDB with PITR can be recovered
```

## Next Steps

1. **Test the API**: Create workshops, add pain points, trigger agents
2. **Monitor CloudWatch**: Track Lambda and API performance
3. **Configure CI/CD**: Set up GitHub Actions or CodePipeline
4. **Setup custom domain**: Configure DNS and certificates
5. **Enable advanced monitoring**: Setup X-Ray, DataDog, or New Relic
6. **Configure scaling**: Set up autoscaling policies for peak times
7. **Plan DR strategy**: Enable cross-region replication if needed

## Support

For issues:
1. Check CloudWatch Logs: `/aws/outcome-lab/*`
2. Review CloudFormation events: `aws cloudformation describe-stack-events`
3. Check Bedrock API status
4. Verify IAM permissions
5. Run CDK diff to see differences

```bash
# Full diagnostic dump
aws cloudformation describe-stack-resources --stack-name OutcomeLabCoreStack
aws logs describe-log-groups --log-group-name-prefix /aws/outcome-lab
aws dynamodb list-tables
aws apigateway get-rest-apis
```

## Cleanup

To remove all resources and stop incurring costs:

```bash
# Destroy all stacks
npm run cdk:destroy

# Confirm deletion:
# ? Are you sure? (y/n)
# y
```

**Note**: This permanently deletes CloudFormation stacks but DynamoDB point-in-time recovery allows data recovery for 35 days.
