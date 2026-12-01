"""Add managed pages and image storage."""

import sqlalchemy as sa

from alembic import op

revision = "0003_cms"
down_revision = "0002_site_content"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "managed_pages",
        sa.Column("slug", sa.String(100), primary_key=True),
        sa.Column("draft", sa.JSON(), nullable=False),
        sa.Column("published", sa.JSON(), nullable=True),
    )
    op.create_table(
        "media_images",
        sa.Column("id", sa.String(32), primary_key=True),
        sa.Column("content_type", sa.String(30), nullable=False),
        sa.Column("content", sa.LargeBinary(), nullable=False),
    )
    if op.get_context().dialect.name == "postgresql":
        op.execute("ALTER TABLE managed_pages ENABLE ROW LEVEL SECURITY")
        op.execute("ALTER TABLE media_images ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("media_images")
    op.drop_table("managed_pages")
