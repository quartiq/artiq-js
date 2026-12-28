import json
import stat
from hashlib import sha256
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.request import Request, urlopen
from zipfile import is_zipfile


RELEASE_URL = "https://api.github.com/repos/quartiq/artiq-js/releases/latest"


def download(url):
    request = Request(url, headers={"User-Agent": "artiq-web-updater"})
    with urlopen(request, timeout=60) as response:
        return response.read()


def update(executable, version):
    executable = Path(executable).resolve()
    if not is_zipfile(executable):
        raise ValueError("Self-update is only available in the packaged executable.")

    print("Checking for updates…", flush=True)
    release = json.loads(download(RELEASE_URL))
    latest = release["tag_name"].removeprefix("v")

    if tuple(map(int, latest.split("."))) <= tuple(map(int, version.split("."))):
        print(f"ARTIQ web {version} is up to date.")
        return

    assets = {
        asset["name"]: asset["browser_download_url"]
        for asset in release["assets"]
    }
    if not {"artiq-web", "artiq-web.sha256"} <= assets.keys():
        raise ValueError("The latest release does not contain the required files.")

    print(f"Downloading ARTIQ web {latest}…", flush=True)
    contents = download(assets["artiq-web"])
    checksum = download(assets["artiq-web.sha256"]).decode("ascii").split()

    if len(checksum) != 2 or checksum[1] != "artiq-web":
        raise ValueError("Invalid release checksum file.")
    if sha256(contents).hexdigest() != checksum[0]:
        raise ValueError("Download checksum mismatch; installation unchanged.")

    temporary = None
    try:
        with NamedTemporaryFile(
            dir=executable.parent,
            prefix=f".{executable.name}-",
            delete=False,
        ) as file:
            temporary = Path(file.name)
            file.write(contents)

        if not is_zipfile(temporary):
            raise ValueError("Downloaded file is not an executable archive.")

        temporary.chmod(stat.S_IMODE(executable.stat().st_mode))
        temporary.replace(executable)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)

    print(f"Updated to ARTIQ web {latest}.")
