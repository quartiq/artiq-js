import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
from io import BytesIO
from urllib.parse import urlsplit
import sys
from update import update


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, connection, **kwargs):
        self.connection_config = connection
        super().__init__(*args, **kwargs)

    def send_head(self):
        path = urlsplit(self.path).path

        if path == "/config.json":
            body = json.dumps(self.connection_config).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            return BytesIO(body)

        if not Path(path).suffix:
            self.path = "/index.html"

        return super().send_head()


def main(directory=None, version="development"):
    parser = argparse.ArgumentParser(description="Serve ARTIQ web")
    parser.add_argument("--version", action="version", version=version)
    parser.add_argument(
        "-U",
        "--update",
        action="store_true",
        help="Update this executable to the latest stable release and exit",
    )
    parser.add_argument(
        "--master",
        help="ARTIQ master hostname or IP address as reached by the proxy (default: localhost)",
    )
    parser.add_argument(
        "--proxy",
        help="WebSocket proxy URL as reached by your browser (default: ws://<master>:1071)",
    )
    parser.add_argument("--bind", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8080)
    args = parser.parse_args()

    if args.update:
        try:
            update(sys.argv[0], version)
        except (OSError, ValueError) as error:
            parser.exit(1, f"Update failed: {error}\n")
        return

    if directory is None:
        directory = Path(__file__).resolve().parent / "dist"
    if not (directory / "index.html").is_file():
        parser.error("Frontend files are missing. Please reinstall ARTIQ web.")

    params = {}
    if args.master:
        params["master"] = args.master
    if args.proxy:
        params["proxy"] = args.proxy

    handler = partial(Handler, directory=str(directory), connection=params)
    with ThreadingHTTPServer((args.bind, args.port), handler) as server:
        host = "localhost" if args.bind == "0.0.0.0" else args.bind
        if ":" in host:
            host = f"[{host}]"
        print(f"ARTIQ web: http://{host}:{args.port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
