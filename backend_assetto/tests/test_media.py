import tomllib
from io import BytesIO
from pathlib import Path

import pytest
from PIL import Image


def test_vercel_and_local_install_manifests_match():
    root = Path(__file__).resolve().parents[1]
    project = tomllib.loads((root / "pyproject.toml").read_text(encoding="utf-8"))
    requirements = (root / "requirements.txt").read_text(encoding="utf-8")
    assert set(project["project"]["dependencies"]) == set(requirements.splitlines())


def raster(kind="PNG", size=(400, 240)):
    buffer = BytesIO()
    Image.new("RGBA" if kind == "PNG" else "RGB", size, (49, 97, 151)).save(buffer, kind)
    return buffer.getvalue()


def upload(client, headers, content=None, mime="image/png", filename="paisagem.png"):
    return client.post(
        "/api/cms/admin/images",
        content=raster() if content is None else content,
        headers={**headers, "Content-Type": mime, "X-Image-Name": filename},
    )


@pytest.mark.parametrize(
    "kind,mime,extension",
    [
        ("PNG", "image/png", "png"),
        ("JPEG", "image/jpeg", "jpg"),
        ("WEBP", "image/webp", "webp"),
        ("AVIF", "image/avif", "avif"),
        ("GIF", "image/gif", "gif"),
    ],
)
def test_upload_supported_formats_and_thumbnail(client, admin_headers, kind, mime, extension):
    image = upload(client, admin_headers, raster(kind), mime, "Imagem." + extension)
    assert image.status_code == 201
    image_id = image.json()["id"]
    response = client.get(
        f"/api/cms/admin/images/{image_id}?variant=thumbnail", headers=admin_headers
    )
    assert response.status_code == 200
    assert response.headers["cache-control"] == "private, no-store"
    assert response.headers["content-type"] == "image/webp"
    assert Image.open(BytesIO(response.content)).size == (320, 192)


def test_upload_rejects_forged_files_and_limits(client, admin_headers):
    assert upload(client, {}).status_code == 401
    assert upload(client, admin_headers, b"\x89PNG\r\n\x1a\n<html>").status_code == 415
    assert upload(client, admin_headers, filename="paisagem.html").status_code == 415
    assert upload(client, admin_headers, mime="image/jpeg", filename="x.jpg").status_code == 415
    assert upload(client, admin_headers, b"x" * (2 * 1024 * 1024 + 1)).status_code == 413
    assert upload(client, admin_headers, raster(size=(4097, 8))).status_code == 422
    frames = [Image.new("RGB", (16, 16), color) for color in ("white", "red")]
    animated = BytesIO()
    frames[0].save(animated, "GIF", save_all=True, append_images=frames[1:], duration=100)
    assert (
        upload(client, admin_headers, animated.getvalue(), "image/gif", "x.gif").status_code == 422
    )


def test_library_reuses_metadata_and_preserves_draft_references(client, admin_headers):
    endpoint = "/api/cms/admin/images"
    assert client.get(endpoint).status_code == 401
    image_id = upload(client, admin_headers).json()["id"]
    assert upload(client, admin_headers, filename="Outro.png").json() == {
        "id": image_id,
        "reused": True,
    }
    assert client.put(f"{endpoint}/{image_id}", json={"name": "Paisagem"}).status_code == 401
    assert (
        client.put(
            f"{endpoint}/{image_id}",
            headers=admin_headers,
            json={
                "name": "Paisagem",
                "category": "Marca",
                "alt": "Paisagem ao amanhecer",
            },
        ).status_code
        == 200
    )
    image = client.get(endpoint, headers=admin_headers).json()["images"][0]
    assert image["state"] == "private" and image["width"] == 400 and image["category"] == "Marca"
    assert client.get(f"/api/cms/images/{image_id}").status_code == 404
    assert client.get(f"{endpoint}/{image_id}").status_code == 401
    assert client.get("/api/cms/admin/pages", headers=admin_headers).json() == {}
    placement = {
        "image_id": image_id,
        "x": 30,
        "y": 80,
        "crop": {
            "x": 10,
            "y": 5,
            "width": 65,
            "height": 75,
        },
    }
    identity = {
        "title": "Identidade",
        "visual_only": True,
        "appearance": {
            "logo": {"media": placement},
            "logo-header": {"media": placement},
            "favicon": {"media": placement},
            "body": {"media": placement, "background": "#12345688"},
        },
    }
    theme = "/api/cms/admin/pages/site.identidade"
    assert client.put(theme, headers=admin_headers, json=identity).status_code == 200
    image = client.get(endpoint, headers=admin_headers).json()["images"][0]
    assert image["state"] == "draft"
    assert {use["target"] for use in image["references"]} == {
        "logo",
        "logo-header",
        "favicon",
        "body",
    }
    assert client.delete(f"{endpoint}/{image_id}").status_code == 401
    assert client.delete(f"{endpoint}/{image_id}", headers=admin_headers).status_code == 409
    assert client.get(f"/api/cms/images/{image_id}").status_code == 404
    assert (
        client.put(theme, headers=admin_headers, json={**identity, "publish": True}).status_code
        == 200
    )
    published = client.get(f"/api/cms/images/{image_id}?variant=thumbnail")
    assert published.status_code == 200
    assert "max-age=86400" in published.headers["cache-control"]
    assert "max-age" in published.headers["cdn-cache-control"]
    restored = {**identity, "appearance": {}}
    assert client.put(theme, headers=admin_headers, json=restored).status_code == 200
    assert client.delete(f"{endpoint}/{image_id}", headers=admin_headers).status_code == 409
    assert (
        client.put(theme, headers=admin_headers, json={**restored, "publish": True}).status_code
        == 200
    )
    assert client.get(f"/api/cms/images/{image_id}").status_code == 404
    assert client.delete(f"{endpoint}/{image_id}", headers=admin_headers).status_code == 409
    assert client.put(theme, headers=admin_headers, json=identity).status_code == 200


