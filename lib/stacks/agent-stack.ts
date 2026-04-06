import * as cdk from 'aws-cdk-lib';
import {
  aws_stepfunctions as sfn,
  aws_stepfunctions_tasks as tasks,
  aws_lambda as lambda,
  aws_iam as iam,
  aws_logs as logs,
  aws_dynamodb as dynamodb,
  aws_sqs as sqs,
  Duration,
  RemovalPolicy,
} from 'aws-cdk-lib';
import { Construct } from 'constructs';
import { NamingUtils } from '../utils/naming';
import { NagSuppressionsUtils } from '../utils/nag-suppressions';
import { OutcomeLabCoreStack } from './core-stack';

/**
 * OutcomeLabAgentStack
 * Orchestrates AI agents (JourneyAgent, PersonaAgent, PRDAgent, etc.)
 * Manages Step Functions pipeline and agent state tracking
 */
export class OutcomeLabAgentStack extends cdk.Stack {
  public readonly outcomeWorkflow: sfn.StateMachine;
  public readonly painPointQueue: sqs.Queue;
  public readonly agentWorkQueue: sqs.Queue;

  private coreStack: OutcomeLabCoreStack;
  private agentLambdas: Map<string, lambda.Function> = new Map();

  constructor(
    scope: Construct,
    id: string,
    coreStack: OutcomeLabCoreStack,
    props?: cdk.StackProps
  ) {
    super(scope, id, props);
    this.coreStack = coreStack;

    // Create SQS queues for async work
    this.createQueues();

    // Create Lambda functions for each agent
    this.createAgentLambdas();

    // Create Step Functions state machine
    this.createOutcomeWorkflow();

    // Setup DynamoDB Streams monitoring
    this.setupDynamoDBStreams();

    // Outputs
    this.createOutputs();
  }

  private createQueues(): void {
    // Pain Point Analysis Queue
    this.painPointQueue = new sqs.Queue(this, 'PainPointQueue', {
      queueName: NamingUtils.queueName(this, 'pain-points'),
      visibilityTimeout: Duration.minutes(15),
      messageRetentionPeriod: Duration.days(4),
      removalPolicy: RemovalPolicy.DESTROY,
    });

    // General Agent Work Queue
    this.agentWorkQueue = new sqs.Queue(this, 'AgentWorkQueue', {
      queueName: NamingUtils.queueName(this, 'agent-work'),
      visibilityTimeout: Duration.minutes(30),
      messageRetentionPeriod: Duration.days(4),
      removalPolicy: RemovalPolicy.DESTROY,
    });
  }

