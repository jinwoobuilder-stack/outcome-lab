"""Shared Bedrock client for Claude Opus 4.6 and Sonnet 4.6."""

import json
import boto3
from typing import Generator, Optional
from aws_lambda_powertools import Logger

logger = Logger()

# Inference profile IDs for Claude models
CLAUDE_OPUS_MODEL = "global.anthropic.claude-opus-4-6-20250929-v1:0"
CLAUDE_SONNET_MODEL = "global.anthropic.claude-sonnet-4-6-20250929-v1:0"


class BedrockClient:
    """Client for invoking Claude models via Bedrock."""

    def __init__(self, region: str = "us-east-1"):
        """Initialize Bedrock runtime client."""
        self.bedrock = boto3.client("bedrock-runtime", region_name=region)
        self.bedrock_agent = boto3.client("bedrock-agent-runtime", region_name=region)

    def generate(
        self,
        model: str,
        system_prompt: str,
        user_prompt: str,
        max_tokens: int = 4096,
    ) -> str:
        """
        Generate text using Claude model.

        Args:
            model: Model identifier ("opus" or "sonnet")
            system_prompt: System instructions
            user_prompt: User message
            max_tokens: Maximum output tokens

        Returns:
            Generated text content
        """
        model_id = CLAUDE_OPUS_MODEL if model == "opus" else CLAUDE_SONNET_MODEL

        try:
            response = self.bedrock.invoke_model(
                modelId=model_id,
                body=json.dumps(
                    {
                        "anthropic_version": "bedrock-2023-06-01",
                        "max_tokens": max_tokens,
                        "system": system_prompt,
                        "messages": [{"role": "user", "content": user_prompt}],
                    }
                ),
            )

            result = json.loads(response["body"].read().decode())
            return result["content"][0]["text"]

        except Exception as e:
            logger.exception(f"Error generating text with {model}: {str(e)}")
            raise

    def generate_stream(
        self,
        model: str,
        system_prompt: str,
        user_prompt: str,
        max_tokens: int = 4096,
    ) -> Generator[str, None, None]:
        """
        Stream text generation using Claude model.

        Args:
            model: Model identifier ("opus" or "sonnet")
            system_prompt: System instructions
            user_prompt: User message
            max_tokens: Maximum output tokens

        Yields:
            Text chunks as they are generated
        """
        model_id = CLAUDE_OPUS_MODEL if model == "opus" else CLAUDE_SONNET_MODEL

        try:
            response = self.bedrock.invoke_model_with_response_stream(
                modelId=model_id,
                body=json.dumps(
                    {
                        "anthropic_version": "bedrock-2023-06-01",
                        "max_tokens": max_tokens,
                        "system": system_prompt,
                        "messages": [{"role": "user", "content": user_prompt}],
                    }
                ),
            )

            for event in response["body"]:
                if "chunk" in event:
                    chunk = json.loads(event["chunk"]["bytes"].decode())
                    if chunk.get("type") == "content_block_delta":
                        delta = chunk.get("delta", {})
                        if delta.get("type") == "text_delta":
                            yield delta.get("text", "")

        except Exception as e:
            logger.exception(f"Error streaming text with {model}: {str(e)}")
            raise

    def query_knowledge_base(
        self,
        kb_id: str,
        query: str,
        num_results: int = 5,
        model: str = "opus",
    ) -> dict:
        """
        Query Bedrock Knowledge Base with optional generation.

        Args:
            kb_id: Knowledge Base ID
            query: Search query
            num_results: Number of results to retrieve
            model: Model to use for generation ("opus" or "sonnet")

        Returns:
            Dictionary with retrieved documents and optionally generated response
        """
        model_id = CLAUDE_OPUS_MODEL if model == "opus" else CLAUDE_SONNET_MODEL

        try:
            response = self.bedrock_agent.retrieve_and_generate(
                input={"text": query},
                retrieveAndGenerateConfiguration={
                    "type": "KNOWLEDGE_BASE",
                    "knowledgeBaseConfiguration": {
                        "knowledgeBaseId": kb_id,
                        "modelArn": f"arn:aws:bedrock:us-east-1::inference-profile/{model_id}",
                        "retrievalConfiguration": {
                            "vectorSearchConfiguration": {
                                "numberOfResults": num_results,
                            }
                        },
                    },
                },
            )

            return {
                "generated_text": response.get("output", {}).get("text", ""),
                "sources": response.get("citations", []),
                "retrieved_references": response.get("retrievalResults", []),
            }

        except Exception as e:
            logger.exception(f"Error querying knowledge base {kb_id}: {str(e)}")
            raise

    def retrieve_from_knowledge_base(
        self,
        kb_id: str,
        query: str,
        num_results: int = 5,
    ) -> list:
        """
        Retrieve documents from Knowledge Base without generation.

        Args:
            kb_id: Knowledge Base ID
            query: Search query
            num_results: Number of results to retrieve

        Returns:
            List of retrieved documents
        """
        try:
            response = self.bedrock_agent.retrieve(
                knowledgeBaseId=kb_id,
                retrievalConfiguration={
                    "vectorSearchConfiguration": {
                        "numberOfResults": num_results,
                    }
                },
                searchQuery=query,
            )

            return response.get("retrievalResults", [])

        except Exception as e:
            logger.exception(
                f"Error retrieving from knowledge base {kb_id}: {str(e)}"
            )
            raise
