"""Runs database changes: alembic upgrade head"""

from alembic import context
from sqlalchemy import create_engine

from app.storage.database import database_url
from app.storage.models import Base

with create_engine(database_url()).connect() as connection:
    context.configure(connection=connection, target_metadata=Base.metadata)
    with context.begin_transaction():
        context.run_migrations()
