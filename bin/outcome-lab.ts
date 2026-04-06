#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { OutcomeLabCoreStack } from '../lib/stacks/core-stack';
import { OutcomeLabAgentStack } from '../lib/stacks/agent-stack';
import { OutcomeLabApiStack } from '../lib/stacks/api-stack';
import { OutcomeLabKnowledgeBaseStack } from '../lib/stacks/knowledge-base-stack';

const app = new cdk.App();

// Determine environment
const environment = app.node.tryGetContext('environment') || 'dev';
const account = process.env.CDK_DEFAULT_ACCOUNT;
const region = process.env.CDK_DEFAULT_REGION || 'us-east-1';

const envConfig = {
  account,
  region,
};

// Stack instantiation order matters for dependencies
console.log(`Deploying Outcome.Lab to ${region} in ${environment} environment`);

// 1. Core Stack (foundational infrastructure)
const coreStack = new OutcomeLabCoreStack(app, 'OutcomeLabCoreStack', {
  env: envConfig,
  description: 'Outcome.Lab core infrastructure (storage, auth, CDN)',
});

// 2. Agent Stack (AI orchestration)
const agentStack = new OutcomeLabAgentStack(
  app,
  'OutcomeLabAgentStack',
  coreStack,
  {
    env: envConfig,
    description: 'Outcome.Lab agent orchestration (Step Functions, Bedrock)',
  }
);

agentStack.addDependency(coreStack);

// 3. API Stack (REST endpoints)
const apiStack = new OutcomeLabApiStack(
  app,
  'OutcomeLabApiStack',
  coreStack,
  agentStack,
  {
    env: envConfig,
    description: 'Outcome.Lab REST API (API Gateway, Lambda handlers)',
  }
);

apiStack.addDependency(coreStack);
apiStack.addDependency(agentStack);

// 4. Knowledge Base Stack (vector store for RAG)
const kbStack = new OutcomeLabKnowledgeBaseStack(
  app,
  'OutcomeLabKnowledgeBaseStack',
  coreStack,
  {
    env: envConfig,
    description: 'Outcome.Lab knowledge base (OpenSearch, Bedrock KB)',
  }
);

kbStack.addDependency(coreStack);

// Enable synthesizer
app.synth();
