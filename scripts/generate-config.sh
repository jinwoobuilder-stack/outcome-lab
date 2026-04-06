#!/bin/bash
# Generate frontend runtime configuration from CloudFormation outputs

set -e

echo "Generating frontend configuration..."

# Get stack outputs from CDK context or CloudFormation
OUTPUT_FILE="frontend/public/config.json"

# Create directory if it doesn't exist
mkdir -p "$(dirname "$OUTPUT_FILE")"

# Check if we can get outputs from CDK
if [ -f "cdk.context.json" ]; then
  echo "Reading configuration from cdk.context.json..."
  cat cdk.context.json | jq . > /dev/null || true
fi

# Generate config template
cat > "$OUTPUT_FILE" << 'EOF'
{
  "apiEndpoint": "{{API_ENDPOINT}}",
  "cognitoUserPoolId": "{{COGNITO_USER_POOL_ID}}",
  "cognitoClientId": "{{COGNITO_CLIENT_ID}}",
  "cognitoDomain": "{{COGNITO_DOMAIN}}",
  "region": "{{AWS_REGION}}",
  "artifactsBucket": "{{ARTIFACTS_BUCKET}}",
  "distributionDomain": "{{DISTRIBUTION_DOMAIN}}"
}
EOF

echo "Configuration template created at $OUTPUT_FILE"
echo "Note: Replace template variables with actual CloudFormation outputs after deployment"
