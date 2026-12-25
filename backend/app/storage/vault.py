"""Encrypted storage for repository files, which can contain real keys."""

import hashlib
import os
from pathlib import Path

from cryptography.fernet import Fernet, InvalidToken

from app.core.config import PROJECT, setting


class StorageError(Exception):
    """The message is written for the person running NETRA."""


class FileVault:
    """Keeps each file encrypted, named by a hash of its contents, so equal files are stored once."""

    def __init__(self, key: str, folder: Path) -> None:
        try:
            self._cipher = Fernet(key.encode())
        except ValueError:
            raise StorageError(
                "NETRA_STORAGE_KEY is missing or not valid. Create one with: python -m app.cli new-key"
            ) from None
        self._key = key.encode()
        self._folder = folder

    @classmethod
    def from_settings(cls) -> "FileVault":
        folder = setting("NETRA_STORAGE_DIR")
        return cls(setting("NETRA_STORAGE_KEY"), Path(folder) if folder else PROJECT / "storage")

    def encrypt(self, text: str) -> str:
        return self._cipher.encrypt(text.encode()).decode()

    def decrypt(self, token: str) -> str:
        try:
            return self._cipher.decrypt(token.encode()).decode()
        except InvalidToken:
            raise StorageError(
                "Stored files could not be opened. NETRA_STORAGE_KEY is not the one they were saved with."
            ) from None

    def put(self, text: str) -> str:
        # Keyed, so the name does not reveal whether a known file is stored.
        name = hashlib.blake2b(text.encode(), key=self._key[:64], digest_size=32).hexdigest()
        path = self._folder / name[:2] / name
        if not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            part = path.with_suffix(f".{os.getpid()}.part")
            part.write_text(self.encrypt(text), encoding="ascii")
            part.replace(path)
        return name

    def get(self, name: str) -> str:
        try:
            return self.decrypt((self._folder / name[:2] / name).read_text(encoding="ascii"))
        except FileNotFoundError:
            raise StorageError("A stored file is missing. Check NETRA_STORAGE_DIR.") from None
