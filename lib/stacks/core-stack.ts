import * as cdk from 'aws-cdk-lib';
import {
  aws_dynamodb as dynamodb,
  aws_s3 as s3,
  aws_kms as kms,
  aws_cloudfront as cloudfront,
  aws_cloudfront_origins as origins,
  aws_cognito as cognito,
  aws_iam as iam,
  aws_logs as logs,
  Duration,
  RemovalPolicy,
  BundlingOutput,
} from 'aws-cdk-lib';
import { Construct } from 'constructs';
import { NamingUtils } from '../utils/naming';
import { NagSuppressionsUtils } from '../utils/nag-suppressions';

/**
 * OutcomeLabCoreStack
 * Provides foundational infrastructure: storage, auth, CDN, encryption
 * Mirrors VoC Data Lake core-stack.ts pattern
 */
export class OutcomeLabCoreStack extends cdk.Stack {
  // Public exports
  public readonly workshopTable: dynamodb.Table;
  public readonly artifactsTable: dynamodb.Table;
  public readonly painPointsTable: dynamodb.Table;
  public readonly agentsStateTable: dynamodb.Table;
  public readonly sessionsTable: dynamodb.Table;
  public readonly kmsKey: kms.Key;
  public readonly rawDataBucket: s3.Bucket;
  public readonly artifactStoreBucket: s3.Bucket;
  public readonly accessLogsBucket: s3.Bucket;
  public readonly frontendBucket: s3.Bucket;
  public readonly distribution: cloudfront.Distribution;
  public readonly userPool: cognito.UserPool;
  public readonly userPoolClient: cognito.UserPoolClient;
  public readonly identityPool: cognito.CfnIdentityPool;
  public readonly identityRole: iam.Role;
  public readonly unauthenticatedRole: iam.Role;

  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // KMS Key for encryption
    this.kmsKey = new kms.Key(this, 'EncryptionKey', {
      enableKeyRotation: true,
      description: 'Outcome.Lab data encryption key',
      removalPolicy: RemovalPolicy.RETAIN,
    });

    this.kmsKey.addAlias(
      NamingUtils.resourceName(this, 'encryption-key')
    );

    // DynamoDB Tables
    this.createDynamoDBTables();

    // S3 Buckets
    this.createS3Buckets();

    // Cognito Authentication
    this.createCognitoAuth();

    // CloudFront Distribution
    this.createCloudFrontDistribution();

