"""
ConversaAI - Helper utilities for sanitization, timestamp formatting,
token estimation, and standard API responses.
"""

import re
import uuid
from datetime import datetime, timezone
from typing import Dict, Any, Tuple


def get_iso_timestamp() -> str:
    """Returns current UTC time in ISO format."""
    return datetime.now(timezone.utc).isoformat()


def generate_id(prefix: str = "") -> str:
    """Generates a UUID string with optional prefix."""
    uid = str(uuid.uuid4())
    return f"{prefix}_{uid}" if prefix else uid


def sanitize_text(text: str) -> str:
    """
    Cleans unwanted non-printable characters and normalizes whitespace
    while preserving standard multi-line formatting and code snippets.
    """
    if not text:
        return ""
    # Normalize line endings
    normalized = text.replace("\r\n", "\n").replace("\r", "\n")
    # Strip null characters
    normalized = normalized.replace("\x00", "")
    return normalized.strip()


def estimate_token_count(text: str) -> int:
    """
    Heuristic token counter (approximately 4 characters per token in English).
    """
    if not text:
        return 0
    words = text.split()
    # Average rule of thumb: max(words * 1.3, chars / 4)
    char_estimate = len(text) / 4.0
    word_estimate = len(words) * 1.33
    return int(max(char_estimate, word_estimate, 1))


def create_error_response(message: str, status_code: int = 400, details: Any = None) -> Tuple[Dict[str, Any], int]:
    """
    Constructs a uniform JSON error payload without exposing sensitive internal details.
    """
    payload = {
        "error": message,
        "status": "error",
        "timestamp": get_iso_timestamp()
    }
    if details:
        payload["details"] = details
    return payload, status_code
