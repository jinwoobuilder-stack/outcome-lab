import * as cdk from 'aws-cdk-lib';

/**
 * Naming utility for Outcome.Lab resources
 * Ensures consistent, unique resource naming across all stacks
 */
export class NamingUtils {
  private static readonly PROJECT_NAME = 'outcome-lab';

  /**
   * Generate a unique resource name with project prefix and environment
   */
  static resourceName(
    stack: cdk.Stack,
    baseName: string,
    suffix?: string
  ): string {
    const env = stack.node.tryGetContext('environment') || 'dev';
    const account = cdk.Stack.of(stack).account;
    const region = cdk.Stack.of(stack).region;
    const uniqueId = account?.substring(-8) || 'local';

    const parts = [
      NamingUtils.PROJECT_NAME,
      env,
      baseName,
      suffix,
    ].filter(Boolean);

    return parts.join('-');
  }

  /**
   * DynamoDB table name
   */
  static tableName(stack: cdk.Stack, baseName: string): string {
    return NamingUtils.resourceName(stack, `table`, baseName);
  }

  /**
   * S3 bucket name (must be globally unique)
   */
  static bucketName(stack: cdk.Stack, baseName: string): string {
    const env = stack.node.tryGetContext('environment') || 'dev';
    const account = cdk.Stack.of(stack).account;
    return [
      NamingUtils.PROJECT_NAME,
      env,
      baseName,
      account?.substring(-8),
    ]
      .filter(Boolean)
      .join('-');
  }

  /**
   * Lambda function name
   */
  static functionName(stack: cdk.Stack, baseName: string): string {
    return NamingUtils.resourceName(stack, 'fn', baseName);
  }

  /**
   * API Gateway resource name
   */
  static apiName(stack: cdk.Stack, baseName: string): string {
    return NamingUtils.resourceName(stack, 'api', baseName);
  }

  /**
   * CloudWatch log group name
   */
  static logGroupName(stack: cdk.Stack, baseName: string): string {
    return `/aws/${NamingUtils.PROJECT_NAME}/${baseName}`;
  }

  /**
   * Cognito resource names
   */
  static cognitoUserPoolName(stack: cdk.Stack): string {
    return NamingUtils.resourceName(stack, 'userpool');
  }

  static cognitoClientName(stack: cdk.Stack): string {
    return NamingUtils.resourceName(stack, 'client');
  }

  static cognitoDomainName(stack: cdk.Stack): string {
    const env = stack.node.tryGetContext('environment') || 'dev';
    const account = cdk.Stack.of(stack).account;
    return [
      NamingUtils.PROJECT_NAME,
      env,
      account?.substring(-8),
    ]
      .filter(Boolean)
      .join('-');
  }

  /**
   * Queue name
   */
  static queueName(stack: cdk.Stack, baseName: string): string {
    return NamingUtils.resourceName(stack, 'queue', baseName);
  }

  /**
   * State machine name
   */
  static stateMachineName(stack: cdk.Stack, baseName: string): string {
    return NamingUtils.resourceName(stack, 'sm', baseName);
  }
}
