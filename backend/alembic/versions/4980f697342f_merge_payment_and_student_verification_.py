"""merge payment and student verification migrations

Revision ID: 4980f697342f
Revises: b44d7c316129, ff23a5bfd4e6
Create Date: 2026-12-06 21:50:30.631751

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '4980f697342f'
down_revision: Union[str, Sequence[str], None] = ('b44d7c316129', 'ff23a5bfd4e6')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