  private createAgentLambdas(): void {
    const agents = [
      'journey-agent',
      'persona-agent',
      'prd-agent',
      'research-agent',
      'narrative-agent',
      'builder-agent',
    ];

    const bedrockRole = this.createBedrockRole();

    for (const agent of agents) {
      const fn = new lambda.Function(this, `${this.formatName(agent)}Function`, {
        functionName: NamingUtils.functionName(this, agent),
        runtime: lambda.Runtime.PYTHON_3_14,
        handler: 'index.handler',
        architecture: lambda.Architecture.ARM_64,
        timeout: Duration.minutes(15),
        memorySize: 2048,
        ephemeralStorageSize: cdk.Size.gibibytes(5),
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
          AGENT_NAME: agent,
          AGENT_STATE_TABLE: this.coreStack.agentsStateTable.tableName,
          ARTIFACTS_TABLE: this.coreStack.artifactsTable.tableName,
          BEDROCK_REGION: this.region,
          KMS_KEY_ID: this.coreStack.kmsKey.keyId,
        },
        role: bedrockRole,
      });

      // Grant table access
      this.coreStack.agentsStateTable.grantReadWriteData(fn);
      this.coreStack.artifactsTable.grantReadWriteData(fn);
      this.coreStack.kmsKey.grantDecrypt(fn);

      this.agentLambdas.set(agent, fn);

      // Create log group
      new logs.LogGroup(this, `${this.formatName(agent)}LogGroup`, {
        logGroupName: NamingUtils.logGroupName(this, agent),
        retention: logs.RetentionDays.TWO_WEEKS,
        removalPolicy: RemovalPolicy.DESTROY,
      });

      NagSuppressionsUtils.suppressLambdaFindings(fn);
    }
  }

  private createBedrockRole(): iam.Role {
    const role = new iam.Role(this, 'BedrockInvokeRole', {
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      description: 'Role for Lambda to invoke Bedrock',
    });

    // Basic Lambda execution
    role.addManagedPolicy(
      iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaBasicExecutionRole')
    );

    // Bedrock model invocation (Claude Opus 4.6 and Sonnet 4.6)
    role.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: [
          'bedrock:InvokeModel',
          'bedrock:InvokeModelWithResponseStream',
        ],
        resources: [
          `arn:aws:bedrock:${this.region}::model/anthropic.claude-opus-4-1-20250805-v1:0/*`,
          `arn:aws:bedrock:${this.region}::model/anthropic.claude-sonnet-4-20250514-v1:0/*`,
        ],
      })
    );

    // Bedrock Agent invocation
    role.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: [
          'bedrock:InvokeAgent',
          'bedrock:GetAgent',
          'bedrock:ListAgents',
        ],
        resources: ['*'],
      })
    );

    // DynamoDB and S3 access for context
    role.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: [
          'dynamodb:GetItem',
          'dynamodb:Query',
          'dynamodb:Scan',
        ],
        resources: [
          this.coreStack.workshopTable.tableArn,
          this.coreStack.painPointsTable.tableArn,
          `${this.coreStack.workshopTable.tableArn}/index/*`,
          `${this.coreStack.painPointsTable.tableArn}/index/*`,
        ],
      })
    );

    role.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: [
          's3:GetObject',
          's3:PutObject',
        ],
        resources: [
          `${this.coreStack.rawDataBucket.bucketArn}/*`,
          `${this.coreStack.artifactStoreBucket.bucketArn}/*`,
        ],
      })
    );

    // KMS decrypt
    this.coreStack.kmsKey.grantDecrypt(role);

    NagSuppressionsUtils.suppressIAMFindings(role);

    return role;
  }

  private createOutcomeWorkflow(): void {
    // Outcome Pipeline: Pain Analysis → Journey → Persona → PRD → Research → Narrative → Builder

    const painPointAnalysis = new tasks.LambdaInvoke(
      this,
      'PainPointAnalysis',
      {
        lambdaFunction: new lambda.Function(this, 'PainPointFunction', {
          functionName: NamingUtils.functionName(this, 'pain-analysis'),
          runtime: lambda.Runtime.PYTHON_3_14,
          handler: 'index.handler',
          architecture: lambda.Architecture.ARM_64,
          timeout: Duration.minutes(10),
          memorySize: 1024,
          code: lambda.Code.fromAsset('lambda', {
            bundling: {
              image: lambda.Runtime.PYTHON_3_14.bundlingImage,
              command: ['bash', '-c', 'echo "Placeholder"'],
            },
          }),
          environment: {
            PAIN_POINTS_TABLE: this.coreStack.painPointsTable.tableName,
          },
        }),
        outputPath: '$.Payload',
      }
    );

    const journeyAgent = new tasks.LambdaInvoke(
      this,
      'JourneyAgent',
      {
        lambdaFunction: this.agentLambdas.get('journey-agent')!,
        outputPath: '$.Payload',
      }
    );

    const personaAgent = new tasks.LambdaInvoke(
      this,
      'PersonaAgent',
      {
        lambdaFunction: this.agentLambdas.get('persona-agent')!,
        outputPath: '$.Payload',
      }
    );

    const prdAgent = new tasks.LambdaInvoke(
      this,
      'PRDAgent',
      {
        lambdaFunction: this.agentLambdas.get('prd-agent')!,
        outputPath: '$.Payload',
      }
    );

    const researchAgent = new tasks.LambdaInvoke(
      this,
      'ResearchAgent',
      {
        lambdaFunction: this.agentLambdas.get('research-agent')!,
        outputPath: '$.Payload',
      }
    );

    const narrativeAgent = new tasks.LambdaInvoke(
      this,
      'NarrativeAgent',
      {
        lambdaFunction: this.agentLambdas.get('narrative-agent')!,
        outputPath: '$.Payload',
      }
    );

    const builderAgent = new tasks.LambdaInvoke(
      this,
      'BuilderAgent',
      {
        lambdaFunction: this.agentLambdas.get('builder-agent')!,
        outputPath: '$.Payload',
      }
    );

    // Define workflow
    const definition = painPointAnalysis
      .next(journeyAgent)
      .next(personaAgent)
      .next(prdAgent)
      .next(researchAgent)
      .next(narrativeAgent)
      .next(builderAgent);

    this.outcomeWorkflow = new sfn.StateMachine(this, 'OutcomeWorkflow', {
      stateMachineName: NamingUtils.stateMachineName(this, 'outcome-pipeline'),
      definition,
      timeout: Duration.hours(2),
      tracingEnabled: true,
    });

    // Create log group
    new logs.LogGroup(this, 'WorkflowLogGroup', {
      logGroupName: NamingUtils.logGroupName(this, 'step-functions'),
      retention: logs.RetentionDays.TWO_WEEKS,
      removalPolicy: RemovalPolicy.DESTROY,
    });
  }

  private setupDynamoDBStreams(): void {
    // Lambda to process agent state updates from DynamoDB Streams
    const streamProcessor = new lambda.Function(this, 'StreamProcessor', {
      functionName: NamingUtils.functionName(this, 'stream-processor'),
      runtime: lambda.Runtime.PYTHON_3_14,
      handler: 'index.handler',
      architecture: lambda.Architecture.ARM_64,
      timeout: Duration.minutes(5),
      memorySize: 512,
      code: lambda.Code.fromAsset('lambda', {
        bundling: {
          image: lambda.Runtime.PYTHON_3_14.bundlingImage,
          command: ['bash', '-c', 'echo "Placeholder"'],
        },
      }),
      environment: {
        AGENT_STATE_TABLE: this.coreStack.agentsStateTable.tableName,
      },
    });

    // Grant read access to stream
    this.coreStack.agentsStateTable.grantStreamRead(streamProcessor);

    // Setup event source
    const eventSource = new cdk.aws_lambda_event_sources.DynamoDBEventSource(
      this.coreStack.agentsStateTable,
      {
        startingPosition: lambda.StartingPosition.LATEST,
        batchSize: 10,
        maxWaitingTime: Duration.seconds(5),
        bisectBatchOnFunctionError: true,
        retryAttempts: 2,
      }
    );

    streamProcessor.addEventSource(eventSource);

    NagSuppressionsUtils.suppressLambdaFindings(streamProcessor);
  }

  private formatName(name: string): string {
    return name
      .split('-')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join('');
  }

  private createOutputs(): void {
    new cdk.CfnOutput(this, 'WorkflowArn', {
      value: this.outcomeWorkflow.stateMachineArn,
      exportName: 'OutcomeLabWorkflowArn',
      description: 'Outcome pipeline Step Functions ARN',
    });

    new cdk.CfnOutput(this, 'PainPointQueueUrl', {
      value: this.painPointQueue.queueUrl,
      exportName: 'OutcomeLabPainPointQueueUrl',
      description: 'Pain point analysis queue',
    });

    new cdk.CfnOutput(this, 'AgentWorkQueueUrl', {
      value: this.agentWorkQueue.queueUrl,
      exportName: 'OutcomeLabAgentWorkQueueUrl',
      description: 'Agent work queue',
    });
  }
}
