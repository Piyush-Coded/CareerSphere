"""Resume storage adapter tests using mocked R2 operations."""

from __future__ import annotations

import io
from pathlib import Path
from types import SimpleNamespace

import pytest
from sqlalchemy.orm import Session

from app.api.routes import resumes as resume_routes
from app.core.config import settings
from app.db.session import SessionLocal
from app.models.resume import Resume
from app.services.storage import (
    EmptyUploadError,
    LocalStorageBackend,
    ObjectNotFoundError,
    R2StorageBackend,
    StorageConsistencyError,
    StorageError,
    UploadTooLargeError,
)
from tests.helpers import API, SAMPLE_RESUME, register, upload_resume


class FakeBody:
    def __init__(self, payload: bytes) -> None:
        self._buffer = io.BytesIO(payload)

    def read(self, size: int = -1) -> bytes:
        return self._buffer.read(size)

    def close(self) -> None:
        self._buffer.close()


class FakeClientError(Exception):
    def __init__(self, code: str = "NoSuchKey", status: int = 404) -> None:
        super().__init__(code)
        self.response = {
            "Error": {"Code": code},
            "ResponseMetadata": {"HTTPStatusCode": status},
        }


class FakeS3Client:
    def __init__(self) -> None:
        self.objects: dict[str, bytes] = {}
        self.fail_put = False
        self.fail_delete = False

    def upload_fileobj(self, file_obj, Bucket, Key, ExtraArgs=None):  # noqa: N803
        if self.fail_put:
            raise RuntimeError("mocked upload failure")
        self.objects[Key] = file_obj.read()

    def get_object(self, Bucket, Key):  # noqa: N803
        if Key not in self.objects:
            raise FakeClientError()
        return {"Body": FakeBody(self.objects[Key])}

    def head_object(self, Bucket, Key):  # noqa: N803
        if Key not in self.objects:
            raise FakeClientError()
        return {"ContentLength": len(self.objects[Key])}

    def delete_object(self, Bucket, Key):  # noqa: N803
        if self.fail_delete:
            raise RuntimeError("mocked delete failure")
        if Key not in self.objects:
            raise FakeClientError()
        del self.objects[Key]


def r2_backend(tmp_path: Path, client: FakeS3Client) -> R2StorageBackend:
    config = SimpleNamespace(
        upload_path=tmp_path,
        storage_backend="r2",
        r2_bucket="private-resumes",
        r2_account_id="test-account",
        r2_access_key_id="test-access-key",
        r2_secret_access_key="test-secret-key",
        r2_endpoint_url=None,
    )
    return R2StorageBackend(config, client=client)


def use_r2(client, backend: R2StorageBackend, monkeypatch) -> None:
    monkeypatch.setattr(resume_routes, "get_storage_backend", lambda: backend)


def only_key(fake: FakeS3Client) -> str:
    assert len(fake.objects) == 1
    return next(iter(fake.objects))


class TestLocalStorageBackend:
    def test_stage_commit_download_and_delete(self, tmp_path):
        backend = LocalStorageBackend(tmp_path)
        staged = backend.stage_upload(
            io.BytesIO(b"Jane Doe\nPython Engineer"), "resumes/local.txt", 1024, "text/plain"
        )
        backend.commit(staged, "resumes/local.txt")

        assert not staged.path.exists()
        assert backend.exists("resumes/local.txt")
        with backend.temp_object("resumes/local.txt") as path:
            assert path.read_bytes() == b"Jane Doe\nPython Engineer"
        assert b"".join(backend.iter_download("resumes/local.txt")) == b"Jane Doe\nPython Engineer"

        backend.delete("resumes/local.txt")
        assert not backend.exists("resumes/local.txt")
        with pytest.raises(ObjectNotFoundError):
            backend.download_to_path("resumes/local.txt", tmp_path / "missing.txt")

    def test_temp_files_are_cleaned_on_validation_failure(self, tmp_path):
        backend = LocalStorageBackend(tmp_path)
        with pytest.raises(UploadTooLargeError):
            backend.stage_upload(io.BytesIO(b"x" * 11), "resumes/large.txt", 10, "text/plain")
        with pytest.raises(EmptyUploadError):
            backend.stage_upload(io.BytesIO(b""), "resumes/empty.txt", 10, "text/plain")
        assert list(tmp_path.iterdir()) == []


