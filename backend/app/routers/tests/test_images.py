"""Images of institutions, offers and agents (`app/images.py`, prototype.md D3).

Each entity has `PUT` (upload, replaces the previous file) and `DELETE` on
`/{id}/logo` or `/{id}/image`. These tests run as `redaktion`; who may upload
is covered by `test_permissions.py`.
"""
import re
from io import BytesIO
from types import SimpleNamespace

import pytest
from starlette.datastructures import UploadFile

from app import images
from app.institutions import Agent, Institution, Offer
from app.routers.tests.helpers import seed_address, seed_agent, seed_institution, seed_offer, uid

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
JPEG = b"\xff\xd8\xff\xe0" + b"\x00" * 32
WEBP = b"RIFF\x24\x00\x00\x00WEBPVP8 " + b"\x00" * 32

# (upload path, model, attribute) per entity, all with id uid(1)
ENTITIES = [
    pytest.param(f"/api/institutions/{uid(1)}/logo", Institution, "logo_url", id="institution logo"),
    pytest.param(f"/api/offers/{uid(1)}/image", Offer, "image_url", id="offer image"),
    pytest.param(f"/api/agents/{uid(1)}/image", Agent, "image_url", id="agent photo"),
]


@pytest.fixture(autouse=True)
def upload_dir(tmp_path, monkeypatch):
    directory = tmp_path / "uploads"
    directory.mkdir()
    monkeypatch.setattr(images, "UPLOAD_DIR", directory)
    return directory


@pytest.fixture
async def catalog(api_session_factory):
    await seed_address(api_session_factory)
    await seed_institution(api_session_factory, uid(1))
    await seed_offer(api_session_factory, uid(1))
    await seed_agent(api_session_factory, uid(1))


def stored_files(upload_dir) -> list[str]:
    return sorted(path.name for path in upload_dir.iterdir())


async def upload(client, path, content: bytes, filename="bild.png", content_type="image/png"):
    return await client.put(path, files={"file": (filename, content, content_type)})


async def stored_url(session_factory, model, attribute):
    async with session_factory() as session:
        return getattr(await session.get(model, uid(1)), attribute)


@pytest.mark.usefixtures("catalog", "as_redaktion")
@pytest.mark.parametrize("path, model, attribute", ENTITIES)
class TestUpload:
    @pytest.mark.parametrize("content, extension", [(PNG, "png"), (JPEG, "jpg"), (WEBP, "webp")])
    async def test_stores_image_under_a_random_name(
        self, client, api_session_factory, upload_dir, path, model, attribute, content, extension,
    ):
        response = await upload(client, path, content, filename="../../etc/passwd.png")

        assert response.status_code == 200, response.text
        url = response.json()[attribute]
        assert re.fullmatch(rf"/public/[0-9a-f]{{32}}\.{extension}", url)
        assert (upload_dir / url.removeprefix("/public/")).read_bytes() == content
        assert await stored_url(api_session_factory, model, attribute) == url

    async def test_replacing_deletes_the_old_file(self, client, upload_dir, path, model, attribute):
        first = (await upload(client, path, PNG)).json()[attribute]
        second = (await upload(client, path, JPEG)).json()[attribute]

        assert first != second
        assert stored_files(upload_dir) == [second.removeprefix("/public/")]

    @pytest.mark.parametrize("content, filename, content_type", [
        pytest.param(b'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
                     "logo.svg", "image/svg+xml", id="svg"),
        pytest.param(b"<html>not an image</html>", "bild.png", "image/png", id="html named .png"),
        pytest.param(b"GIF89a" + b"\x00" * 32, "bild.gif", "image/gif", id="gif"),
        pytest.param(b"", "leer.png", "image/png", id="empty"),
    ])
    async def test_rejects_anything_but_png_jpeg_webp(
        self, client, api_session_factory, upload_dir, path, model, attribute, content, filename, content_type,
    ):
        response = await upload(client, path, content, filename, content_type)

        assert response.status_code == 415, response.text
        assert response.json()["detail"] == "Only PNG, JPEG and WebP images are allowed"
        assert stored_files(upload_dir) == []
        assert await stored_url(api_session_factory, model, attribute) is None

    async def test_rejects_files_over_5_mb(self, client, upload_dir, path, model, attribute):
        response = await upload(client, path, PNG + b"\x00" * (5 * 1024 * 1024))

        assert response.status_code == 413
        assert response.json()["detail"] == "File too large (max 5 MB)"
        assert stored_files(upload_dir) == []

    async def test_accepts_exactly_5_mb(self, client, path, model, attribute):
        content = PNG + b"\x00" * (5 * 1024 * 1024 - len(PNG))
        assert (await upload(client, path, content)).status_code == 200

    async def test_file_is_required(self, client, path, model, attribute):
        assert (await client.put(path)).status_code == 422

    async def test_delete_removes_url_and_file(self, client, api_session_factory, upload_dir, path, model, attribute):
        await upload(client, path, PNG)

        response = await client.delete(path)

        assert response.status_code == 204, response.text
        assert stored_files(upload_dir) == []
        assert await stored_url(api_session_factory, model, attribute) is None

    async def test_delete_without_image_is_fine(self, client, path, model, attribute):
        assert (await client.delete(path)).status_code == 204


