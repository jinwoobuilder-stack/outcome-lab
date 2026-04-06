"""Server-Sent Events streaming handler for real-time agent responses."""

import os
import json
from typing import Any, Dict, Generator

from aws_lambda_powertools import Logger
from shared.response_utils import cors_response, error_response, parse_event_body
from shared.table_utils import get_item, query_items
from shared.bedrock_client import BedrockClient

logger = Logger()

WORKSHOPS_TABLE = os.getenv("WORKSHOPS_TABLE", "outcome-labs-workshops")
ARTIFACTS_TABLE = os.getenv("ARTIFACTS_TABLE", "outcome-labs-artifacts")
PAIN_POINTS_TABLE = os.getenv("PAIN_POINTS_TABLE", "outcome-labs-pain-points")
ALLOWED_ORIGIN = os.getenv("ALLOWED_ORIGIN", "*")

bedrock = BedrockClient()


def handler(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    """Handle streaming requests via Function URL."""
    try:
        http_method = event.get("httpMethod", "POST")

        if http_method != "POST":
            return error_response(
                405,
                "Method not allowed",
                "METHOD_NOT_ALLOWED",
                ALLOWED_ORIGIN,
            )

        body = parse_event_body(event)
        workshop_id = body.get("workshop_id")
        agent_type = body.get("agent_type")  # asis-tobe, personas, prd, etc.

        if not workshop_id or not agent_type:
            return error_response(
                400,
                "Missing workshop_id or agent_type",
                "VALIDATION_ERROR",
                ALLOWED_ORIGIN,
            )

        # Verify workshop exists
        workshop = get_item(WORKSHOPS_TABLE, {"id": workshop_id})
        if not workshop:
            return error_response(
                404,
                "Workshop not found",
                "NOT_FOUND",
                ALLOWED_ORIGIN,
            )

        # Stream response
        stream = stream_agent_response(workshop_id, agent_type, body)

        # Return SSE format response
        return {
            "statusCode": 200,
            "headers": {
                "Content-Type": "text/event-stream",
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
            },
            "body": format_sse_response(stream),
            "isBase64Encoded": False,
        }

    except Exception as e:
        logger.exception(f"Error in stream handler: {str(e)}")
        return error_response(
            500,
            "Internal server error",
            "INTERNAL_ERROR",
            ALLOWED_ORIGIN,
        )


def stream_agent_response(
    workshop_id: str,
    agent_type: str,
    context: Dict[str, Any],
) -> Generator[str, None, None]:
    """Stream response from appropriate agent."""
    try:
        if agent_type == "asis-tobe":
            yield from stream_asis_tobe(workshop_id, context)
        elif agent_type == "personas":
            yield from stream_personas(workshop_id, context)
        elif agent_type == "prd":
            yield from stream_prd(workshop_id, context)
        elif agent_type == "research":
            yield from stream_research(workshop_id, context)
        elif agent_type == "prfaq":
            yield from stream_prfaq(workshop_id, context)
        else:
            yield json.dumps({"error": f"Unknown agent type: {agent_type}"})

    except Exception as e:
        logger.exception(f"Error streaming {agent_type}: {str(e)}")
        yield json.dumps({"error": str(e)})


def stream_asis_tobe(workshop_id: str, context: Dict[str, Any]) -> Generator[str, None, None]:
    """Stream As-Is/To-Be narrative generation."""
    try:
        pain_points = query_items(
            PAIN_POINTS_TABLE,
            "workshop_id = :workshop_id",
            {":workshop_id": workshop_id},
        )

        system_prompt = """You are an expert UX strategist. Create vivid As-Is and To-Be narratives.
Output valid JSON only, no markdown."""

        user_prompt = f"""Create As-Is/To-Be narratives from these pain points:
{json.dumps(pain_points, indent=2)}"""

        yield "event: start\ndata: {\"status\": \"generating\", \"agent\": \"journey-agent\"}\n\n"

        for chunk in bedrock.generate_stream(
            model="opus",
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            max_tokens=2048,
        ):
            yield f"event: chunk\ndata: {json.dumps({'text': chunk})}\n\n"

        yield "event: complete\ndata: {\"status\": \"finished\"}\n\n"

    except Exception as e:
        logger.exception(f"Error streaming asis-tobe: {str(e)}")
        yield f"event: error\ndata: {json.dumps({'error': str(e)})}\n\n"


def stream_personas(workshop_id: str, context: Dict[str, Any]) -> Generator[str, None, None]:
    """Stream persona generation."""
    try:
        pain_points = query_items(
            PAIN_POINTS_TABLE,
            "workshop_id = :workshop_id",
            {":workshop_id": workshop_id},
        )

        system_prompt = """You are a user researcher synthesizing personas from pain points.
Output valid JSON only."""

        user_prompt = f"""Generate 3-4 personas from:
{json.dumps(pain_points, indent=2)}"""

        yield "event: start\ndata: {\"status\": \"generating\", \"agent\": \"persona-agent\"}\n\n"

        for chunk in bedrock.generate_stream(
            model="sonnet",
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            max_tokens=2048,
        ):
            yield f"event: chunk\ndata: {json.dumps({'text': chunk})}\n\n"

        yield "event: complete\ndata: {\"status\": \"finished\"}\n\n"

    except Exception as e:
        logger.exception(f"Error streaming personas: {str(e)}")
        yield f"event: error\ndata: {json.dumps({'error': str(e)})}\n\n"


def stream_prd(workshop_id: str, context: Dict[str, Any]) -> Generator[str, None, None]:
    """Stream PRD generation."""
    try:
        pain_points = query_items(
            PAIN_POINTS_TABLE,
            "workshop_id = :workshop_id",
            {":workshop_id": workshop_id},
        )

        system_prompt = """You are a product manager drafting PRDs. Output valid JSON only."""

        user_prompt = f"""Create a PRD from these pain points:
{json.dumps(pain_points[:5], indent=2)}"""

        yield "event: start\ndata: {\"status\": \"generating\", \"agent\": \"prd-agent\"}\n\n"

        for chunk in bedrock.generate_stream(
            model="opus",
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            max_tokens=3000,
        ):
            yield f"event: chunk\ndata: {json.dumps({'text': chunk})}\n\n"

        yield "event: complete\ndata: {\"status\": \"finished\"}\n\n"

    except Exception as e:
        logger.exception(f"Error streaming prd: {str(e)}")
        yield f"event: error\ndata: {json.dumps({'error': str(e)})}\n\n"


def stream_research(workshop_id: str, context: Dict[str, Any]) -> Generator[str, None, None]:
    """Stream research dossier generation."""
    try:
        system_prompt = """You are a research synthesist. Output valid JSON only."""

        user_prompt = """Compile research insights from provided context."""

        yield "event: start\ndata: {\"status\": \"generating\", \"agent\": \"research-agent\"}\n\n"

        for chunk in bedrock.generate_stream(
            model="sonnet",
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            max_tokens=2500,
        ):
            yield f"event: chunk\ndata: {json.dumps({'text': chunk})}\n\n"

        yield "event: complete\ndata: {\"status\": \"finished\"}\n\n"

    except Exception as e:
        logger.exception(f"Error streaming research: {str(e)}")
        yield f"event: error\ndata: {json.dumps({'error': str(e)})}\n\n"


def stream_prfaq(workshop_id: str, context: Dict[str, Any]) -> Generator[str, None, None]:
    """Stream PR-FAQ generation."""
    try:
        system_prompt = """You are an expert in Amazon's working-backwards methodology.
Output valid JSON only."""

        user_prompt = """Create a compelling PR-FAQ using working-backwards methodology."""

        yield "event: start\ndata: {\"status\": \"generating\", \"agent\": \"narrative-agent\"}\n\n"

        for chunk in bedrock.generate_stream(
            model="opus",
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            max_tokens=2500,
        ):
            yield f"event: chunk\ndata: {json.dumps({'text': chunk})}\n\n"

        yield "event: complete\ndata: {\"status\": \"finished\"}\n\n"

    except Exception as e:
        logger.exception(f"Error streaming prfaq: {str(e)}")
        yield f"event: error\ndata: {json.dumps({'error': str(e)})}\n\n"


def format_sse_response(stream: Generator[str, None, None]) -> str:
    """Format generator stream as SSE response body."""
    response_body = ""
    try:
        for chunk in stream:
            response_body += chunk
    except Exception as e:
        logger.exception(f"Error formatting SSE response: {str(e)}")
        response_body += f"event: error\ndata: {json.dumps({'error': str(e)})}\n\n"

    return response_body