class TestR2StorageBackend:
    def test_upload_download_and_delete_with_mocked_client(self, tmp_path):
        fake = FakeS3Client()
        backend = r2_backend(tmp_path, fake)

        staged = backend.stage_upload(
            io.BytesIO(b"Private resume bytes"), "resumes/remote.txt", 1024, "text/plain"
        )
        backend.commit(staged, "resumes/remote.txt")
        staged.cleanup()

        assert fake.objects["resumes/remote.txt"] == b"Private resume bytes"
        assert b"".join(backend.iter_download("resumes/remote.txt")) == b"Private resume bytes"
        with backend.temp_object("resumes/remote.txt") as path:
            assert path.read_bytes() == b"Private resume bytes"

        backend.delete("resumes/remote.txt")
        assert backend.exists("resumes/remote.txt") is False
        with pytest.raises(ObjectNotFoundError):
            backend.download_to_path("resumes/remote.txt", tmp_path / "missing.txt")

    def test_write_failure_does_not_persist_object(self, tmp_path):
        fake = FakeS3Client()
        fake.fail_put = True
        backend = r2_backend(tmp_path, fake)
        staged = backend.stage_upload(io.BytesIO(b"payload"), "resumes/fail.txt", 1024, "text/plain")

        with pytest.raises(StorageError):
            backend.commit(staged, "resumes/fail.txt")
        staged.cleanup()

        assert fake.objects == {}
        assert list(tmp_path.iterdir()) == []

    def test_delete_failure_is_reported(self, tmp_path):
        fake = FakeS3Client()
        backend = r2_backend(tmp_path, fake)
        staged = backend.stage_upload(io.BytesIO(b"payload"), "resumes/fail.txt", 1024, "text/plain")
        backend.commit(staged, "resumes/fail.txt")
        fake.fail_delete = True

        with pytest.raises(StorageError):
            backend.delete("resumes/fail.txt")
        assert "resumes/fail.txt" in fake.objects


class TestResumeKeyValidation:
    @pytest.mark.parametrize(
        "key",
        [
            "resumes",
            "resumes/",
            "/resumes/valid.txt",
            "C:/resumes/valid.txt",
            "resumes/../outside.txt",
            "resumes/sub/valid.txt",
            "resumes\\valid.txt",
            "resumes/..",
            "resumes/.hidden.txt",
            "resumes/invalid.exe",
            "resumes/invalid name.txt",
        ],
    )
    def test_invalid_keys_are_rejected_by_all_operations(self, tmp_path, key):
        source = tmp_path / "source.txt"
        source.write_text("payload", encoding="utf-8")
        backends = [LocalStorageBackend(tmp_path), r2_backend(tmp_path, FakeS3Client())]

        for backend in backends:
            with pytest.raises(StorageError):
                backend.exists(key)
            with pytest.raises(StorageError):
                b"".join(backend.iter_download(key))
            with pytest.raises(StorageError):
                backend.download_to_path(key, tmp_path / "download.txt")
            with pytest.raises(StorageError):
                backend.delete(key)
            with pytest.raises(StorageError):
                backend.restore(key, source, "text/plain")
            with pytest.raises(StorageError):
                backend.stage_upload(io.BytesIO(b"payload"), key, 1024, "text/plain")
            with pytest.raises(StorageError), backend.temp_object(key):
                pass

        assert source.read_text(encoding="utf-8") == "payload"

    def test_uuid_key_is_accepted(self, tmp_path):
        key = "resumes/0123456789abcdef0123456789abcdef.txt"
        backend = LocalStorageBackend(tmp_path)
        staged = backend.stage_upload(io.BytesIO(b"resume text"), key, 1024, "text/plain")
        backend.commit(staged, key)
        assert backend.exists(key)
        assert b"".join(backend.iter_download(key)) == b"resume text"


