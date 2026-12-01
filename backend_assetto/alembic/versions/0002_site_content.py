"""Store editable public site content."""

import sqlalchemy as sa

from alembic import op

revision = "0002_site_content"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "site_content",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("email", sa.String(320), nullable=False),
        sa.Column("phone", sa.String(40), nullable=False),
        sa.Column("about", sa.Text(), nullable=False),
        sa.CheckConstraint("id = 1", name="ck_site_content_singleton"),
    )
    if op.get_context().dialect.name == "postgresql":
        op.execute("ALTER TABLE site_content ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("site_content")
