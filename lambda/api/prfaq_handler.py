"""PR-FAQ (Press Release / FAQ) handler - powered by Claude Opus 4.6."""

import os
import json
from typing import Any, Dict

from aws_lambda_powertools import Logger
from shared.response_utils import (
    cors_response,
    error_response,
    parse_event_body,
    get_path_parameter,
)
from shared.table_utils import get_item, put_item, update_item, query_items
from shared.bedrock_client import BedrockClient

logger = Logger()

WORKSHOPS_TABLE = os.getenv("WORKSHOPS_TABLE", "outcome-labs-workshops")
ARTIFACTS_TABLE = os.getenv("ARTIFACTS_TABLE", "outcome-labs-artifacts")
PAIN_POINTS_TABLE = os.getenv("PAIN_POINTS_TABLE", "outcome-labs-pain-points")
KB_ID = os.getenv("KNOWLEDGE_BASE_ID")
ALLOWED_ORIGIN = os.getenv("ALLOWED_ORIGIN", "*")

bedrock = BedrockClient()


def handler(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    """Handle PR-FAQ operations."""
    try:
        http_method = event.get("httpMethod", "GET")
        path = event.get("path", "")

        logger.info(f"PR-FAQ handler: {http_method} {path}")

        if http_method == "POST" and "/generate" in path:
            return generate_prfaq(event)
        elif http_method == "GET":
            return get_prfaq(event)
        elif http_method == "PUT":
            return update_prfaq(event)
        else:
            return error_response(404, "Not found", "NOT_FOUND", ALLOWED_ORIGIN)

    except Exception as e:
        logger.exception(f"Error in PR-FAQ handler: {str(e)}")
        return error_response(
            500,
            "Internal server error",
            "INTERNAL_ERROR",
            ALLOWED_ORIGIN,
        )


def generate_prfaq(event: Dict[str, Any]) -> Dict[str, Any]:
    """Generate PR-FAQ using working-backwards methodology."""
    try:
        workshop_id = get_path_parameter(event, "id")

        # Verify workshop exists
        workshop = get_item(WORKSHOPS_TABLE, {"id": workshop_id})
        if not workshop:
            return error_response(
                404,
                "Workshop not found",
                "NOT_FOUND",
                ALLOWED_ORIGIN,
            )

        # Gather all context
        pain_points = query_items(
            PAIN_POINTS_TABLE,
            "workshop_id = :workshop_id",
            {":workshop_id": workshop_id},
        )

        personas_artifact = get_item(
            ARTIFACTS_TABLE,
            {"id": f"{workshop_id}#personas"},
        )
        personas = personas_artifact.get("content", {}).get("personas", []) if personas_artifact else []

        prd_artifact = get_item(
            ARTIFACTS_TABLE,
            {"id": f"{workshop_id}#prd"},
        )
        prd = prd_artifact.get("content", {}) if prd_artifact else {}

        asis_tobe_artifact = get_item(
            ARTIFACTS_TABLE,
            {"id": f"{workshop_id}#asis-tobe"},
        )
        asis_tobe = asis_tobe_artifact.get("content", {}) if asis_tobe_artifact else {}

        # Query KB for messaging best practices
        kb_context = ""
        if KB_ID:
            try:
                kb_results = bedrock.retrieve_from_knowledge_base(
                    kb_id=KB_ID,
                    query="messaging strategy customer value proposition positioning",
                    num_results=3,
                )
                if kb_results:
                    kb_context = "\n\nMessaging Best Practices:\n"
                    for result in kb_results:
                        kb_context += f"- {result.get('content', [{}])[0].get('text', '')}\n"
            except Exception as e:
                logger.warning(f"Could not retrieve KB context: {str(e)}")

        # Prepare Bedrock prompt
        system_prompt = """You are an expert in Amazon's working-backwards methodology for product development.
Your task is to craft compelling PR-FAQs that articulate customer value and address concerns.

Output a JSON object with:
{
  "press_release": {
    "headline": "compelling headline",
    "subheadline": "concise subheading",
    "date": "month day, year",
    "dateline": "city, country",
    "body_paragraphs": [
      "paragraph 1: opens with the problem and customer pain",
      "paragraph 2: describes the solution and how it works",
      "paragraph 3: includes a customer quote and expected impact"
    ],
    "about_section": "1-2 sentences about the organization"
  },
  "faqs": [
    {
      "question": "question text",
      "answer": "detailed answer addressing concern"
    }
  ]
}

The press release should be written from the customer's perspective, emphasizing benefits over features.
FAQs should address anticipated objections and deepen understanding of the value proposition (5-7 questions)."""

        user_prompt = f"""Create a PR-FAQ using the working-backwards methodology for:
Product/Service: {workshop.get('name')}
Company: {workshop.get('company')}

Customer Pain Points:
{json.dumps(pain_points[:3], indent=2)}

Target Personas:
{json.dumps(personas[:2], indent=2) if personas else "Not specified"}

Product Requirements:
{json.dumps(prd.get('must_have_requirements', [])[:3], indent=2) if prd else "Not specified"}

Customer Journey Vision:
{json.dumps(asis_tobe, indent=2) if asis_tobe else "Not specified"}
{kb_context}

Write a PR-FAQ that:
1. Opens with a compelling headline addressing the core pain point
2. Articulates the problem from a customer perspective
3. Describes the solution and its immediate impact
4. Includes a customer testimonial or projected outcome
5. Follows with 5-7 FAQs addressing anticipated questions:
   - How does this differ from alternatives?
   - What is the business case / ROI?
   - What are implementation requirements?
   - How does this scale?
   - What about customer support?
   - What's the roadmap?
   - How are customers selected?

Adopt Amazon's customer-obsessed, benefits-focused tone. Ground answers in the workshop analysis."""

        # Call Bedrock Opus
        prfaq_text = bedrock.generate(
            model="opus",
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            max_tokens=2500,
        )

        # Parse response
        try:
            prfaq = json.loads(prfaq_text)
        except json.JSONDecodeError:
            import re

            json_match = re.search(r"\{.*\}", prfaq_text, re.DOTALL)
            if json_match:
                prfaq = json.loads(json_match.group())
            else:
                raise ValueError("Could not parse Bedrock response")

        # Store in artifacts table
        artifact = {
            "id": f"{workshop_id}#prfaq",
            "workshop_id": workshop_id,
            "type": "prfaq",
            "content": prfaq,
            "faq_count": len(prfaq.get("faqs", [])),
        }

        put_item(ARTIFACTS_TABLE, artifact)

        logger.info(
            f"Generated PR-FAQ for workshop {workshop_id} with {len(prfaq.get('faqs', []))} FAQs"
        )
        return cors_response(200, prfaq, ALLOWED_ORIGIN)

    except ValueError as e:
        return error_response(
            400,
            str(e),
            "VALIDATION_ERROR",
            ALLOWED_ORIGIN,
        )
    except Exception as e:
        logger.exception(f"Error generating PR-FAQ: {str(e)}")
        return error_response(
            500,
            "Error generating PR-FAQ",
            "GENERATION_ERROR",
            ALLOWED_ORIGIN,
        )


def get_prfaq(event: Dict[str, Any]) -> Dict[str, Any]:
    """Retrieve PR-FAQ."""
    try:
        workshop_id = get_path_parameter(event, "id")

        artifact = get_item(
            ARTIFACTS_TABLE,
            {"id": f"{workshop_id}#prfaq"},
        )

        if not artifact:
            return error_response(
                404,
                "PR-FAQ not found",
                "NOT_FOUND",
                ALLOWED_ORIGIN,
            )

        return cors_response(200, artifact.get("content"), ALLOWED_ORIGIN)

    except ValueError as e:
        return error_response(
            400,
            str(e),
            "VALIDATION_ERROR",
            ALLOWED_ORIGIN,
        )
    except Exception as e:
        logger.exception(f"Error retrieving PR-FAQ: {str(e)}")
        return error_response(
            500,
            "Error retrieving PR-FAQ",
            "RETRIEVAL_ERROR",
            ALLOWED_ORIGIN,
        )


def update_prfaq(event: Dict[str, Any]) -> Dict[str, Any]:
    """Update PR-FAQ content."""
    try:
        workshop_id = get_path_parameter(event, "id")
        body = parse_event_body(event)

        # Verify artifact exists
        artifact = get_item(
            ARTIFACTS_TABLE,
            {"id": f"{workshop_id}#prfaq"},
        )
        if not artifact:
            return error_response(
                404,
                "PR-FAQ not found",
                "NOT_FOUND",
                ALLOWED_ORIGIN,
            )

        # Update content
        updated = update_item(
            ARTIFACTS_TABLE,
            {"id": f"{workshop_id}#prfaq"},
            {"content": body},
        )

        logger.info(f"Updated PR-FAQ for workshop {workshop_id}")
        return cors_response(200, body, ALLOWED_ORIGIN)

    except ValueError as e:
        return error_response(
            400,
            str(e),
            "VALIDATION_ERROR",
            ALLOWED_ORIGIN,
        )
    except Exception as e:
        logger.exception(f"Error updating PR-FAQ: {str(e)}")
        return error_response(
            500,
            "Error updating PR-FAQ",
            "UPDATE_ERROR",
            ALLOWED_ORIGIN,
        )