class TestR2ResumeRoutes:
    def test_upload_download_and_delete_use_private_storage(self, client, tmp_path, monkeypatch):
        fake = FakeS3Client()
        use_r2(client, r2_backend(tmp_path, fake), monkeypatch)

        _, headers = register(client, "r2-route@example.com")
        uploaded = upload_resume(client, headers)
        assert uploaded["status"] == "parsed"

        key = only_key(fake)
        assert key.startswith("resumes/")

        downloaded = client.get(f"{API}/resumes/{uploaded['id']}/download", headers=headers)
        assert downloaded.status_code == 200
        assert downloaded.text == SAMPLE_RESUME
        assert "attachment" in downloaded.headers["content-disposition"]

        deleted = client.delete(f"{API}/resumes/{uploaded['id']}", headers=headers)
        assert deleted.status_code == 200
        assert fake.objects == {}

    def test_unauthorized_access_cannot_download_or_delete(self, client, tmp_path, monkeypatch):
        fake = FakeS3Client()
        use_r2(client, r2_backend(tmp_path, fake), monkeypatch)

        _, owner_headers = register(client, "r2-owner@example.com")
        owner_resume = upload_resume(client, owner_headers)
        _, other_headers = register(client, "r2-other@example.com")

        blocked = client.get(
            f"{API}/resumes/{owner_resume['id']}/download", headers=other_headers
        )
        assert blocked.status_code == 403
        blocked_delete = client.delete(
            f"{API}/resumes/{owner_resume['id']}", headers=other_headers
        )
        assert blocked_delete.status_code == 403
        assert len(fake.objects) == 1

    def test_missing_object_returns_not_found(self, client, tmp_path, monkeypatch):
        fake = FakeS3Client()
        use_r2(client, r2_backend(tmp_path, fake), monkeypatch)

        _, headers = register(client, "r2-missing@example.com")
        resume = upload_resume(client, headers)
        fake.objects.clear()

        assert client.get(f"{API}/resumes/{resume['id']}/download", headers=headers).status_code == 404
        assert client.post(f"{API}/resumes/{resume['id']}/parse", headers=headers).status_code == 404

    def test_database_failure_restores_object(self, client, tmp_path, monkeypatch):
        fake = FakeS3Client()
        use_r2(client, r2_backend(tmp_path, fake), monkeypatch)

        _, headers = register(client, "r2-db-fail@example.com")
        resume = upload_resume(client, headers)
        key = only_key(fake)

        def fail_commit(self):
            raise RuntimeError("forced database failure")

        monkeypatch.setattr(Session, "commit", fail_commit)
        with pytest.raises(RuntimeError, match="forced database failure"):
            client.delete(f"{API}/resumes/{resume['id']}", headers=headers)

        assert fake.objects[key] == SAMPLE_RESUME.encode("utf-8")
        with SessionLocal() as db:
            assert db.get(Resume, resume["id"]) is not None

    def test_restore_failure_reports_integrity_error(self, client, tmp_path, monkeypatch):
        fake = FakeS3Client()
        use_r2(client, r2_backend(tmp_path, fake), monkeypatch)

        _, headers = register(client, "r2-restore-fail@example.com")
        resume = upload_resume(client, headers)
        fake.fail_put = True

        def fail_commit(self):
            raise RuntimeError("forced database failure")

        monkeypatch.setattr(Session, "commit", fail_commit)
        with pytest.raises(StorageConsistencyError):
            client.delete(f"{API}/resumes/{resume['id']}", headers=headers)

    def test_storage_failure_leaves_no_database_record(self, client, tmp_path, monkeypatch):
        fake = FakeS3Client()
        backend = r2_backend(tmp_path, fake)
        use_r2(client, backend, monkeypatch)

        _, headers = register(client, "r2-storage-fail@example.com")
        fake.fail_put = True
        with pytest.raises(StorageError):
            upload_resume(client, headers)

        fake.fail_put = False
        listing = client.get(f"{API}/resumes", headers=headers)
        assert listing.status_code == 200
        assert listing.json() == []
        assert fake.objects == {}


class TestUploadLimits:
    def test_size_limit_is_enforced_without_persisting_object(self, client, monkeypatch):
        monkeypatch.setattr(settings, "max_upload_mb", 1)
        _, headers = register(client, "upload-limit@example.com")

        response = client.post(
            f"{API}/resumes",
            files={"file": ("large.txt", b"x" * (1024 * 1024 + 1), "text/plain")},
            headers=headers,
        )
        assert response.status_code == 422
        assert "exceeds" in response.json()["detail"].lower()
        assert client.get(f"{API}/resumes", headers=headers).json() == []

    def test_upload_validation_errors_do_not_persist(self, client):
        _, headers = register(client, "upload-invalid-r2@example.com")
        bad = client.post(
            f"{API}/resumes",
            files={"file": ("payload.exe", b"MZ...", "application/octet-stream")},
            headers=headers,
        )
        assert bad.status_code == 422
        assert client.get(f"{API}/resumes", headers=headers).json() == []
