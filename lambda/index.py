"""
Placeholder Lambda handler for Outcome.Lab
Each specialized handler will override this with agent-specific logic
"""

import json
import os
import boto3
from datetime import datetime
from typing import Any, Dict
from aws_lambda_powertools import Logger

logger = Logger()

# AWS clients
dynamodb = boto3.resource('dynamodb')
bedrock = boto3.client('bedrock-runtime')
s3 = boto3.client('s3')
stepfunctions = boto3.client('stepfunctions')


def handler(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    """
    Main Lambda handler for Outcome.Lab agents and API endpoints
    
    Handler types determined by AGENT_NAME or endpoint context:
    - journey-agent: As-Is/To-Be user story generation
    - persona-agent: Persona synthesis and archetype creation
    - prd-agent: Product requirements document generation
    - research-agent: Competitive and academic signal research
    - narrative-agent: PR-FAQ and narrative development
    - builder-agent: MVP code generation
    - workshop-handler: CRUD for workshops
    - pain-points-handler: Pain point management
    - knowledge-base-handler: KB queries and sync
    - orchestrator-handler: Pipeline orchestration control
    """
    
    logger.info(f"Handler invoked", extra={
        "event": event,
        "agent": os.environ.get('AGENT_NAME', 'unknown')
    })
    
    try:
        # Route to appropriate handler
        agent_name = os.environ.get('AGENT_NAME')
        
        if agent_name:
            return handle_agent(event, agent_name)
        else:
            # API endpoint handler - route by httpMethod and path
            return handle_api_endpoint(event)
            
    except Exception as e:
        logger.exception(f"Handler error: {str(e)}")
        return {
            "statusCode": 500,
            "body": json.dumps({
                "error": "Internal server error",
                "message": str(e)
            })
        }


def handle_agent(event: Dict[str, Any], agent_name: str) -> Dict[str, Any]:
    """
    Handle invocation from Step Functions or direct Lambda call
    """
    
    workshop_id = event.get('workshopId')
    pain_points = event.get('painPoints', [])
    previous_output = event.get('previousOutput', {})
    
    # Store agent state
    agents_state_table = dynamodb.Table(os.environ['AGENT_STATE_TABLE'])
    
    execution_id = context.request_id if hasattr(context, 'request_id') else 'manual'
    
    state_record = {
        'executionId': execution_id,
        'timestamp': datetime.utcnow().isoformat(),
        'workshopId': workshop_id,
        'agentName': agent_name,
        'status': 'RUNNING',
        'startTime': datetime.utcnow().isoformat(),
    }
    
    agents_state_table.put_item(Item=state_record)
    
    try:
        # Call Bedrock model based on agent type
        if agent_name == 'journey-agent':
            result = invoke_journey_agent(workshop_id, pain_points, previous_output)
        elif agent_name == 'persona-agent':
            result = invoke_persona_agent(workshop_id, previous_output)
        elif agent_name == 'prd-agent':
            result = invoke_prd_agent(workshop_id, previous_output)
        elif agent_name == 'research-agent':
            result = invoke_research_agent(workshop_id, previous_output)
        elif agent_name == 'narrative-agent':
            result = invoke_narrative_agent(workshop_id, previous_output)
        elif agent_name == 'builder-agent':
            result = invoke_builder_agent(workshop_id, previous_output)
        else:
            raise ValueError(f"Unknown agent: {agent_name}")
        
        # Update state to completed
        state_record['status'] = 'COMPLETED'
        state_record['output'] = result
        state_record['endTime'] = datetime.utcnow().isoformat()
        agents_state_table.put_item(Item=state_record)
        
        # Store artifact
        artifacts_table = dynamodb.Table(os.environ['ARTIFACTS_TABLE'])
        artifact_id = f"{agent_name}_{workshop_id}_{datetime.utcnow().timestamp()}"
        
        artifacts_table.put_item(Item={
            'artifactId': artifact_id,
            'version': 1,
            'workshopId': workshop_id,
            'artifactType': agent_name.replace('-agent', ''),
            'generatedByAgent': agent_name,
            'createdAt': datetime.utcnow().isoformat(),
            'content': result,
        })
        
        return {
            'artifactId': artifact_id,
            'agentName': agent_name,
            'status': 'COMPLETED',
            'output': result,
        }
        
    except Exception as e:
        state_record['status'] = 'FAILED'
        state_record['error'] = str(e)
        state_record['endTime'] = datetime.utcnow().isoformat()
        agents_state_table.put_item(Item=state_record)
        raise


def handle_api_endpoint(event: Dict[str, Any]) -> Dict[str, Any]:
    """
    Handle REST API endpoint calls
    """
    # Placeholder - specific handlers would override this
    return {
        "statusCode": 200,
        "body": json.dumps({
            "message": "API endpoint handler",
            "event": event
        })
    }


def invoke_journey_agent(workshop_id: str, pain_points: list, context: dict) -> dict:
    """Journey Agent: As-Is/To-Be user stories"""
    prompt = f"""
    Based on these pain points, create As-Is and To-Be user stories:
    Pain Points: {json.dumps(pain_points)}
    Context: {json.dumps(context)}
    
    Generate detailed user stories with acceptance criteria.
    """
    return invoke_bedrock_model("claude-opus-4-1-20250805-v1", prompt)


def invoke_persona_agent(workshop_id: str, context: dict) -> dict:
    """Persona Agent: Synthesize user archetypes"""
    prompt = f"""
    Based on journey and pain point data, synthesize user personas:
    Context: {json.dumps(context)}
    
    Create detailed personas with goals, pain points, and behaviors.
    """
    return invoke_bedrock_model("claude-sonnet-4-20250514-v1", prompt)


def invoke_prd_agent(workshop_id: str, context: dict) -> dict:
    """PRD Agent: Product requirements"""
    prompt = f"""
    Draft a PRD based on personas and user stories:
    Context: {json.dumps(context)}
    
    Include vision, use cases, features, and success metrics.
    """
    return invoke_bedrock_model("claude-opus-4-1-20250805-v1", prompt)


def invoke_research_agent(workshop_id: str, context: dict) -> dict:
    """Research Agent: Competitive and academic signals"""
    prompt = f"""
    Research competitive landscape and academic insights:
    Context: {json.dumps(context)}
    
    Provide market analysis and best practice recommendations.
    """
    return invoke_bedrock_model("claude-sonnet-4-20250514-v1", prompt)


def invoke_narrative_agent(workshop_id: str, context: dict) -> dict:
    """Narrative Agent: PR-FAQ narratives"""
    prompt = f"""
    Develop PR-FAQ style narrative:
    Context: {json.dumps(context)}
    
    Create compelling press release and FAQ working backwards from outcomes.
    """
    return invoke_bedrock_model("claude-opus-4-1-20250805-v1", prompt)


def invoke_builder_agent(workshop_id: str, context: dict) -> dict:
    """Builder Agent: MVP code generation"""
    prompt = f"""
    Generate MVP code implementation:
    Context: {json.dumps(context)}
    
    Provide functional code snippets and architecture recommendations.
    """
    return invoke_bedrock_model("claude-opus-4-1-20250805-v1", prompt)


def invoke_bedrock_model(model_id: str, prompt: str) -> dict:
    """
    Invoke Bedrock Claude model
    """
    response = bedrock.invoke_model(
        modelId=model_id,
        body=json.dumps({
            "anthropic_version": "bedrock-2023-06-01",
            "max_tokens": 2048,
            "messages": [
                {
                    "role": "user",
                    "content": prompt
                }
            ]
        })
    )
    
    result = json.loads(response['body'].read())
    
    # Extract text from response
    if 'content' in result and len(result['content']) > 0:
        return {
            "text": result['content'][0]['text'],
            "model": model_id,
            "stop_reason": result.get('stop_reason')
        }
    
    return {"error": "No content in response", "model": model_id}
