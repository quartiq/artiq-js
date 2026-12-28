from pathlib import Path
from shutil import copy2, copytree
from tempfile import TemporaryDirectory
from textwrap import dedent
from zipapp import create_archive


root = Path(__file__).resolve().parent
frontend = root / "dist"
output = root / "build" / "artiq-web"

if not (frontend / "index.html").is_file():
    raise SystemExit("Build the frontend before packaging.")

output.parent.mkdir(exist_ok=True)

with TemporaryDirectory() as temporary:
    staging = Path(temporary)
    copy2(root / "serve.py", staging / "serve.py")
    copytree(frontend, staging / "dist")

    (staging / "__main__.py").write_text(
        dedent("""\
            import sys
            from pathlib import Path
            from tempfile import TemporaryDirectory
            from zipfile import ZipFile

            from serve import main


            with TemporaryDirectory(prefix="artiq-web-") as temporary:
                with ZipFile(sys.argv[0]) as archive:
                    archive.extractall(temporary)
                main(Path(temporary) / "dist")
            """),
        encoding="utf-8",
    )

    create_archive(
        staging,
        target=output,
        interpreter="/usr/bin/env python3",
        compressed=True,
    )

print(output)
