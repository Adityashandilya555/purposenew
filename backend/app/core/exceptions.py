"""
Custom Exceptions for the application
"""
from typing import Any, Optional, Dict


class AppException(Exception):
    """Base application exception."""
    
    def __init__(
        self,
        message: str,
        status_code: int = 500,
        details: Optional[Dict[str, Any]] = None
    ):
        self.message = message
        self.status_code = status_code
        self.details = details or {}
        super().__init__(self.message)


class AuthenticationError(AppException):
    """Authentication failed."""
    
    def __init__(self, message: str = "Authentication failed", details: Optional[Dict[str, Any]] = None):
        super().__init__(message=message, status_code=401, details=details)


class AuthorizationError(AppException):
    """User not authorized."""
    
    def __init__(self, message: str = "Unauthorized", details: Optional[Dict[str, Any]] = None):
        super().__init__(message=message, status_code=403, details=details)


class NotFoundError(AppException):
    """Resource not found."""
    
    def __init__(self, resource: str, identifier: str):
        message = f"{resource} with id '{identifier}' not found"
        super().__init__(message=message, status_code=404, details={"resource": resource, "id": identifier})


class RateLimitError(AppException):
    """Rate limit exceeded."""
    
    def __init__(self, retry_after: int = 60):
        message = f"Rate limit exceeded. Try again in {retry_after} seconds."
        super().__init__(
            message=message, 
            status_code=429, 
            details={"retry_after": retry_after}
        )


class ValidationError(AppException):
    """Validation error."""
    
    def __init__(self, message: str, field: Optional[str] = None):
        details = {"field": field} if field else {}
        super().__init__(message=message, status_code=422, details=details)


class LLMError(AppException):
    """LLM service error."""
    
    def __init__(self, provider: str, message: str):
        super().__init__(
            message=f"LLM error ({provider}): {message}",
            status_code=502,
            details={"provider": provider}
        )


class ToolExecutionError(AppException):
    """Tool execution failed."""
    
    def __init__(self, tool_name: str, message: str):
        super().__init__(
            message=f"Tool '{tool_name}' execution failed: {message}",
            status_code=500,
            details={"tool_name": tool_name}
        )


class DatabaseError(AppException):
    """Database operation failed."""
    
    def __init__(self, operation: str, message: str):
        super().__init__(
            message=f"Database error during {operation}: {message}",
            status_code=500,
            details={"operation": operation}
        )
