"""add pantry code and offer check constraints

e6a79529089c added the columns but not the checks the models declare.

Revision ID: c3f1a9d2b6e8
Revises: 4980f697342f
Create Date: 2026-12-07 00:10:00.000000

"""
from typing import Sequence, Union

from alembic import op


# revision identifiers, used by Alembic.
revision: str = 'c3f1a9d2b6e8'
down_revision: Union[str, Sequence[str], None] = '4980f697342f'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Existing rows must satisfy the new checks.
    op.execute("UPDATE pantries SET code = upper(code) WHERE code <> upper(code)")
    op.execute("UPDATE offers SET code = upper(code) WHERE code IS NOT NULL AND code <> upper(code)")

    op.create_check_constraint("ck_pantry_code_uppercase", "pantries", "code = upper(code)")
    op.create_check_constraint("ck_offer_code_uppercase", "offers", "code IS NULL OR code = upper(code)")
    op.create_check_constraint("ck_offer_min_order_nonnegative", "offers", "min_order_amount >= 0")
    op.create_check_constraint(
        "ck_offer_max_discount_positive", "offers",
        "max_discount_amount IS NULL OR max_discount_amount > 0",
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint("ck_offer_max_discount_positive", "offers", type_="check")
    op.drop_constraint("ck_offer_min_order_nonnegative", "offers", type_="check")
    op.drop_constraint("ck_offer_code_uppercase", "offers", type_="check")
    op.drop_constraint("ck_pantry_code_uppercase", "pantries", type_="check")
