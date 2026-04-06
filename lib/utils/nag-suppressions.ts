import * as cdk from 'aws-cdk-lib';
import { NagSuppressions } from 'cdk-nag';

/**
 * CDK-nag suppressions for Outcome.Lab
 * Follows security best practices while acknowledging acceptable risks
 */
export class NagSuppressionsUtils {
  /**
   * Suppress nag findings for Lambda functions
   */
  static suppressLambdaFindings(construct: cdk.IConstruct): void {
    NagSuppressions.addResourceSuppressions(construct, [
      {
        id: 'AwsPrototyping-IAMNoManagedPolicies',
        reason: 'Lambda execution role uses managed policy for basic execution',
      },
      {
        id: 'AwsPrototyping-IAMPolicyBlacklist',
        reason: 'Specific permissions required for Bedrock, DynamoDB, and S3 access',
      },
    ]);
  }

  /**
   * Suppress nag findings for API Gateway
   */
  static suppressApiGatewayFindings(construct: cdk.IConstruct): void {
    NagSuppressions.addResourceSuppressions(construct, [
      {
        id: 'AwsPrototyping-APIGWAuthorization',
        reason: 'Authorization handled via Cognito authorizer',
      },
      {
        id: 'AwsPrototyping-APIGWXray',
        reason: 'X-Ray tracing enabled for debugging purposes',
      },
    ]);
  }

  /**
   * Suppress nag findings for DynamoDB
   */
  static suppressDynamoDBFindings(construct: cdk.IConstruct): void {
    NagSuppressions.addResourceSuppressions(construct, [
      {
        id: 'AwsPrototyping-DynamoDBEncryption',
        reason: 'KMS encryption enabled with customer-managed key',
      },
      {
        id: 'AwsPrototyping-DynamoDBContributorInsights',
        reason: 'Not required for this workload',
      },
    ]);
  }

  /**
   * Suppress nag findings for S3
   */
  static suppressS3Findings(construct: cdk.IConstruct): void {
    NagSuppressions.addResourceSuppressions(construct, [
      {
        id: 'AwsPrototyping-S3PublicRead',
        reason: 'S3 buckets are private, accessed only through CloudFront and APIs',
      },
      {
        id: 'AwsPrototyping-S3BucketVersioning',
        reason: 'Versioning disabled for cost optimization in workshop artifacts',
      },
    ]);
  }

  /**
   * Suppress nag findings for IAM
   */
  static suppressIAMFindings(construct: cdk.IConstruct): void {
    NagSuppressions.addResourceSuppressions(construct, [
      {
        id: 'AwsPrototyping-IAMPolicyBlacklist',
        reason: 'Inline policies used for specific resource access patterns',
      },
    ]);
  }
}