@pytest.mark.usefixtures("as_redaktion")
@pytest.mark.parametrize("path, model, attribute", ENTITIES)
async def test_unknown_id_returns_404(client, path, model, attribute):
    unknown = path.replace(uid(1), uid(999))

    assert (await upload(client, unknown, PNG)).status_code == 404
    assert (await client.delete(unknown)).status_code == 404


@pytest.mark.usefixtures("catalog", "as_redaktion")
class TestDeletingTheOwnerDeletesTheFiles:
    async def upload_all(self, client) -> None:
        for path in (
            f"/api/institutions/{uid(1)}/logo", f"/api/offers/{uid(1)}/image", f"/api/agents/{uid(1)}/image",
        ):
            assert (await upload(client, path, PNG)).status_code == 200

    async def test_offer(self, client, upload_dir):
        await self.upload_all(client)

        assert (await client.delete(f"/api/offers/{uid(1)}")).status_code == 204
        assert len(stored_files(upload_dir)) == 2

    async def test_agent(self, client, upload_dir):
        await self.upload_all(client)

        assert (await client.delete(f"/api/agents/{uid(1)}")).status_code == 204
        assert len(stored_files(upload_dir)) == 2

    async def test_institution_with_its_offers_and_agents(self, client, upload_dir):
        await self.upload_all(client)

        assert (await client.delete(f"/api/institutions/{uid(1)}")).status_code == 204
        assert stored_files(upload_dir) == []


class TestHelpers:
    @pytest.mark.parametrize("content, expected", [
        (PNG, "png"), (JPEG, "jpg"), (WEBP, "webp"),
        (b"RIFF\x24\x00\x00\x00WAVEfmt ", None), (b"\x89PNG", None), (b"", None),
    ])
    def test_image_extension(self, content, expected):
        assert images.image_extension(content) == expected

    async def test_remove_images_only_touches_files_in_the_upload_folder(self, upload_dir, tmp_path):
        (upload_dir / "bild.png").write_bytes(PNG)
        (tmp_path / "geheim.txt").write_bytes(b"x")

        await images.remove_images(
            None, "", "https://example.org/bild.png", "/public/", "/public/../geheim.txt", "/public/fehlt.png",
        )
        assert stored_files(upload_dir) == ["bild.png"]
        assert (tmp_path / "geheim.txt").exists()

        await images.remove_images("/public/bild.png")
        assert stored_files(upload_dir) == []

    async def test_a_file_that_cannot_be_deleted_is_logged(self, upload_dir, caplog):
        (upload_dir / "ordner").mkdir()

        await images.remove_images("/public/ordner")

        assert "Could not delete image ordner" in caplog.text

    async def test_a_failed_commit_removes_the_new_file(self, upload_dir):
        class FailingSession:
            rolled_back = False

            async def commit(self):
                raise RuntimeError("commit failed")

            async def rollback(self):
                self.rolled_back = True

        (upload_dir / "alt.png").write_bytes(PNG)
        db, row = FailingSession(), SimpleNamespace(image_url="/public/alt.png")

        with pytest.raises(RuntimeError):
            await images.replace_image(db, row, "image_url", UploadFile(BytesIO(PNG), filename="neu.png"))

        assert db.rolled_back
        assert stored_files(upload_dir) == ["alt.png"]
