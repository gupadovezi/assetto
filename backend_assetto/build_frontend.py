"""Package the website and admin assets with the FastAPI deployment."""

from pathlib import Path
from shutil import copytree, ignore_patterns

root = Path(__file__).resolve().parent
copytree(
    root.parent / "frontend",
    root / "public",
    dirs_exist_ok=True,
    ignore=ignore_patterns("vercel.json"),
)
