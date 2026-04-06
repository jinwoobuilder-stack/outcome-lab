"""DynamoDB table utility functions."""

import boto3
import json
from typing import Any, Dict, List, Optional
from datetime import datetime
from decimal import Decimal
from aws_lambda_powertools import Logger

logger = Logger()

dynamodb = boto3.resource("dynamodb")


class DecimalEncoder(json.JSONEncoder):
    """Helper class to convert DynamoDB Decimal type to float."""

    def default(self, o):
        if isinstance(o, Decimal):
            return float(o)
        return super().default(o)


def get_table(table_name: str) -> Any:
    """Get DynamoDB table resource."""
    return dynamodb.Table(table_name)


def get_item(table_name: str, key: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """
    Retrieve a single item from DynamoDB table.

    Args:
        table_name: Name of the DynamoDB table
        key: Primary key dict (e.g., {"id": "123"})

    Returns:
        Item dict or None if not found
    """
    try:
        table = get_table(table_name)
        response = table.get_item(Key=key)
        item = response.get("Item")
        return json.loads(json.dumps(item, cls=DecimalEncoder)) if item else None
    except Exception as e:
        logger.exception(f"Error getting item from {table_name}: {str(e)}")
        raise


def put_item(
    table_name: str,
    item: Dict[str, Any],
    add_timestamp: bool = True,
) -> Dict[str, Any]:
    """
    Put an item in DynamoDB table.

    Args:
        table_name: Name of the DynamoDB table
        item: Item dict to store
        add_timestamp: Whether to add created_at/updated_at timestamps

    Returns:
        Item dict that was stored
    """
    try:
        table = get_table(table_name)
        now = datetime.utcnow().isoformat()

        if add_timestamp:
            if "created_at" not in item:
                item["created_at"] = now
            item["updated_at"] = now

        table.put_item(Item=item)
        return item
    except Exception as e:
        logger.exception(f"Error putting item to {table_name}: {str(e)}")
        raise


def update_item(
    table_name: str,
    key: Dict[str, Any],
    updates: Dict[str, Any],
    add_timestamp: bool = True,
) -> Dict[str, Any]:
    """
    Update an item in DynamoDB table.

    Args:
        table_name: Name of the DynamoDB table
        key: Primary key dict
        updates: Dict of attributes to update
        add_timestamp: Whether to add updated_at timestamp

    Returns:
        Updated item dict
    """
    try:
        table = get_table(table_name)
        now = datetime.utcnow().isoformat()

        update_expr_parts = []
        expr_attr_values = {}
        attr_counter = 0

        for attr_name, attr_value in updates.items():
            placeholder = f":{attr_counter}"
            update_expr_parts.append(f"{attr_name} = {placeholder}")
            expr_attr_values[placeholder] = attr_value
            attr_counter += 1

        if add_timestamp:
            update_expr_parts.append(f"updated_at = :updated_at")
            expr_attr_values[":updated_at"] = now

        update_expr = "SET " + ", ".join(update_expr_parts)

        response = table.update_item(
            Key=key,
            UpdateExpression=update_expr,
            ExpressionAttributeValues=expr_attr_values,
            ReturnValues="ALL_NEW",
        )

        item = response.get("Attributes", {})
        return json.loads(json.dumps(item, cls=DecimalEncoder))
    except Exception as e:
        logger.exception(f"Error updating item in {table_name}: {str(e)}")
        raise


def query_items(
    table_name: str,
    key_condition_expr: str,
    expr_attr_values: Dict[str, Any],
    index_name: Optional[str] = None,
    limit: Optional[int] = None,
) -> List[Dict[str, Any]]:
    """
    Query items from DynamoDB table.

    Args:
        table_name: Name of the DynamoDB table
        key_condition_expr: Key condition expression
        expr_attr_values: Expression attribute values
        index_name: Optional GSI/LSI name
        limit: Optional result limit

    Returns:
        List of items
    """
    try:
        table = get_table(table_name)

        params = {
            "KeyConditionExpression": key_condition_expr,
            "ExpressionAttributeValues": expr_attr_values,
        }

        if index_name:
            params["IndexName"] = index_name
        if limit:
            params["Limit"] = limit

        response = table.query(**params)
        items = response.get("Items", [])
        return json.loads(json.dumps(items, cls=DecimalEncoder))
    except Exception as e:
        logger.exception(f"Error querying {table_name}: {str(e)}")
        raise


def delete_item(table_name: str, key: Dict[str, Any]) -> bool:
    """
    Delete an item from DynamoDB table.

    Args:
        table_name: Name of the DynamoDB table
        key: Primary key dict

    Returns:
        True if successful
    """
    try:
        table = get_table(table_name)
        table.delete_item(Key=key)
        return True
    except Exception as e:
        logger.exception(f"Error deleting item from {table_name}: {str(e)}")
        raise


def batch_write_items(
    table_name: str,
    items: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """
    Batch write items to DynamoDB table.

    Args:
        table_name: Name of the DynamoDB table
        items: List of items to write

    Returns:
        Batch write response
    """
    try:
        table = get_table(table_name)

        with table.batch_writer(
            batch_size=min(25, len(items))
        ) as batch:
            for item in items:
                batch.put_item(Item=item)

        return {"written": len(items)}
    except Exception as e:
        logger.exception(f"Error batch writing to {table_name}: {str(e)}")
        raise


def scan_items(
    table_name: str,
    filter_expr: Optional[str] = None,
    expr_attr_values: Optional[Dict[str, Any]] = None,
) -> List[Dict[str, Any]]:
    """
    Scan items from DynamoDB table.

    Args:
        table_name: Name of the DynamoDB table
        filter_expr: Optional filter expression
        expr_attr_values: Optional expression attribute values

    Returns:
        List of items
    """
    try:
        table = get_table(table_name)

        params = {}
        if filter_expr:
            params["FilterExpression"] = filter_expr
        if expr_attr_values:
            params["ExpressionAttributeValues"] = expr_attr_values

        response = table.scan(**params)
        items = response.get("Items", [])
        return json.loads(json.dumps(items, cls=DecimalEncoder))
    except Exception as e:
        logger.exception(f"Error scanning {table_name}: {str(e)}")
        raise
