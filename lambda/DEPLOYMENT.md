# Outcome.Lab Lambda Deployment Guide

Complete deployment instructions for the six AI sub-agent Lambda handlers powering Outcome.Lab.

## Prerequisites

- AWS Account with appropriate IAM permissions
- Python 3.14 runtime available
- AWS CLI configured
- Bedrock models access (Claude Opus 4.6, Claude Sonnet 4.6)

## Step 1: Set Up DynamoDB Tables

Create the three required DynamoDB tables:

```bash
# Workshops table
aws dynamodb create-table \
  --table-name outcome-labs-workshops \
  --attribute-definitions AttributeName=id,AttributeType=S \
  --key-schema AttributeName=id,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST \
  --tags Key=Project,Value=OutcomeLab

# Pain Points table
aws dynamodb create-table \
  --table-name outcome-labs-pain-points \
  --attribute-definitions \
    AttributeName=id,AttributeType=S \
    AttributeName=workshop_id,AttributeType=S \
  --key-schema AttributeName=id,KeyType=HASH \
  --global-secondary-indexes \
    IndexName=workshop_id-index,\
Keys=[{AttributeName=workshop_id,KeyType=HASH}],\
Projection={ProjectionType=ALL},\
ProvisionedThroughput={ReadCapacityUnits=5,WriteCapacityUnits=5} \
  --billing-mode PAY_PER_REQUEST \
  --tags Key=Project,Value=OutcomeLab

# Artifacts table
aws dynamodb create-table \
  --table-name outcome-labs-artifacts \
  --attribute-definitions AttributeName=id,AttributeType=S \
  --key-schema AttributeName=id,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST \
  --tags Key=Project,Value=OutcomeLab
```

## Step 2: Create Lambda Execution Role

```bash
# Create trust policy
cat > trust-policy.json << 'EOF'
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Service": "lambda.amazonaws.com"
      },
      "Action": "sts:AssumeRole"
    }
  ]
}
EOF

# Create role
aws iam create-role \
  --role-name outcome-lab-lambda-role \
  --assume-role-policy-document file://trust-policy.json

# Create policy for Bedrock and DynamoDB
cat > lambda-policy.json << 'EOF'
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "bedrock:InvokeModel",
        "bedrock:InvokeModelWithResponseStream"
      ],
      "Resource": "arn:aws:bedrock:*:*:inference-profile/*"
    },
    {
      "Effect": "Allow",
      "Action": [
        "bedrock-agent-runtime:Retrieve",
        "bedrock-agent-runtime:RetrieveAndGenerate"
      ],
      "Resource": "*"
    },
    {
      "Effect": "Allow",
      "Action": [
        "dynamodb:GetItem",
        "dynamodb:PutItem",
        "dynamodb:UpdateItem",
        "dynamodb:DeleteItem",
        "dynamodb:Query",
        "dynamodb:Scan",
        "dynamodb:BatchWriteItem"
      ],
      "Resource": [
        "arn:aws:dynamodb:*:*:table/outcome-labs-*"
      ]
    },
    {
      "Effect": "Allow",
      "Action": [
        "logs:CreateLogGroup",
        "logs:CreateLogStream",
        "logs:PutLogEvents"
      ],
      "Resource": "arn:aws:logs:*:*:*"
    }
  ]
}
EOF

# Attach policy
aws iam put-role-policy \
  --role-name outcome-lab-lambda-role \
  --policy-name outcome-lab-lambda-policy \
  --policy-document file://lambda-policy.json
```

## Step 3: Create Lambda Layer

```bash
# Create layer directory structure
mkdir -p lambda-layer/python/lib/python3.14/site-packages

# Install dependencies
cd lambda-layer/python/lib/python3.14/site-packages
pip install -r ../../../../layers/processing-deps/requirements.txt

# Create layer
cd /path/to/lambda/root
zip -r processing-deps-layer.zip lambda-layer/

# Publish layer to AWS
aws lambda publish-layer-version \
  --layer-name outcome-lab-processing-deps \
  --zip-file fileb://processing-deps-layer.zip \
  --compatible-runtimes python3.14 \
  --compatible-architectures arm64
```

