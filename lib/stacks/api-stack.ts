import * as cdk from 'aws-cdk-lib';
import {
  aws_apigateway as apigateway,
  aws_lambda as lambda,
  aws_iam as iam,
  aws_logs as logs,
  aws_s3_deployment as s3deploy,
  Duration,
  RemovalPolicy,
  Stack,
} from 'aws-cdk-lib';
import { Construct } from 'constructs';
import { NamingUtils } from '../utils/naming';
import { NagSuppressionsUtils } from '../utils/nag-suppressions';
import { OutcomeLabCoreStack } from './core-stack';
import { OutcomeLabAgentStack } from './agent-stack';

/**
 * OutcomeLabApiStack
 * REST API with Lambda handlers for workshop management and agent orchestration
 */
export class OutcomeLabApiStack extends cdk.Stack {
  public readonly api: apigateway.RestApi;
  private coreStack: OutcomeLabCoreStack;
  private agentStack: OutcomeLabAgentStack;

  constructor(
    scope: Construct,
    id: string,
    coreStack: OutcomeLabCoreStack,
    agentStack: OutcomeLabAgentStack,
    props?: cdk.StackProps
  ) {
    super(scope, id, props);
    this.coreStack = coreStack;
    this.agentStack = agentStack;

    // Create REST API
    this.createRestApi();

    // Deploy frontend
    this.deployFrontend();

    // Outputs
    this.createOutputs();
  }

  private createRestApi(): void {
    // Cognito Authorizer
    const authorizer = new apigateway.CognitoUserPoolsAuthorizer(
      this,
      'CognitoAuthorizer',
      {
        cognitoUserPools: [this.coreStack.userPool],
      }
    );

    // Create API Gateway
    this.api = new apigateway.RestApi(this, 'OutcomeLabApi', {
      restApiName: NamingUtils.apiName(this, 'main'),
      description: 'Outcome.Lab API',
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ['Content-Type', 'Authorization', 'X-Amz-Date'],
        exposedHeaders: ['x-amz-request-id'],
      },
      endpointConfiguration: {
        types: [apigateway.EndpointType.REGIONAL],
      },
    });

    // Create Lambda role for API handlers
    const apiRole = this.createApiLambdaRole();

    // Workshop endpoints
    const workshopsResource = this.api.root.addResource('workshops');
    this.createWorkshopEndpoints(workshopsResource, authorizer, apiRole);

    // Pain Points endpoints
    const painPointsResource = this.api.root.addResource('pain-points');
    this.createPainPointsEndpoints(painPointsResource, authorizer, apiRole);

    // Agent endpoints
    const agentsResource = this.api.root.addResource('agents');
    this.createAgentEndpoints(agentsResource, authorizer, apiRole);

    // Knowledge Base endpoints
    const kbResource = this.api.root.addResource('knowledge-base');
    this.createKnowledgeBaseEndpoints(kbResource, authorizer, apiRole);

    // Orchestrator endpoints
    const orchestratorResource = this.api.root.addResource('orchestrator');
    this.createOrchestratorEndpoints(orchestratorResource, authorizer, apiRole);

