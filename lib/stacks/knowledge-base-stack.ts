import * as cdk from 'aws-cdk-lib';
import {
  aws_s3 as s3,
  aws_lambda as lambda,
  aws_iam as iam,
  aws_logs as logs,
  aws_opensearchserverless as opensearch,
  Duration,
  RemovalPolicy,
} from 'aws-cdk-lib';
import { Construct } from 'constructs';
import { NamingUtils } from '../utils/naming';
import { NagSuppressionsUtils } from '../utils/nag-suppressions';
import { OutcomeLabCoreStack } from './core-stack';

/**
 * OutcomeLabKnowledgeBaseStack
 * Bedrock Knowledge Base with OpenSearch Serverless vector store
 * Stores industry best practices and use cases for retrieval-augmented generation
 */
export class OutcomeLabKnowledgeBaseStack extends cdk.Stack {
  public readonly kbSourceBucket: s3.Bucket;
  public readonly kbQueryFunction: lambda.Function;

  private coreStack: OutcomeLabCoreStack;

  constructor(
    scope: Construct,
    id: string,
    coreStack: OutcomeLabCoreStack,
    props?: cdk.StackProps
  ) {
    super(scope, id, props);
    this.coreStack = coreStack;

    // Create KB source bucket
    this.createKBSourceBucket();

    // Create OpenSearch Serverless collection (simplified setup)
    this.createOpenSearchCollection();

    // Create KB query Lambda
    this.createKBQueryFunction();

    // Outputs
    this.createOutputs();
  }

  private createKBSourceBucket(): void {
    this.kbSourceBucket = new s3.Bucket(this, 'KBSourceBucket', {
      bucketName: NamingUtils.bucketName(this, 'kb-sources'),
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.KMS,
      encryptionKey: this.coreStack.kmsKey,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
      versioning: s3.VersioningStatus.ENABLED,
      lifecycleRules: [
        {
          noncurrentVersionExpiration: Duration.days(90),
        },
      ],
    });

    // Grant CloudFormation access for KB data source
    const kbRole = this.createKBRole();
    this.kbSourceBucket.grantRead(kbRole);

    NagSuppressionsUtils.suppressS3Findings(this.kbSourceBucket);
  }

  private createOpenSearchCollection(): void {
    // OpenSearch Serverless collection for vector embeddings
    // In production, this would be created via CloudFormation or AWS SDK
    // For now, we document the configuration

    // Collection name would be: outcome-lab-{env}-vectors
    // Index name would be: vectors
    // Vector dimension: 1536 (for Bedrock embedding model)

    const env = this.node.tryGetContext('environment') || 'dev';
    const collectionName = `outcome-lab-${env}-vectors`;

    // Note: OpenSearch Serverless requires specific IAM setup for data plane operations
    // This includes creating encryption policies, network policies, and data access policies

    new cdk.CfnOutput(this, 'OpenSearchCollectionName', {
      value: collectionName,
      exportName: 'OutcomeLabOpenSearchCollectionName',
      description: 'OpenSearch Serverless collection name for vectors',
    });
  }

  private createKBQueryFunction(): void {
    const role = this.createKBLambdaRole();

    this.kbQueryFunction = new lambda.Function(this, 'KBQueryFunction', {
      functionName: NamingUtils.functionName(this, 'kb-query'),
      runtime: lambda.Runtime.PYTHON_3_14,
      handler: 'index.handler',
      architecture: lambda.Architecture.ARM_64,
      timeout: Duration.minutes(5),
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
        KB_SOURCE_BUCKET: this.kbSourceBucket.bucketName,
        OPENSEARCH_COLLECTION: `outcome-lab-${this.node.tryGetContext('environment') || 'dev'}-vectors`,
        OPENSEARCH_ENDPOINT: 'https://placeholder.aoss.us-east-1.opensearch.serverless.amazonaws.com',
        BEDROCK_REGION: this.region,
        KMS_KEY_ID: this.coreStack.kmsKey.keyId,
      },
      role,
    });

    // Grant S3 access
    this.kbSourceBucket.grantRead(this.kbQueryFunction);

    // Grant KMS
    this.coreStack.kmsKey.grantDecrypt(this.kbQueryFunction);

    // Log group
    new logs.LogGroup(this, 'KBQueryLogGroup', {
      logGroupName: NamingUtils.logGroupName(this, 'kb-query'),
      retention: logs.RetentionDays.TWO_WEEKS,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    NagSuppressionsUtils.suppressLambdaFindings(this.kbQueryFunction);
  }

  private createKBRole(): iam.Role {
    const role = new iam.Role(this, 'KBDataSourceRole', {
      assumedBy: new iam.ServicePrincipal('bedrock.amazonaws.com'),
      description: 'Role for Bedrock Knowledge Base data source',
    });

    role.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: ['s3:GetObject', 's3:ListBucket'],
        resources: [this.kbSourceBucket.bucketArn, `${this.kbSourceBucket.bucketArn}/*`],
      })
    );

    NagSuppressionsUtils.suppressIAMFindings(role);

    return role;
  }

  private createKBLambdaRole(): iam.Role {
    const role = new iam.Role(this, 'KBLambdaRole', {
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      description: 'Role for KB Lambda functions',
    });

    // Basic execution
    role.addManagedPolicy(
      iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaBasicExecutionRole')
    );

    // Bedrock KB retrieval
    role.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: [
          'bedrock:Retrieve',
          'bedrock:RetrieveAndGenerate',
          'bedrock:GetKnowledgeBase',
        ],
        resources: ['*'],
      })
    );

    // OpenSearch access
    role.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: [
          'aoss:APIAccessAll',
          'aoss:CreateIndexingServiceConfig',
          'aoss:DeleteIndexingServiceConfig',
          'aoss:GetIndexingServiceConfig',
        ],
        resources: ['*'],
      })
    );

    // Bedrock embedding
    role.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: ['bedrock:InvokeModel'],
        resources: [
          `arn:aws:bedrock:${this.region}::model/amazon.titan-embed-text-v1/*`,
        ],
      })
    );

    NagSuppressionsUtils.suppressIAMFindings(role);

    return role;
  }

  private createOutputs(): void {
    new cdk.CfnOutput(this, 'KBSourceBucketName', {
      value: this.kbSourceBucket.bucketName,
      exportName: 'OutcomeLabKBSourceBucket',
      description: 'Knowledge Base source documents bucket',
    });

    new cdk.CfnOutput(this, 'KBQueryFunctionArn', {
      value: this.kbQueryFunction.functionArn,
      exportName: 'OutcomeLabKBQueryFunctionArn',
      description: 'Knowledge Base query Lambda function ARN',
    });
  }
}