## Step 4: Package Lambda Functions

Create deployment packages for each handler:

```bash
#!/bin/bash

# Create temporary directory
TEMP_DIR=$(mktemp -d)

# Copy shared modules
cp -r lambda/shared ${TEMP_DIR}/
cp -r lambda/prompts ${TEMP_DIR}/

# Package each handler
for handler in workshop pain_points asis_tobe persona prd research prfaq mvp knowledge_base orchestrator stream; do
  mkdir -p ${TEMP_DIR}/${handler}
  cp lambda/api/${handler}_handler.py ${TEMP_DIR}/${handler}/lambda_function.py
  cp -r lambda/shared ${TEMP_DIR}/${handler}/
  cp -r lambda/prompts ${TEMP_DIR}/${handler}/
  cd ${TEMP_DIR}/${handler}
  zip -r ../${handler}-handler.zip .
  cd -
done

# Copy packages to deployment directory
cp ${TEMP_DIR}/*-handler.zip ./deployment/

echo "Deployment packages created in ./deployment/"
```

## Step 5: Deploy Lambda Functions

```bash
#!/bin/bash

ROLE_ARN="arn:aws:iam::ACCOUNT_ID:role/outcome-lab-lambda-role"
LAYER_ARN="arn:aws:lambda:REGION:ACCOUNT_ID:layer:outcome-lab-processing-deps:VERSION"

declare -A HANDLERS=(
  [workshop]="lambda.api.workshop_handler.handler"
  [pain_points]="lambda.api.pain_points_handler.handler"
  [asis_tobe]="lambda.api.asis_tobe_handler.handler"
  [persona]="lambda.api.persona_handler.handler"
  [prd]="lambda.api.prd_handler.handler"
  [research]="lambda.api.research_handler.handler"
  [prfaq]="lambda.api.prfaq_handler.handler"
  [mvp]="lambda.api.mvp_handler.handler"
  [knowledge_base]="lambda.api.knowledge_base_handler.handler"
  [orchestrator]="lambda.api.orchestrator_handler.handler"
  [stream]="lambda.api.stream_handler.handler"
)

MEMORY_MAP=(
  [workshop]=256
  [pain_points]=512
  [asis_tobe]=512
  [persona]=512
  [prd]=512
  [research]=512
  [prfaq]=512
  [mvp]=1024
  [knowledge_base]=256
  [orchestrator]=256
  [stream]=512
)

for handler in "${!HANDLERS[@]}"; do
  echo "Deploying $handler handler..."

  aws lambda create-function \
    --function-name outcome-lab-${handler}-handler \
    --runtime python3.14 \
    --role ${ROLE_ARN} \
    --handler lambda_function.handler \
    --zip-file fileb://deployment/${handler}-handler.zip \
    --memory-size ${MEMORY_MAP[$handler]} \
    --timeout 300 \
    --architectures arm64 \
    --layers ${LAYER_ARN} \
    --environment Variables="{
      WORKSHOPS_TABLE=outcome-labs-workshops,
      PAIN_POINTS_TABLE=outcome-labs-pain-points,
      ARTIFACTS_TABLE=outcome-labs-artifacts,
      ALLOWED_ORIGIN=https://outcome-lab.example.com
    }" \
    --tags Project=OutcomeLab Handler=${handler}
done
```

## Step 6: Set Up API Gateway

