"""
Security utilities for Telegram Mini App authentication
"""
import hashlib
import hmac
import json
import logging
from typing import Optional, Dict, Any
from urllib.parse import parse_qs, unquote

from app.config import get_settings

logger = logging.getLogger(__name__)


def validate_telegram_init_data(init_data: str) -> Optional[Dict[str, Any]]:
    """
    Validate Telegram Mini App initData using HMAC-SHA-256.
    
    The validation follows Telegram's official algorithm:
    1. Parse the init_data string
    2. Sort all key-value pairs alphabetically (excluding 'hash')
    3. Create a data-check-string in format: key=value\\n
    4. Compute HMAC-SHA-256(secret_key, data_check_string)
    5. Compare with provided hash
    
    Args:
        init_data: The raw initData string from Telegram Mini App
        
    Returns:
        Parsed user data if valid, None otherwise
    """
    settings = get_settings()
    
    try:
        # Parse the query string
        parsed = parse_qs(init_data, keep_blank_values=True)
        
        # Flatten single-value lists
        data = {k: v[0] if len(v) == 1 else v for k, v in parsed.items()}
        
        if 'hash' not in data:
            logger.warning("No hash in initData")
            return None
        
        received_hash = data.pop('hash')
        
        # Create data-check-string
        # Sort parameters alphabetically
        sorted_items = sorted(data.items())
        data_check_string = '\n'.join(f"{k}={v}" for k, v in sorted_items)
        
        # Compute secret key: HMAC_SHA256(bot_token, "WebAppData")
        secret_key = hmac.new(
            b"WebAppData",
            settings.telegram_bot_token.encode(),
            hashlib.sha256
        ).digest()
        
        # Compute hash
        computed_hash = hmac.new(
            secret_key,
            data_check_string.encode(),
            hashlib.sha256
        ).hexdigest()
        
        # Compare hashes
        if not hmac.compare_digest(computed_hash, received_hash):
            logger.warning("initData hash mismatch")
            return None
        
        # Parse user object from data
        if 'user' in data:
            user_data = json.loads(unquote(data['user']))
            return {
                'user': user_data,
                'auth_date': int(data.get('auth_date', 0)),
                'chat_instance': data.get('chat_instance'),
                'chat_type': data.get('chat_type'),
                'start_param': data.get('start_param'),
            }
        
        return data
        
    except Exception as e:
        logger.error(f"Error validating initData: {e}")
        return None


def extract_user_id(validated_data: Dict[str, Any]) -> Optional[int]:
    """Extract Telegram user ID from validated initData."""
    user = validated_data.get('user', {})
    return user.get('id')


def extract_username(validated_data: Dict[str, Any]) -> Optional[str]:
    """Extract Telegram username from validated initData."""
    user = validated_data.get('user', {})
    return user.get('username')


def is_auth_fresh(validated_data: Dict[str, Any], max_age_seconds: int = 86400) -> bool:
    """
    Check if the auth_date is within acceptable range.
    
    Args:
        validated_data: Validated initData dictionary
        max_age_seconds: Maximum age in seconds (default: 24 hours)
        
    Returns:
        True if auth is fresh enough
    """
    import time
    
    auth_date = validated_data.get('auth_date', 0)
    current_time = int(time.time())
    
    return (current_time - auth_date) <= max_age_seconds
