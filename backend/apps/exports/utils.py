"""
Exports app utils.
"""
from apps.generation.models import GenerationResult


def get_result_or_raise(session_id: str) -> GenerationResult:
    """Get GenerationResult or raise ValueError if not ready."""
    try:
        result = GenerationResult.objects.select_related('session__document').get(
            session_id=session_id
        )
    except GenerationResult.DoesNotExist:
        raise ValueError(f"Generation result for session {session_id} not found.")
    return result
