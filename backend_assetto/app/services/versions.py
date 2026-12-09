from datetime import UTC, datetime
from hashlib import sha256
from json import dumps
from typing import Any
from uuid import uuid4

from fastapi import HTTPException, Request
from sqlalchemy.orm import Session

from app.models.cms import ManagedPage

VERSION_PREFIX = "history:"
RETENTION = 20


def journal(db: Session, scope: str) -> ManagedPage | None:
    return db.get(ManagedPage, journal_key(scope))


def journal_key(scope: str) -> str:
    return VERSION_PREFIX + sha256(scope.encode()).hexdigest()


def state(row: ManagedPage | None, log: ManagedPage | None) -> dict:
    metadata = log.draft if log else {}
    draft = row.draft if row else None
    published = row.published if row else None
    encoded = dumps(
        [draft, published, metadata.get("nonce")], sort_keys=True, separators=(",", ":")
    )
    return {
        "revision": sha256(encoded.encode()).hexdigest() if row or log else "new",
        "saved_at": metadata.get("saved_at"),
        "published_at": metadata.get("published_at"),
        "has_published": published is not None,
        "pending": draft != published,
    }


def check_revision(request: Request, current: dict) -> None:
    expected = request.headers.get("x-cms-revision")
    if expected is None and not request.headers.get("authorization"):
        return
    if expected != current["revision"]:
        raise HTTPException(
            409, "Outra sessão alterou este conteúdo. Seu rascunho local foi preservado."
        )


def record(
    db: Session, scope: str, actor: str, operation: str, snapshot: dict | None = None
) -> dict:
    log = journal(db, scope)
    if log is None:
        log = ManagedPage(slug=journal_key(scope), draft={})
        db.add(log)
    data = log.draft.copy()
    now = datetime.now(UTC).isoformat()
    data.update(saved_at=now, nonce=uuid4().hex, scope=scope)
    if operation == "publish":
        data["published_at"] = now
    if snapshot is not None:
        versions = data.get("versions", [])
        data["versions"] = [
            {
                "id": uuid4().hex,
                "at": now,
                "actor": actor,
                "operation": operation,
                "snapshot": snapshot,
            },
            *versions[: RETENTION - 1],
        ]
    log.draft = data
    return data


def remember_previous(db: Session, scope: str, previous: dict | None) -> None:
    if previous is None:
        return
    log = journal(db, scope)
    if log and log.draft.get("versions"):
        return
    record(db, scope, "", "baseline", previous)


def compare(before: Any, after: Any, path: str = "") -> list[dict]:
    if before == after:
        return []
    if isinstance(before, dict) and isinstance(after, dict):
        changes = []
        for key in sorted(before.keys() | after.keys()):
            if key in {"form_recipient", "booking_recipient"}:
                if before.get(key) != after.get(key):
                    changes.append(
                        {"field": "Destinatário interno", "before": "•••", "after": "•••"}
                    )
                continue
            changes.extend(compare(before.get(key), after.get(key), f"{path}.{key}".strip(".")))
        return changes
    if isinstance(before, list) and isinstance(after, list) and path == "blocks":
        old = {str(item.get("visual_id") or index): item for index, item in enumerate(before)}
        new = {str(item.get("visual_id") or index): item for index, item in enumerate(after)}
        return compare(old, new, path)
    if isinstance(before, dict) or isinstance(after, dict):
        return compare(
            before if isinstance(before, dict) else {},
            after if isinstance(after, dict) else {},
            path,
        )
    return [{"field": path, "before": before, "after": after}]