    NagSuppressionsUtils.suppressApiGatewayFindings(this.api);
  }

  private createWorkshopEndpoints(
    resource: apigateway.IResource,
    authorizer: apigateway.IAuthorizer,
    role: iam.Role
  ): void {
    const handler = this.createLambdaHandler('workshop-handler', role);

    // POST /workshops
    resource.addMethod('POST', new apigateway.LambdaIntegration(handler), {
      authorizer,
    });

    // GET /workshops
    resource.addMethod('GET', new apigateway.LambdaIntegration(handler), {
      authorizer,
    });

    // GET /workshops/{workshopId}
    const idResource = resource.addResource('{workshopId}');
    idResource.addMethod('GET', new apigateway.LambdaIntegration(handler), {
      authorizer,
    });

    // PUT /workshops/{workshopId}
    idResource.addMethod('PUT', new apigateway.LambdaIntegration(handler), {
      authorizer,
    });

    // DELETE /workshops/{workshopId}
    idResource.addMethod('DELETE', new apigateway.LambdaIntegration(handler), {
      authorizer,
    });
  }

  private createPainPointsEndpoints(
    resource: apigateway.IResource,
    authorizer: apigateway.IAuthorizer,
    role: iam.Role
  ): void {
    const handler = this.createLambdaHandler('pain-points-handler', role);

    // POST /pain-points
    resource.addMethod('POST', new apigateway.LambdaIntegration(handler), {
      authorizer,
    });

    // GET /pain-points?workshopId=...
    resource.addMethod('GET', new apigateway.LambdaIntegration(handler), {
      authorizer,
    });

    // PUT /pain-points/{painPointId}
    const idResource = resource.addResource('{painPointId}');
    idResource.addMethod('PUT', new apigateway.LambdaIntegration(handler), {
      authorizer,
    });

    // DELETE /pain-points/{painPointId}
    idResource.addMethod('DELETE', new apigateway.LambdaIntegration(handler), {
      authorizer,
    });
  }

  private createAgentEndpoints(
    resource: apigateway.IResource,
    authorizer: apigateway.IAuthorizer,
    role: iam.Role
  ): void {
    const agents = ['journey', 'persona', 'prd', 'research', 'narrative', 'builder'];

    for (const agent of agents) {
      const handler = this.createLambdaHandler(`${agent}-handler`, role);

      const agentResource = resource.addResource(agent);
      agentResource.addMethod('POST', new apigateway.LambdaIntegration(handler), {
        authorizer,
      });
    }
  }

  private createKnowledgeBaseEndpoints(
    resource: apigateway.IResource,
    authorizer: apigateway.IAuthorizer,
    role: iam.Role
  ): void {
    const handler = this.createLambdaHandler('knowledge-base-handler', role);

    // POST /knowledge-base/query
    const queryResource = resource.addResource('query');
    queryResource.addMethod('POST', new apigateway.LambdaIntegration(handler), {
      authorizer,
    });

    // POST /knowledge-base/sync
    const syncResource = resource.addResource('sync');
    syncResource.addMethod('POST', new apigateway.LambdaIntegration(handler), {
      authorizer,
    });
  }

  private createOrchestratorEndpoints(
    resource: apigateway.IResource,
    authorizer: apigateway.IAuthorizer,
    role: iam.Role
  ): void {
    const handler = this.createLambdaHandler('orchestrator-handler', role);

    // POST /orchestrator/start
    const startResource = resource.addResource('start');
    startResource.addMethod('POST', new apigateway.LambdaIntegration(handler), {
      authorizer,
    });

    // GET /orchestrator/status/{executionId}
    const statusResource = resource.addResource('status');
    statusResource.addResource('{executionId}').addMethod('GET', new apigateway.LambdaIntegration(handler), {
      authorizer,
    });

    // POST /orchestrator/stream
    const streamResource = resource.addResource('stream');
    streamResource.addMethod('POST', new apigateway.LambdaIntegration(handler), {
      authorizer,
    });
  }

  private createLambdaHandler(
    name: string,
    role: iam.Role
  ): lambda.Function {
    const handler = new lambda.Function(this, `${this.formatName(name)}Function`, {
      functionName: NamingUtils.functionName(this, name),
      runtime: lambda.Runtime.PYTHON_3_14,
      handler: 'index.handler',
      architecture: lambda.Architecture.ARM_64,
      timeout: Duration.seconds(30),
      memorySize: 1024,
      code: lambda.Code.fromAsset('lambda', {
        bundling: {
          image: lambda.Runtime.PYTHON_3_14.bundlingImage,
          command: [
            'bash',
            '-c',
            `pip install -r requirements.txt -t /asset-output && cp -r . /asset-output`,
          ],
        },
      }),
      environment: {
        WORKSHOP_TABLE: this.coreStack.workshopTable.tableName,
        ARTIFACTS_TABLE: this.coreStack.artifactsTable.tableName,
        PAIN_POINTS_TABLE: this.coreStack.painPointsTable.tableName,
        AGENTS_STATE_TABLE: this.coreStack.agentsStateTable.tableName,
        SESSIONS_TABLE: this.coreStack.sessionsTable.tableName,
        WORKFLOW_ARN: this.agentStack.outcomeWorkflow.stateMachineArn,
        BEDROCK_REGION: this.region,
        KMS_KEY_ID: this.coreStack.kmsKey.keyId,
        COGNITO_USER_POOL_ID: this.coreStack.userPool.userPoolId,
      },
      role,
    });

    // Grant necessary permissions
    this.coreStack.workshopTable.grantReadWriteData(handler);
    this.coreStack.artifactsTable.grantReadWriteData(handler);
    this.coreStack.painPointsTable.grantReadWriteData(handler);
    this.coreStack.agentsStateTable.grantReadWriteData(handler);
    this.coreStack.sessionsTable.grantReadWriteData(handler);
    this.coreStack.kmsKey.grantDecrypt(handler);
    this.coreStack.rawDataBucket.grantReadWrite(handler);
    this.coreStack.artifactStoreBucket.grantReadWrite(handler);

    // Allow Step Functions execution
    this.agentStack.outcomeWorkflow.grantStartExecution(handler);
    this.agentStack.outcomeWorkflow.grantExecution(handler, 'states:DescribeExecution');

    // Log group
    new logs.LogGroup(this, `${this.formatName(name)}LogGroup`, {
      logGroupName: NamingUtils.logGroupName(this, name),
      retention: logs.RetentionDays.TWO_WEEKS,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    NagSuppressionsUtils.suppressLambdaFindings(handler);

    return handler;
  }

  private createApiLambdaRole(): iam.Role {
    const role = new iam.Role(this, 'ApiLambdaRole', {
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      description: 'Role for API Lambda handlers',
    });

    // Basic execution
    role.addManagedPolicy(
      iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaBasicExecutionRole')
    );

    // Bedrock invoke
    role.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: ['bedrock:InvokeModel', 'bedrock:InvokeModelWithResponseStream'],
        resources: [
          `arn:aws:bedrock:${this.region}::model/anthropic.claude-opus-4-1-20250805-v1:0/*`,
          `arn:aws:bedrock:${this.region}::model/anthropic.claude-sonnet-4-20250514-v1:0/*`,
        ],
      })
    );

    // Cognito
    role.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: ['cognito-idp:GetUser', 'cognito-idp:ListUsers', 'cognito-idp:AdminGetUser'],
        resources: [this.coreStack.userPool.userPoolArn],
      })
    );

    // Step Functions
    this.agentStack.outcomeWorkflow.grantStartExecution(role);

    NagSuppressionsUtils.suppressIAMFindings(role);

    return role;
  }

  private deployFrontend(): void {
    // Deploy frontend assets to S3
    new s3deploy.BucketDeployment(this, 'FrontendDeployment', {
      sources: [s3deploy.Source.asset('./frontend/dist')],
      destinationBucket: this.coreStack.frontendBucket,
      distribution: this.coreStack.distribution,
      memoryLimit: 512,
    });

    // Create runtime config
    const configContent = JSON.stringify({
      apiEndpoint: `${this.api.url.replace(/\/$/, '')}`,
      cognitoUserPoolId: this.coreStack.userPool.userPoolId,
      cognitoClientId: this.coreStack.userPoolClient.userPoolClientId,
      cognitoDomain: this.coreStack.userPool.userPoolProviderName,
      region: this.region,
      artifactsBucket: this.coreStack.artifactStoreBucket.bucketName,
      distributionDomain: this.coreStack.distribution.domainName,
    });

    // Note: In production, this would be deployed separately or injected at runtime
    // For now, document the expected structure
  }

  private formatName(name: string): string {
    return name
      .split('-')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join('');
  }

  private createOutputs(): void {
    new cdk.CfnOutput(this, 'ApiEndpoint', {
      value: this.api.url,
      exportName: 'OutcomeLabApiEndpoint',
      description: 'API Gateway endpoint',
    });

    new cdk.CfnOutput(this, 'ApiId', {
      value: this.api.restApiId,
      exportName: 'OutcomeLabApiId',
      description: 'API Gateway ID',
    });
  }
}
