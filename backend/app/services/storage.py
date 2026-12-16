"""Private resume storage backends.

All operations in this module are synchronous. Resume routes are declared with
``def`` so FastAPI executes them in a worker thread, keeping boto3 off the event
loop.
"""

from __future__ import annotations

import logging
import os
import re
import shutil
import tempfile
from abc import ABC, abstractmethod
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from pathlib import Path
from typing import BinaryIO

from app.core.config import Settings, settings

logger = logging.getLogger("careersphere.storage")

READ_CHUNK_BYTES = 1024 * 1024
RESUME_KEY_PREFIX = "resumes/"
RESUME_FILENAME_PATTERN = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,254}")
ALLOWED_RESUME_SUFFIXES = frozenset({".pdf", ".docx", ".txt", ".md"})


def validate_resume_key(key: str) -> str:
    """Validate a private resume object key before any storage operation."""
    if not isinstance(key, str) or not key.startswith(RESUME_KEY_PREFIX):
        raise StorageError("Invalid resume storage key")
    filename = key[len(RESUME_KEY_PREFIX) :]
    if (
        not filename
        or filename.startswith(".")
        or ".." in filename
        or Path(filename).name != filename
        or Path(filename).suffix.lower() not in ALLOWED_RESUME_SUFFIXES
        or RESUME_FILENAME_PATTERN.fullmatch(filename) is None
    ):
        raise StorageError("Invalid resume storage key")
    return key


class StorageError(RuntimeError):
    """Base error for storage operations."""


class StorageConfigurationError(StorageError):
    """Raised when storage settings are incomplete."""


class ObjectNotFoundError(StorageError):
    """Raised when a resume object does not exist."""


class UploadTooLargeError(StorageError):
    """Raised when an upload exceeds the configured limit."""


class EmptyUploadError(StorageError):
    """Raised when an upload contains no bytes."""


class StorageConsistencyError(StorageError):
    """Raised when a compensating storage action fails and state may diverge."""


@dataclass
class StagedUpload:
    """A streamed upload staged in a temporary local file."""

    key: str
    path: Path
    size: int
    content_type: str
    _owns_path: bool = True

    def detach(self) -> None:
        """Mark the staged file as moved so cleanup will not remove it."""
        self._owns_path = False

    def cleanup(self) -> None:
        """Remove the staged file if it is still owned by this upload."""
        if not self._owns_path:
            return
        try:
            self.path.unlink(missing_ok=True)
        except OSError:
            logger.exception("Failed to remove a temporary resume upload")
        self._owns_path = False


class StorageBackend(ABC):
    """Synchronous storage interface used by the resume routes."""

    @abstractmethod
    def stage_upload(
        self,
        file_obj: BinaryIO,
        key: str,
        max_bytes: int,
        content_type: str,
    ) -> StagedUpload:
        """Stream an upload into a temporary file without loading it all into memory."""

    @abstractmethod
    def commit(self, staged: StagedUpload, key: str) -> None:
        """Persist a staged upload to its final storage location."""

    @abstractmethod
    def iter_download(self, key: str) -> Iterator[bytes]:
        """Return a chunk iterator for a private object."""

    @abstractmethod
    def download_to_path(self, key: str, destination: Path) -> None:
        """Stream a private object to a local path."""

    @abstractmethod
    def delete(self, key: str) -> None:
        """Delete a private object."""

    @abstractmethod
    def restore(self, key: str, source: Path, content_type: str | None = None) -> None:
        """Restore a previously staged object after a failed database change."""

    @abstractmethod
    def exists(self, key: str) -> bool:
        """Return whether an object exists."""

    @contextmanager
    def temp_object(self, key: str, suffix: str | None = None) -> Iterator[Path]:
        """Yield a temporary local copy of an object and always remove it."""
        validate_resume_key(key)
        self.base_dir.mkdir(parents=True, exist_ok=True)
        descriptor, name = tempfile.mkstemp(
            prefix="resume-", suffix=suffix or Path(key).suffix, dir=self.base_dir
        )
        os.close(descriptor)
        path = Path(name)
        try:
            self.download_to_path(key, path)
            yield path
        finally:
            try:
                path.unlink(missing_ok=True)
            except OSError:
                logger.exception("Failed to remove a temporary resume file")

    base_dir: Path


