"""
Make Celery app available when using `celery -A config` command.
"""
from .celery import app as celery_app

__all__ = ('celery_app',)
