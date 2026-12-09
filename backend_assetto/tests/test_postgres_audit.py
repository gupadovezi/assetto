import os
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

from app.database import get_db
from app.main import app
from tests.test_media import upload
from tests.test_versions import revision


def test_postgres_conflict_history_and_media(admin_headers):
    disposable = os.environ.get("ASSETTO_TEST_POSTGRES_URL")
    if not disposable:
        pytest.skip("Set ASSETTO_TEST_POSTGRES_URL for the disposable PostgreSQL integration test.")
    url = make_url(disposable)
    if url.host != "127.0.0.1" or url.database != "assetto_audit":
        pytest.fail("Use only the loopback database named assetto_audit.")
    engine = create_engine(url)

    def db():
        with Session(engine) as session:
            yield session

    app.dependency_overrides[get_db] = db
    try:
        with TestClient(app) as client:
            asset = upload(client, admin_headers).json()["id"]
            endpoint = "/api/cms/admin/pages/audit-concorrencia"
            original = {"title": "Original", "blocks": [{"image_id": asset, "alt": "Imagem"}]}
            first = client.put(endpoint, json={**original, "publish": True}, headers=admin_headers)
            assert first.status_code == 200
            expected = {**admin_headers, "X-CMS-Revision": revision(first)}
            with ThreadPoolExecutor(max_workers=2) as executor:
                results = list(
                    executor.map(
                        lambda title: client.put(endpoint, json={"title": title}, headers=expected),
                        ["Alteração A", "Alteração B"],
                    )
                )
            assert sorted(result.status_code for result in results) == [200, 409]
            winner = next(result for result in results if result.status_code == 200)
            current = client.put(
                endpoint,
                json={**winner.json(), "publish": True},
                headers={
                    **admin_headers,
                    "X-CMS-Revision": revision(winner),
                },
            )
            assert current.status_code == 200
            assert client.get(f"/api/cms/images/{asset}").status_code == 404
            assert (
                client.delete(f"/api/cms/admin/images/{asset}", headers=admin_headers).status_code
                == 409
            )
            history_url = "/api/cms/admin/history/audit-concorrencia"
            versions = client.get(history_url, headers=admin_headers).json()["versions"]
            original_id = next(
                row["id"] for row in versions if row["snapshot"]["title"] == "Original"
            )
            restored = client.post(
                f"{history_url}/{original_id}",
                headers={
                    **admin_headers,
                    "X-CMS-Revision": revision(current),
                },
            )
            assert restored.status_code == 200
            assert restored.json()["draft"]["blocks"][0]["image_id"] == asset
            assert client.get(f"/api/cms/images/{asset}").status_code == 404
    finally:
        app.dependency_overrides.pop(get_db, None)
        engine.dispose()