class _StreamingStorageBackend(StorageBackend):
    """Shared staging and temporary-file behavior for local and R2 storage."""

    def __init__(self, base_dir: Path) -> None:
        self.base_dir = base_dir

    def stage_upload(
        self,
        file_obj: BinaryIO,
        key: str,
        max_bytes: int,
        content_type: str,
    ) -> StagedUpload:
        validate_resume_key(key)
        self.base_dir.mkdir(parents=True, exist_ok=True)
        descriptor, name = tempfile.mkstemp(
            prefix="upload-", suffix=Path(key).suffix, dir=self.base_dir
        )
        os.close(descriptor)
        path = Path(name)
        staged = StagedUpload(key=key, path=path, size=0, content_type=content_type)
        try:
            with path.open("wb") as output:
                while True:
                    chunk = file_obj.read(READ_CHUNK_BYTES)
                    if not chunk:
                        break
                    staged.size += len(chunk)
                    if staged.size > max_bytes:
                        limit_mb = max_bytes // (1024 * 1024)
                        raise UploadTooLargeError(f"File exceeds the {limit_mb} MB limit")
                    output.write(chunk)
            if staged.size == 0:
                raise EmptyUploadError("The uploaded file is empty")
            return staged
        except Exception:
            staged.cleanup()
            raise

    def _safe_path(self, key: str) -> Path:
        validate_resume_key(key)
        base = self.base_dir.resolve()
        path = (base / key).resolve()
        if path != base and base not in path.parents:
            raise StorageError("Invalid resume storage key")
        return path


class LocalStorageBackend(_StreamingStorageBackend):
    """Existing local-disk behavior, kept as the default."""

    def commit(self, staged: StagedUpload, key: str) -> None:
        destination = self._safe_path(key)
        destination.parent.mkdir(parents=True, exist_ok=True)
        os.replace(staged.path, destination)
        staged.detach()

    def iter_download(self, key: str) -> Iterator[bytes]:
        path = self._safe_path(key)
        if not path.exists():
            raise ObjectNotFoundError("Resume file is missing")
        with path.open("rb") as handle:
            while True:
                chunk = handle.read(READ_CHUNK_BYTES)
                if not chunk:
                    break
                yield chunk

    def download_to_path(self, key: str, destination: Path) -> None:
        path = self._safe_path(key)
        if not path.exists():
            raise ObjectNotFoundError("Resume file is missing")
        with path.open("rb") as source, destination.open("wb") as target:
            shutil.copyfileobj(source, target, READ_CHUNK_BYTES)

    def delete(self, key: str) -> None:
        path = self._safe_path(key)
        if not path.exists():
            raise ObjectNotFoundError("Resume file is missing")
        path.unlink()

    def restore(self, key: str, source: Path, content_type: str | None = None) -> None:
        destination = self._safe_path(key)
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, destination)

    def exists(self, key: str) -> bool:
        return self._safe_path(key).exists()