def test_crop_bounds_and_accessible_publication(client, admin_headers):
    image_id = upload(client, admin_headers).json()["id"]
    block = "f" * 32
    key = f"image:managed.block.{block}.image"
    endpoint = "/api/cms/admin/pages/projeto"
    base = {"title": "Projeto", "blocks": [{"visual_id": block}], "publish": True}
    media = {"image_id": image_id, "crop": {"x": 70, "y": 0, "width": 100, "height": 80}}
    invalid = {**base, "appearance": {key: {"media": media}}}
    assert client.put(endpoint, headers=admin_headers, json=invalid).status_code == 422
    media["crop"]["width"] = 25
    assert client.put(endpoint, headers=admin_headers, json=invalid).status_code == 422
    media.update(alt="Descrição da fotografia", caption="Legenda", ratio="4/3", fit="contain")
    assert client.put(endpoint, headers=admin_headers, json=invalid).status_code == 200
    published = client.get("/api/cms/pages").json()["projeto"]
    assert published["appearance"][key]["media"]["crop"]["width"] == 25
    assert published["blocks"][0]["visual_id"] == block


def test_identity_variants_and_social_override_follow_published_versions(client, admin_headers):
    common = upload(client, admin_headers).json()["id"]
    specific = upload(client, admin_headers, raster(size=(160, 48))).json()["id"]
    theme = "/api/cms/admin/pages/site.identidade"
    identity = {
        "title": "Identidade visual",
        "visual_only": True,
        "appearance": {
            "logo": {"media": {"image_id": common}},
            **{
                target: {"media": {"image_id": specific, "width": 120}}
                for target in ("logo-header", "logo-footer", "logo-admin", "logo-login", "favicon")
            },
        },
    }
    assert client.put(theme, headers=admin_headers, json=identity).status_code == 200
    assert "og:image" not in client.get("/").text
    assert client.get(f"/api/cms/images/{common}").status_code == 404
    publish = {**identity, "publish": True}
    assert client.put(theme, headers=admin_headers, json=publish).status_code == 200
    published = client.get("/api/cms/pages").json()["site.identidade"]["appearance"]
    versions = client.get("/api/cms/admin/history/site.identidade", headers=admin_headers).json()
    version = versions["versions"][0]["id"]
    assert f'/api/cms/images/{common}"' in client.get("/").text
    variant = {**publish, "seo": {"image_id": specific}}
    assert client.put(theme, headers=admin_headers, json=variant).status_code == 200
    assert f'/api/cms/images/{specific}"' in client.get("/solucoes/sites").text
    history = client.get("/api/cms/admin/history/site.identidade", headers=admin_headers).json()
    restore = client.post(
        f"/api/cms/admin/history/site.identidade/{version}",
        headers={**admin_headers, "X-CMS-Revision": history["state"]["revision"]},
    )
    assert restore.status_code == 200
    assert restore.json()["draft"]["appearance"] == published
    assert f'/api/cms/images/{specific}"' in client.get("/").text
