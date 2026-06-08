"""
Generation Celery task.
"""
import logging
from celery import shared_task

logger = logging.getLogger(__name__)


@shared_task(
    bind=True,
    queue='generation',
    max_retries=2,
    default_retry_delay=30,
    name='apps.generation.tasks.generate_content_task'
)
def generate_content_task(self, session_id: str):
    """Async generation: retrieve → prompt → LLM → save result."""
    from .models import GenerationSession
    from .services import GenerationService

    try:
        session = GenerationSession.objects.get(id=session_id)
    except GenerationSession.DoesNotExist:
        logger.error(f"Session {session_id} not found")
        return

    try:
        session.status = GenerationSession.Status.PROCESSING
        session.save(update_fields=['status'])

        service = GenerationService()
        service.generate(session)

        GenerationSession.objects.filter(id=session_id).update(
            status=GenerationSession.Status.READY
        )
        logger.info(f"Generation session {session_id} completed")

    except Exception as exc:
        logger.error(f"Generation {session_id} failed: {exc}", exc_info=True)
        GenerationSession.objects.filter(id=session_id).update(
            status=GenerationSession.Status.ERROR,
            error_message=str(exc)[:500]
        )
        raise self.retry(exc=exc, countdown=30)
