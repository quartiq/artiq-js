import json
import stat
import unittest
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from zipfile import ZipFile

from update import RELEASE_URL, update


def archive(version):
    output = BytesIO()
    with ZipFile(output, "w") as file:
        file.writestr("__main__.py", f"print({version!r})")
    return output.getvalue()


class UpdateTests(unittest.TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.directory = Path(temporary.name)
        self.executable = self.directory / "artiq-web"
        self.original = archive("0.1.0")
        self.replacement = archive("0.2.0")
        self.executable.write_bytes(self.original)
        self.executable.chmod(0o755)

        self.release = {
            "tag_name": "v0.2.0",
            "assets": [
                {"name": "artiq-web", "browser_download_url": "executable"},
                {"name": "artiq-web.sha256", "browser_download_url": "checksum"},
            ],
        }

    def responses(self):
        return {
            RELEASE_URL: json.dumps(self.release).encode(),
            "executable": self.replacement,
            "checksum": (
                f"{sha256(self.replacement).hexdigest()}  artiq-web\n"
            ).encode(),
        }

    def assert_unchanged(self):
        self.assertEqual(self.executable.read_bytes(), self.original)
        self.assertEqual(list(self.directory.iterdir()), [self.executable])

    def test_updates_and_preserves_permissions(self):
        with patch("update.download", side_effect=self.responses().__getitem__):
            update(self.executable, "0.1.0")

        self.assertEqual(self.executable.read_bytes(), self.replacement)
        self.assertEqual(stat.S_IMODE(self.executable.stat().st_mode), 0o755)
        self.assertEqual(list(self.directory.iterdir()), [self.executable])

    def test_skips_equal_or_older_releases(self):
        for tag in ("v0.1.0", "v0.0.9"):
            with self.subTest(tag=tag):
                self.release["tag_name"] = tag
                with patch(
                    "update.download", side_effect=self.responses().__getitem__
                ) as download:
                    update(self.executable, "0.1.0")

                download.assert_called_once_with(RELEASE_URL)
                self.assert_unchanged()

    def test_rejects_checksum_mismatch(self):
        responses = self.responses()
        responses["executable"] += b"corrupted"

        with patch("update.download", side_effect=responses.__getitem__):
            with self.assertRaisesRegex(ValueError, "checksum mismatch"):
                update(self.executable, "0.1.0")

        self.assert_unchanged()

    def test_rejects_invalid_archive_and_cleans_up(self):
        self.replacement = b"not an archive"

        with patch("update.download", side_effect=self.responses().__getitem__):
            with self.assertRaisesRegex(ValueError, "not an executable archive"):
                update(self.executable, "0.1.0")

        self.assert_unchanged()

    def test_download_failure_preserves_installation(self):
        responses = self.responses()

        def download(url):
            if url == "executable":
                raise OSError("Connection lost")
            return responses[url]

        with patch("update.download", side_effect=download):
            with self.assertRaises(OSError):
                update(self.executable, "0.1.0")

        self.assert_unchanged()

    def test_replacement_failure_cleans_up(self):
        with (
            patch("update.download", side_effect=self.responses().__getitem__),
            patch.object(Path, "replace", side_effect=PermissionError),
        ):
            with self.assertRaises(PermissionError):
                update(self.executable, "0.1.0")

        self.assert_unchanged()
