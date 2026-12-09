"""seeded demo students count as ID-card verified

Shopping now needs ID-card verification (email confirmation alone is not enough), and the
web app only lets id_card students shop. Older demo databases marked the seeded verified
students with verification_method='seed'; this makes them 'id_card' so they can still shop.
Real students are never 'seed', so nothing else changes.

Revision ID: a7c3e91d2b40
Revises: 376640b065f1
Create Date: 2026-12-09 23:30:00.000000

"""
from typing import Sequence, Union

from alembic import op


revision: str = 'a7c3e91d2b40'
down_revision: Union[str, Sequence[str], None] = '376640b065f1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        "UPDATE students SET verification_method = 'id_card' "
        "WHERE verification_method = 'seed' AND verification_status = 'verified'"
    )


def downgrade() -> None:
    # Which rows were 'seed' is not recorded, so there is nothing safe to undo.
    pass
