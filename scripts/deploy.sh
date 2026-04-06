#!/bin/bash
# Outcome.Lab Deployment Script
# Deploys the complete stack to AWS

set -e

echo "=== Outcome.Lab Deployment ==="
echo ""

# Check prerequisites
if ! command -v aws &> /dev/null; then
  echo "Error: AWS CLI not found. Please install it first."
  exit 1
fi

if ! command -v node &> /dev/null; then
  echo "Error: Node.js not found. Please install it first."
  exit 1
fi

# Get environment
ENVIRONMENT=${1:-dev}
REGION=${AWS_REGION:-us-east-1}

echo "Environment: $ENVIRONMENT"
echo "Region: $REGION"
echo ""

# Install dependencies
echo "Installing dependencies..."
npm install
cd frontend && npm install && cd ..

# Build TypeScript
echo "Building CDK infrastructure..."
npm run build

# Bootstrap CDK (if needed)
echo "Bootstrapping CDK environment..."
npm run cdk:bootstrap || true

# Generate frontend config
echo "Generating frontend configuration..."
bash scripts/generate-config.sh

# Build frontend
echo "Building frontend..."
cd frontend && npm run build && cd ..

# Deploy stacks
echo "Deploying infrastructure..."
npm run cdk:deploy

echo ""
echo "=== Deployment Complete ==="
echo "Frontend: Check CloudFormation outputs for distribution URL"
echo "API: Check CloudFormation outputs for API Gateway endpoint"