```bash
# Create REST API
API_ID=$(aws apigateway create-rest-api \
  --name outcome-lab-api \
  --description "Outcome.Lab Workshop Platform API" \
  --query 'id' --output text)

# Get root resource
ROOT_ID=$(aws apigateway get-resources \
  --rest-api-id ${API_ID} \
  --query 'items[0].id' --output text)

# Create /workshops resource
WORKSHOPS_ID=$(aws apigateway create-resource \
  --rest-api-id ${API_ID} \
  --parent-id ${ROOT_ID} \
  --path-part workshops \
  --query 'id' --output text)

# Create POST method on /workshops
aws apigateway put-method \
  --rest-api-id ${API_ID} \
  --resource-id ${WORKSHOPS_ID} \
  --http-method POST \
  --authorization-type NONE

# Create Lambda integration
aws apigateway put-integration \
  --rest-api-id ${API_ID} \
  --resource-id ${WORKSHOPS_ID} \
  --http-method POST \
  --type AWS_PROXY \
  --integration-http-method POST \
  --uri arn:aws:apigateway:REGION:lambda:path/2015-03-31/functions/arn:aws:lambda:REGION:ACCOUNT_ID:function:outcome-lab-workshop-handler/invocations

# Deploy API
aws apigateway create-deployment \
  --rest-api-id ${API_ID} \
  --stage-name prod
```

## Step 7: Configure Optional Knowledge Base

If using Bedrock Knowledge Base:

```bash
# Update Lambda environment variables
for handler in workshop pain_points asis_tobe persona prd research prfaq mvp stream; do
  aws lambda update-function-configuration \
    --function-name outcome-lab-${handler}-handler \
    --environment Variables="{
      WORKSHOPS_TABLE=outcome-labs-workshops,
      PAIN_POINTS_TABLE=outcome-labs-pain-points,
      ARTIFACTS_TABLE=outcome-labs-artifacts,
      KNOWLEDGE_BASE_ID=<your-kb-id>,
      ALLOWED_ORIGIN=https://outcome-lab.example.com
    }"
done
```

## Step 8: Set Up Step Functions for Orchestration

```bash
# Create state machine definition
cat > state-machine.json << 'EOF'
{
  "Comment": "Outcome.Lab full pipeline execution",
  "StartAt": "AnalyzePainPoints",
  "States": {
    "AnalyzePainPoints": {
      "Type": "Task",
      "Resource": "arn:aws:lambda:REGION:ACCOUNT_ID:function:outcome-lab-pain-points-handler",
      "Next": "ParallelAgents"
    },
    "ParallelAgents": {
      "Type": "Parallel",
      "Branches": [
        {
          "StartAt": "GeneratePersonas",
          "States": {
            "GeneratePersonas": {
              "Type": "Task",
              "Resource": "arn:aws:lambda:REGION:ACCOUNT_ID:function:outcome-lab-persona-handler",
              "End": true
            }
          }
        },
        {
          "StartAt": "GenerateAsIsToBe",
          "States": {
            "GenerateAsIsToBe": {
              "Type": "Task",
              "Resource": "arn:aws:lambda:REGION:ACCOUNT_ID:function:outcome-lab-asis-tobe-handler",
              "End": true
            }
          }
        }
      ],
      "Next": "GeneratePRD"
    },
    "GeneratePRD": {
      "Type": "Task",
      "Resource": "arn:aws:lambda:REGION:ACCOUNT_ID:function:outcome-lab-prd-handler",
      "Next": "GenerateArtifacts"
    },
    "GenerateArtifacts": {
      "Type": "Parallel",
      "Branches": [
        {
          "StartAt": "GenerateResearch",
          "States": {
            "GenerateResearch": {
              "Type": "Task",
              "Resource": "arn:aws:lambda:REGION:ACCOUNT_ID:function:outcome-lab-research-handler",
              "End": true
            }
          }
        },
        {
          "StartAt": "GeneratePRFAQ",
          "States": {
            "GeneratePRFAQ": {
              "Type": "Task",
              "Resource": "arn:aws:lambda:REGION:ACCOUNT_ID:function:outcome-lab-prfaq-handler",
              "End": true
            }
          }
        },
        {
          "StartAt": "GenerateMVP",
          "States": {
            "GenerateMVP": {
              "Type": "Task",
              "Resource": "arn:aws:lambda:REGION:ACCOUNT_ID:function:outcome-lab-mvp-handler",
              "End": true
            }
          }
        }
      ],
      "End": true
    }
  }
}
EOF

# Create state machine
aws stepfunctions create-state-machine \
  --name outcome-lab-pipeline \
  --definition file://state-machine.json \
  --role-arn arn:aws:iam::ACCOUNT_ID:role/stepfunctions-outcome-lab-role
```

