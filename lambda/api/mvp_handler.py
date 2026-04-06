"""MVP code generation handler - powered by Claude Opus 4.6."""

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
from shared.table_utils import get_item, put_item, update_item
from shared.bedrock_client import BedrockClient

logger = Logger()

WORKSHOPS_TABLE = os.getenv("WORKSHOPS_TABLE", "outcome-labs-workshops")
ARTIFACTS_TABLE = os.getenv("ARTIFACTS_TABLE", "outcome-labs-artifacts")
ALLOWED_ORIGIN = os.getenv("ALLOWED_ORIGIN", "*")

bedrock = BedrockClient()


def handler(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    """Handle MVP operations."""
    try:
        http_method = event.get("httpMethod", "GET")
        path = event.get("path", "")

        logger.info(f"MVP handler: {http_method} {path}")

        if http_method == "POST" and "/generate" in path:
            return generate_mvp(event)
        elif http_method == "GET" and "/preview" not in path:
            return get_mvp(event)
        elif http_method == "POST" and "/preview" in path:
            return generate_preview(event)
        else:
            return error_response(404, "Not found", "NOT_FOUND", ALLOWED_ORIGIN)

    except Exception as e:
        logger.exception(f"Error in MVP handler: {str(e)}")
        return error_response(
            500,
            "Internal server error",
            "INTERNAL_ERROR",
            ALLOWED_ORIGIN,
        )


def generate_mvp(event: Dict[str, Any]) -> Dict[str, Any]:
    """Generate React + Tailwind CSS component from PRD and PR-FAQ."""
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

        # Gather artifacts
        prd_artifact = get_item(
            ARTIFACTS_TABLE,
            {"id": f"{workshop_id}#prd"},
        )
        prd = prd_artifact.get("content", {}) if prd_artifact else {}

        prfaq_artifact = get_item(
            ARTIFACTS_TABLE,
            {"id": f"{workshop_id}#prfaq"},
        )
        prfaq = prfaq_artifact.get("content", {}) if prfaq_artifact else {}

        asis_tobe_artifact = get_item(
            ARTIFACTS_TABLE,
            {"id": f"{workshop_id}#asis-tobe"},
        )
        asis_tobe = asis_tobe_artifact.get("content", {}) if asis_tobe_artifact else {}

        # Prepare Bedrock prompt
        system_prompt = """You are an expert React developer with deep knowledge of Tailwind CSS.
Your task is to generate production-quality React component code that implements the user experience described in a PRD.

Output valid React component code with:
1. Clean component structure with clear separation of concerns
2. Tailwind CSS for all styling (responsive design)
3. React hooks for state management (useState, useEffect)
4. Mock API integration with realistic data flows
5. Proper error handling and loading states
6. Accessibility best practices (ARIA labels, semantic HTML)
7. Comments explaining key logic
8. Responsive design (mobile-first)

Generate a single, self-contained App component that can run immediately.
Include mock data generators and API simulation functions.
Use modern React patterns (hooks, functional components)."""

        user_prompt = f"""Generate a React + Tailwind CSS MVP component implementing this product vision:

Product Name: {workshop.get('name')}
Company: {workshop.get('company')}

Problem Statement:
{prd.get('problem_statement', 'N/A')}

Target Outcome:
{prd.get('target_outcome', 'N/A')}

Key Requirements:
{json.dumps([r for r in prd.get('must_have_requirements', [])[:3]], indent=2)}

User Journey (To-Be Vision):
{json.dumps(asis_tobe.get('tobe_narrative', {}), indent=2) if asis_tobe else 'N/A'}

Customer Value Proposition:
{prfaq.get('press_release', {}).get('body_paragraphs', [''])[1] if prfaq else 'N/A'}

Generate a React component that:
1. Implements the core user flow from the To-Be narrative
2. Addresses the top 3 requirements from the PRD
3. Demonstrates the value proposition visually
4. Includes realistic state management
5. Has mock API calls showing data flow
6. Is fully responsive on mobile and desktop
7. Includes at least one key interaction/workflow
8. Uses beautiful, professional Tailwind styling

Write production-quality code with proper structure and comments.
The component should be immediately runnable and demonstrate the product vision."""

        # Call Bedrock Opus
        code_text = bedrock.generate(
            model="opus",
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            max_tokens=3500,
        )

        # Extract code from response (may be wrapped in markdown)
        code = code_text
        if "```jsx" in code_text:
            import re

            match = re.search(r"```jsx\n(.*?)\n```", code_text, re.DOTALL)
            if match:
                code = match.group(1)
        elif "```" in code_text:
            import re

            match = re.search(r"```\n(.*?)\n```", code_text, re.DOTALL)
            if match:
                code = match.group(1)

        # Store in artifacts table
        artifact = {
            "id": f"{workshop_id}#mvp",
            "workshop_id": workshop_id,
            "type": "mvp",
            "content": {
                "code": code,
                "language": "jsx",
                "generated_at": __import__("datetime").datetime.utcnow().isoformat(),
            },
            "lines_of_code": len(code.split("\n")),
        }

        put_item(ARTIFACTS_TABLE, artifact)

        logger.info(
            f"Generated MVP code for workshop {workshop_id} ({len(code.split(chr(10)))} lines)"
        )
        return cors_response(
            200,
            {
                "code": code,
                "language": "jsx",
                "lines": len(code.split("\n")),
            },
            ALLOWED_ORIGIN,
        )

    except ValueError as e:
        return error_response(
            400,
            str(e),
            "VALIDATION_ERROR",
            ALLOWED_ORIGIN,
        )
    except Exception as e:
        logger.exception(f"Error generating MVP: {str(e)}")
        return error_response(
            500,
            "Error generating MVP code",
            "GENERATION_ERROR",
            ALLOWED_ORIGIN,
        )


def get_mvp(event: Dict[str, Any]) -> Dict[str, Any]:
    """Retrieve MVP code."""
    try:
        workshop_id = get_path_parameter(event, "id")

        artifact = get_item(
            ARTIFACTS_TABLE,
            {"id": f"{workshop_id}#mvp"},
        )

        if not artifact:
            return error_response(
                404,
                "MVP code not found",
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
        logger.exception(f"Error retrieving MVP: {str(e)}")
        return error_response(
            500,
            "Error retrieving MVP code",
            "RETRIEVAL_ERROR",
            ALLOWED_ORIGIN,
        )


def generate_preview(event: Dict[str, Any]) -> Dict[str, Any]:
    """Generate HTML preview of MVP component."""
    try:
        workshop_id = get_path_parameter(event, "id")

        # Get MVP code
        artifact = get_item(
            ARTIFACTS_TABLE,
            {"id": f"{workshop_id}#mvp"},
        )

        if not artifact:
            return error_response(
                404,
                "MVP code not found",
                "NOT_FOUND",
                ALLOWED_ORIGIN,
            )

        code = artifact.get("content", {}).get("code", "")

        # Generate standalone HTML with React and Tailwind via CDN
        html_preview = f"""<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>MVP Preview - {workshop_id}</title>
    <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
    <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
    <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-gray-50">
    <div id="root"></div>
    <script type="module">
        {code}
    </script>
</body>
</html>"""

        return cors_response(
            200,
            {
                "html": html_preview,
                "preview_url": f"data:text/html;charset=utf-8,{__import__('urllib.parse').quote(html_preview)}",
            },
            ALLOWED_ORIGIN,
        )

    except ValueError as e:
        return error_response(
            400,
            str(e),
            "VALIDATION_ERROR",
            ALLOWED_ORIGIN,
        )
    except Exception as e:
        logger.exception(f"Error generating preview: {str(e)}")
        return error_response(
            500,
            "Error generating preview",
            "PREVIEW_ERROR",
            ALLOWED_ORIGIN,
        )