class R2StorageBackend(_StreamingStorageBackend):
    """Private Cloudflare R2 storage through an S3-compatible client."""

    def __init__(self, config: Settings, client: object | None = None) -> None:
        super().__init__(config.upload_path)
        self.bucket = config.r2_bucket
        if not self.bucket:
            raise StorageConfigurationError("R2_BUCKET is required for R2 storage")
        if not config.r2_access_key_id or not config.r2_secret_access_key:
            raise StorageConfigurationError("R2 credentials are required for R2 storage")

        endpoint = config.r2_endpoint_url
        if not endpoint:
            if not config.r2_account_id:
                raise StorageConfigurationError("R2_ACCOUNT_ID is required for R2 storage")
            endpoint = f"https://{config.r2_account_id}.r2.cloudflarestorage.com"

        if client is not None:
            self.client = client
            return

        try:
            import boto3
            from botocore.config import Config
        except ImportError as exc:  # pragma: no cover - exercised only in deployment
            raise StorageConfigurationError("boto3 is required for R2 storage") from exc

        self.client = boto3.client(
            "s3",
            endpoint_url=endpoint,
            region_name="auto",
            aws_access_key_id=config.r2_access_key_id,
            aws_secret_access_key=config.r2_secret_access_key,
            config=Config(signature_version="s3v4"),
        )

    @staticmethod
    def _is_not_found(exc: Exception) -> bool:
        response = getattr(exc, "response", None) or {}
        error = response.get("Error", {}) if isinstance(response, dict) else {}
        code = str(error.get("Code", "")).upper()
        metadata = response.get("ResponseMetadata", {}) if isinstance(response, dict) else {}
        status = metadata.get("HTTPStatusCode")
        return code in {"404", "NOSUCHKEY", "NO SUCH KEY", "NOTFOUND"} or status == 404

    def _get_body(self, key: str) -> BinaryIO:
        validate_resume_key(key)
        try:
            response = self.client.get_object(Bucket=self.bucket, Key=key)
            return response["Body"]
        except Exception as exc:
            if self._is_not_found(exc):
                raise ObjectNotFoundError("Resume object is missing") from exc
            raise StorageError("Object storage read failed") from exc

    def _put_file(self, key: str, source: Path, content_type: str | None) -> None:
        validate_resume_key(key)
        try:
            with source.open("rb") as handle:
                extra = {"ContentType": content_type} if content_type else {}
                self.client.upload_fileobj(
                    handle,
                    Bucket=self.bucket,
                    Key=key,
                    ExtraArgs=extra,
                )
        except Exception as exc:
            raise StorageError("Object storage write failed") from exc

    def commit(self, staged: StagedUpload, key: str) -> None:
        self._put_file(key, staged.path, staged.content_type)

    def iter_download(self, key: str) -> Iterator[bytes]:
        if not self.exists(key):
            raise ObjectNotFoundError("Resume object is missing")
        body = self._get_body(key)

        def stream() -> Iterator[bytes]:
            try:
                while True:
                    chunk = body.read(READ_CHUNK_BYTES)
                    if not chunk:
                        break
                    yield chunk
            finally:
                close = getattr(body, "close", None)
                if close is not None:
                    close()

        return stream()

    def download_to_path(self, key: str, destination: Path) -> None:
        body = self._get_body(key)
        try:
            with destination.open("wb") as target:
                while True:
                    chunk = body.read(READ_CHUNK_BYTES)
                    if not chunk:
                        break
                    target.write(chunk)
        finally:
            close = getattr(body, "close", None)
            if close is not None:
                close()

    def delete(self, key: str) -> None:
        validate_resume_key(key)
        try:
            self.client.head_object(Bucket=self.bucket, Key=key)
        except Exception as exc:
            if self._is_not_found(exc):
                raise ObjectNotFoundError("Resume object is missing") from exc
            raise StorageError("Object storage lookup failed") from exc
        try:
            self.client.delete_object(Bucket=self.bucket, Key=key)
        except Exception as exc:
            raise StorageError("Object storage delete failed") from exc

    def restore(self, key: str, source: Path, content_type: str | None = None) -> None:
        self._put_file(key, source, content_type)

    def exists(self, key: str) -> bool:
        validate_resume_key(key)
        try:
            self.client.head_object(Bucket=self.bucket, Key=key)
            return True
        except Exception as exc:
            if self._is_not_found(exc):
                return False
            raise StorageError("Object storage lookup failed") from exc


def build_storage_backend(config: Settings | None = None, client: object | None = None) -> StorageBackend:
    """Create the configured storage backend. Local storage is the default."""
    config = config or settings
    if config.storage_backend == "r2":
        return R2StorageBackend(config, client=client)
    return LocalStorageBackend(config.upload_path)
