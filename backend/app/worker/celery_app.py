"""Background scanning with Celery and Redis. Only used when REDIS_URL is set."""

from celery import Celery

from app.core.config import setting

celery_app = Celery("netra", broker=setting("REDIS_URL") or None, backend=setting("REDIS_URL") or None)
celery_app.conf.update(
    imports=["app.worker.tasks"],
    result_expires=600,
    task_time_limit=600,
    worker_prefetch_multiplier=1,
    broker_connection_retry_on_startup=True,
)
