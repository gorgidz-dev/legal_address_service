"""Одноразовые коды и подтверждённый телефон клиента."""
import sqlalchemy as sa
from alembic import op

revision = "0040"
down_revision = "0039"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "registration_sms",
        sa.Column("id", sa.Uuid(), primary_key=True, server_default=sa.func.gen_random_uuid()),
        sa.Column("phone", sa.Text(), nullable=False),
        sa.Column("ip", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("digest", sa.Text()),
        sa.Column("failures", sa.Integer(), nullable=False),
    )
    op.create_index("ix_registration_sms_created_at", "registration_sms", ["created_at"])
    op.add_column("users", sa.Column("verified_phone", sa.Text()))
    op.add_column("users", sa.Column("phone_verified_at", sa.DateTime(timezone=True)))


def downgrade():
    op.drop_column("users", "phone_verified_at")
    op.drop_column("users", "verified_phone")
    op.drop_table("registration_sms")