    // Outputs
    this.createOutputs();
  }

  private createDynamoDBTables(): void {
    const env = this.node.tryGetContext('environment') || 'dev';
    const billingMode = env === 'prod'
      ? dynamodb.BillingMode.PAY_PER_REQUEST
      : dynamodb.BillingMode.PAY_PER_REQUEST;

    // Workshops Table: pk=workshopId, sk=createdAt
    this.workshopTable = new dynamodb.Table(
      this,
      'WorkshopsTable',
      {
        tableName: NamingUtils.tableName(this, 'workshops'),
        partitionKey: { name: 'workshopId', type: dynamodb.AttributeType.STRING },
        sortKey: { name: 'createdAt', type: dynamodb.AttributeType.STRING },
        billingMode,
        encryptionKey: this.kmsKey,
        removalPolicy: RemovalPolicy.DESTROY,
        pointInTimeRecovery: true,
        stream: dynamodb.StreamSpecification.NEW_AND_OLD_IMAGES,
        timeToLiveAttribute: 'ttl',
      }
    );

    this.workshopTable.addGlobalSecondaryIndex({
      indexName: 'facilitatorIdIndex',
      partitionKey: { name: 'facilitatorId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'createdAt', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    this.workshopTable.addGlobalSecondaryIndex({
      indexName: 'statusIndex',
      partitionKey: { name: 'status', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'createdAt', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // Artifacts Table: pk=artifactId, sk=version
    this.artifactsTable = new dynamodb.Table(
      this,
      'ArtifactsTable',
      {
        tableName: NamingUtils.tableName(this, 'artifacts'),
        partitionKey: { name: 'artifactId', type: dynamodb.AttributeType.STRING },
        sortKey: { name: 'version', type: dynamodb.AttributeType.NUMBER },
        billingMode,
        encryptionKey: this.kmsKey,
        removalPolicy: RemovalPolicy.DESTROY,
        pointInTimeRecovery: true,
        stream: dynamodb.StreamSpecification.NEW_AND_OLD_IMAGES,
      }
    );

    this.artifactsTable.addGlobalSecondaryIndex({
      indexName: 'workshopIdIndex',
      partitionKey: { name: 'workshopId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'createdAt', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    this.artifactsTable.addGlobalSecondaryIndex({
      indexName: 'artifactTypeIndex',
      partitionKey: { name: 'artifactType', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'createdAt', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    this.artifactsTable.addGlobalSecondaryIndex({
      indexName: 'agentTypeIndex',
      partitionKey: { name: 'generatedByAgent', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'createdAt', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // Pain Points Table: pk=painPointId, sk=workshopId
    this.painPointsTable = new dynamodb.Table(
      this,
      'PainPointsTable',
      {
        tableName: NamingUtils.tableName(this, 'pain-points'),
        partitionKey: { name: 'painPointId', type: dynamodb.AttributeType.STRING },
        sortKey: { name: 'workshopId', type: dynamodb.AttributeType.STRING },
        billingMode,
        encryptionKey: this.kmsKey,
        removalPolicy: RemovalPolicy.DESTROY,
        pointInTimeRecovery: true,
      }
    );

    this.painPointsTable.addGlobalSecondaryIndex({
      indexName: 'workshopIdIndex',
      partitionKey: { name: 'workshopId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'severity', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // Agents State Table: pk=executionId, sk=timestamp
    this.agentsStateTable = new dynamodb.Table(
      this,
      'AgentsStateTable',
      {
        tableName: NamingUtils.tableName(this, 'agents-state'),
        partitionKey: { name: 'executionId', type: dynamodb.AttributeType.STRING },
        sortKey: { name: 'timestamp', type: dynamodb.AttributeType.STRING },
        billingMode,
        encryptionKey: this.kmsKey,
        removalPolicy: RemovalPolicy.DESTROY,
        pointInTimeRecovery: true,
        stream: dynamodb.StreamSpecification.NEW_AND_OLD_IMAGES,
        timeToLiveAttribute: 'ttl',
      }
    );

    this.agentsStateTable.addGlobalSecondaryIndex({
      indexName: 'workshopIdIndex',
      partitionKey: { name: 'workshopId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'timestamp', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    this.agentsStateTable.addGlobalSecondaryIndex({
      indexName: 'agentNameIndex',
      partitionKey: { name: 'agentName', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'timestamp', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // Sessions Table: pk=sessionId, sk=timestamp
    this.sessionsTable = new dynamodb.Table(
      this,
      'SessionsTable',
      {
        tableName: NamingUtils.tableName(this, 'sessions'),
        partitionKey: { name: 'sessionId', type: dynamodb.AttributeType.STRING },
        sortKey: { name: 'timestamp', type: dynamodb.AttributeType.STRING },
        billingMode,
        encryptionKey: this.kmsKey,
        removalPolicy: RemovalPolicy.DESTROY,
        pointInTimeRecovery: true,
        timeToLiveAttribute: 'ttl',
      }
    );

    this.sessionsTable.addGlobalSecondaryIndex({
      indexName: 'userIdIndex',
      partitionKey: { name: 'userId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'timestamp', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // Log groups
    new logs.LogGroup(this, 'DynamoDBLogGroup', {
      logGroupName: NamingUtils.logGroupName(this, 'dynamodb'),
      retention: logs.RetentionDays.TWO_WEEKS,
      removalPolicy: RemovalPolicy.DESTROY,
    });
  }

  private createS3Buckets(): void {
    const blockPublicAccess = {
      blockPublicAcls: true,
      blockPublicPolicy: true,
      ignorePublicAcls: true,
      restrictPublicBuckets: true,
    };

    // Access Logs Bucket
    this.accessLogsBucket = new s3.Bucket(this, 'AccessLogsBucket', {
      bucketName: NamingUtils.bucketName(this, 'access-logs'),
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.KMS,
      encryptionKey: this.kmsKey,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
      versioning: s3.VersioningStatus.ENABLED,
      lifecycleRules: [
        {
          expiration: Duration.days(90),
          noncurrentVersionExpiration: Duration.days(30),
        },
      ],
    });

    // Raw Data Bucket (Workshop Uploads)
    this.rawDataBucket = new s3.Bucket(this, 'RawDataBucket', {
      bucketName: NamingUtils.bucketName(this, 'raw-data'),
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.KMS,
      encryptionKey: this.kmsKey,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
      serverAccessLogsBucket: this.accessLogsBucket,
      serverAccessLogsPrefix: 'raw-data-logs/',
      versioning: s3.VersioningStatus.ENABLED,
    });

    // Artifacts Store Bucket
    this.artifactStoreBucket = new s3.Bucket(this, 'ArtifactStoreBucket', {
      bucketName: NamingUtils.bucketName(this, 'artifacts-store'),
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.KMS,
      encryptionKey: this.kmsKey,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
      serverAccessLogsBucket: this.accessLogsBucket,
      serverAccessLogsPrefix: 'artifacts-logs/',
      versioning: s3.VersioningStatus.ENABLED,
      cors: [
        {
          allowedHeaders: ['*'],
          allowedMethods: [s3.HttpMethods.GET, s3.HttpMethods.HEAD],
          allowedOrigins: ['*'],
          maxAge: 3000,
        },
      ],
    });

    // Frontend Bucket
    this.frontendBucket = new s3.Bucket(this, 'FrontendBucket', {
      bucketName: NamingUtils.bucketName(this, 'frontend'),
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.KMS,
      encryptionKey: this.kmsKey,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
      serverAccessLogsBucket: this.accessLogsBucket,
      serverAccessLogsPrefix: 'frontend-logs/',
      versioning: s3.VersioningStatus.ENABLED,
    });

    NagSuppressionsUtils.suppressS3Findings(this.rawDataBucket);
    NagSuppressionsUtils.suppressS3Findings(this.artifactStoreBucket);
    NagSuppressionsUtils.suppressS3Findings(this.frontendBucket);
  }

  private createCognitoAuth(): void {
    // User Pool
    this.userPool = new cognito.UserPool(this, 'UserPool', {
      userPoolName: NamingUtils.cognitoUserPoolName(this),
      selfSignUpEnabled: false,
      accountRecovery: cognito.AccountRecovery.EMAIL_AND_PHONE_WITHOUT_MFA,
      signInAliases: {
        email: true,
        username: false,
      },
      passwordPolicy: {
        minLength: 12,
        requireLowercase: true,
        requireUppercase: true,
        requireDigits: true,
        requireSymbols: true,
      },
      autoVerifiedAttributes: [cognito.UserPoolAttribute.EMAIL],
      mfa: cognito.Mfa.REQUIRED,
      mfaSecond: cognito.Mfa.OPTIONAL,
      deviceTracking: {
        challengeRequiredOnNewDevice: true,
        rememberDevice: true,
      },
      removalPolicy: RemovalPolicy.DESTROY,
    });

    // User Pool Domain
    this.userPool.addDomain('Domain', {
      cognitoDomain: {
        domainPrefix: NamingUtils.cognitoDomainName(this),
      },
    });

    // User Pool Client
    this.userPoolClient = this.userPool.addClient('Client', {
      clientName: NamingUtils.cognitoClientName(this),
      authFlows: {
        adminUserPassword: true,
        userPassword: true,
        custom: true,
        userSrp: true,
      },
      oAuth: {
        flows: {
          authorizationCodeGrant: true,
          implicitCodeGrant: true,
        },
        scopes: [
          cognito.OAuthScope.PHONE,
          cognito.OAuthScope.EMAIL,
          cognito.OAuthScope.OPENID,
          cognito.OAuthScope.PROFILE,
        ],
        callbackUrls: ['http://localhost:3000/callback'],
        logoutUrls: ['http://localhost:3000/logout'],
      },
      preventUserExistenceErrors: true,
      accessTokenValidity: Duration.hours(1),
      idTokenValidity: Duration.hours(1),
      refreshTokenValidity: Duration.days(30),
    });

    // User Pool Groups
    new cognito.CfnUserPoolGroup(this, 'AdminGroup', {
      groupName: 'admin',
      userPoolId: this.userPool.userPoolId,
      description: 'Admin users with full access',
      precedence: 1,
    });

    new cognito.CfnUserPoolGroup(this, 'FacilitatorGroup', {
      groupName: 'facilitator',
      userPoolId: this.userPool.userPoolId,
      description: 'Workshop facilitators',
      precedence: 2,
    });

    new cognito.CfnUserPoolGroup(this, 'ParticipantGroup', {
      groupName: 'participant',
      userPoolId: this.userPool.userPoolId,
      description: 'Workshop participants',
      precedence: 3,
    });

    // Identity Pool
    this.identityPool = new cognito.CfnIdentityPool(
      this,
      'IdentityPool',
      {
        identityPoolName: NamingUtils.resourceName(this, 'identity-pool'),
        allowUnauthenticatedIdentities: false,
        cognitoIdentityProviders: [
          {
            clientId: this.userPoolClient.userPoolClientId,
            providerName: this.userPool.userPoolProviderName,
            serverSideTokenValidation: true,
          },
        ],
      }
    );

    // Authenticated Role
    this.identityRole = new iam.Role(this, 'IdentityRole', {
      assumedBy: new iam.FederatedPrincipal(
        'cognito-identity.amazonaws.com',
        {
          StringEquals: {
            'cognito-identity.amazonaws.com:aud': this.identityPool.ref,
          },
          'ForAllValues:StringLike': {
            'cognito-identity.amazonaws.com:sub_id': '*',
          },
        },
        'sts:AssumeRoleWithWebIdentity'
      ),
    });

    // Unauthenticated Role
    this.unauthenticatedRole = new iam.Role(this, 'UnauthenticatedRole', {
      assumedBy: new iam.FederatedPrincipal(
        'cognito-identity.amazonaws.com',
        {
          StringEquals: {
            'cognito-identity.amazonaws.com:aud': this.identityPool.ref,
          },
          'ForAllValues:StringLike': {
            'cognito-identity.amazonaws.com:sub_id': '*',
          },
        },
        'sts:AssumeRoleWithWebIdentity'
      ),
    });

    new cognito.CfnIdentityPoolRoleAttachment(this, 'IdentityPoolRoleAttachment', {
      identityPoolId: this.identityPool.ref,
      roles: {
        authenticated: this.identityRole.roleArn,
        unauthenticated: this.unauthenticatedRole.roleArn,
      },
    });
  }

  private createCloudFrontDistribution(): void {
    // Origin Access Identity for S3
    const oai = new cloudfront.OriginAccessIdentity(this, 'OAI', {
      comment: 'OAI for Outcome.Lab frontend and artifacts',
    });

    this.frontendBucket.grantRead(oai);
    this.artifactStoreBucket.grantRead(oai);

    // CloudFront Distribution
    this.distribution = new cloudfront.Distribution(this, 'Distribution', {
      comment: 'Outcome.Lab CDN',
      defaultBehavior: {
        origin: new origins.S3Origin(this.frontendBucket, { originAccessIdentity: oai }),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
        compress: true,
      },
      additionalBehaviors: {
        '/artifacts/*': {
          origin: new origins.S3Origin(this.artifactStoreBucket, { originAccessIdentity: oai }),
          viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
          cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
          compress: true,
        },
      },
      httpVersion: cloudfront.HttpVersion.HTTP2_AND_3,
      enableIpv6: true,
      enableLogging: true,
      logBucket: this.accessLogsBucket,
      logFilePrefix: 'cloudfront-logs/',
    });

    // Add security headers
    this.distribution.addBehavior('/*', new origins.S3Origin(this.frontendBucket, { originAccessIdentity: oai }), {
      viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
      cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
      responseHeadersPolicy: cloudfront.ResponseHeadersPolicy.SECURITY_HEADERS,
      compress: true,
    });
  }

  private createOutputs(): void {
    new cdk.CfnOutput(this, 'KmsKeyArn', {
      value: this.kmsKey.keyArn,
      exportName: 'OutcomeLabKmsKeyArn',
      description: 'KMS key ARN for encryption',
    });

    new cdk.CfnOutput(this, 'WorkshopTableName', {
      value: this.workshopTable.tableName,
      exportName: 'OutcomeLabWorkshopTableName',
      description: 'Workshop DynamoDB table',
    });

    new cdk.CfnOutput(this, 'ArtifactsTableName', {
      value: this.artifactsTable.tableName,
      exportName: 'OutcomeLabArtifactsTableName',
      description: 'Artifacts DynamoDB table',
    });

    new cdk.CfnOutput(this, 'UserPoolId', {
      value: this.userPool.userPoolId,
      exportName: 'OutcomeLabUserPoolId',
      description: 'Cognito User Pool ID',
    });

    new cdk.CfnOutput(this, 'UserPoolClientId', {
      value: this.userPoolClient.userPoolClientId,
      exportName: 'OutcomeLabUserPoolClientId',
      description: 'Cognito User Pool Client ID',
    });

    new cdk.CfnOutput(this, 'FrontendBucketName', {
      value: this.frontendBucket.bucketName,
      exportName: 'OutcomeLabFrontendBucket',
      description: 'Frontend S3 bucket',
    });

    new cdk.CfnOutput(this, 'DistributionDomain', {
      value: this.distribution.domainName,
      exportName: 'OutcomeLabDistributionDomain',
      description: 'CloudFront distribution domain',
    });
  }
}