## Verification

```bash
# Test workshop creation
curl -X POST https://API_ENDPOINT/workshops \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Workshop",
    "industry": "SaaS",
    "company": "TestCorp",
    "facilitator": "John Doe",
    "participants": []
  }'

# Check CloudWatch logs
aws logs tail /aws/lambda/outcome-lab-workshop-handler --follow

# Monitor Bedrock usage
aws cloudwatch get-metric-statistics \
  --namespace AWS/Bedrock \
  --metric-name InvocationsCount \
  --start-time 2024-01-01T00:00:00Z \
  --end-time 2024-01-02T00:00:00Z \
  --period 3600 \
  --statistics Sum
```

## Cost Optimization

1. **Bedrock**: Pay per token for invocations
   - Use Sonnet for analysis tasks (faster, cheaper)
   - Use Opus for synthesis tasks (better quality)

2. **DynamoDB**: On-demand pricing
   - Monitor for unexpected usage spikes
   - Consider reserved capacity if high volume

3. **Lambda**: Pay per execution + GB-second
   - Optimize timeout settings (don't set too high)
   - Right-size memory allocation

4. **CloudWatch Logs**: Retention management
   - Set appropriate log retention (30 days recommended)

## Monitoring & Alerts

```bash
# Create CloudWatch alarm for Lambda errors
aws cloudwatch put-metric-alarm \
  --alarm-name outcome-lab-lambda-errors \
  --alarm-description "Alert on Lambda function errors" \
  --metric-name Errors \
  --namespace AWS/Lambda \
  --statistic Sum \
  --period 300 \
  --threshold 5 \
  --comparison-operator GreaterThanOrEqualToThreshold \
  --alarm-actions arn:aws:sns:REGION:ACCOUNT_ID:OutcomeLabAlerts

# Create CloudWatch dashboard
aws cloudwatch put-dashboard \
  --dashboard-name OutcomeLabMetrics \
  --dashboard-body file://dashboard-config.json
```

## Troubleshooting

### Lambda Timeout
- Increase timeout setting (max 900 seconds)
- Check Bedrock API latency
- Review DynamoDB throttling

### Bedrock Rate Limits
- Implement exponential backoff in bedrock_client.py
- Check current quota limits
- Request quota increase if needed

### DynamoDB Throttling
- Switch to on-demand billing
- Implement exponential backoff
- Check for full table scans

### CORS Issues
- Verify ALLOWED_ORIGIN environment variable
- Check browser CORS preflight requests
- Test with curl for non-browser clients

## Cleanup

```bash
# Delete Lambda functions
for handler in workshop pain_points asis_tobe persona prd research prfaq mvp knowledge_base orchestrator stream; do
  aws lambda delete-function --function-name outcome-lab-${handler}-handler
done

# Delete DynamoDB tables
aws dynamodb delete-table --table-name outcome-labs-workshops
aws dynamodb delete-table --table-name outcome-labs-pain-points
aws dynamodb delete-table --table-name outcome-labs-artifacts

# Delete IAM role and policies
aws iam delete-role-policy --role-name outcome-lab-lambda-role --policy-name outcome-lab-lambda-policy
aws iam delete-role --role-name outcome-lab-lambda-role

# Delete Lambda layer
aws lambda delete-layer-version --layer-name outcome-lab-processing-deps --version-number VERSION

# Delete API Gateway
aws apigateway delete-rest-api --rest-api-id API_ID

# Delete Step Functions state machine
aws stepfunctions delete-state-machine --state-machine-arn STATE_MACHINE_ARN
```

## Support & Additional Resources

- AWS Bedrock Documentation: https://docs.aws.amazon.com/bedrock/
- Lambda Best Practices: https://docs.aws.amazon.com/lambda/latest/dg/
- DynamoDB Guide: https://docs.aws.amazon.com/dynamodb/
- Step Functions: https://docs.aws.amazon.com/step-functions/
