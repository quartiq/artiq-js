import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlencode, urlsplit


class Handler(SimpleHTTPRequestHandler):
    def send_head(self):
        path = urlsplit(self.path).path
        if not Path(path).suffix:
            self.path = "/index.html"
        return super().send_head()


def main():
    parser = argparse.ArgumentParser(description="Serve ARTIQ web")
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

    directory = Path(__file__).resolve().parent / "dist"
    if not (directory / "index.html").is_file():
        parser.error("Frontend files are missing. Please reinstall ARTIQ web.")

    params = {}
    if args.master:
        params["master"] = args.master
    if args.proxy:
        params["proxy"] = args.proxy

    query = f"?{urlencode(params)}" if params else ""

    handler = partial(Handler, directory=str(directory))
    with ThreadingHTTPServer((args.bind, args.port), handler) as server:
        host = "localhost" if args.bind == "0.0.0.0" else args.bind
        if ":" in host:
            host = f"[{host}]"
        print(
            f"ARTIQ web: http://{host}:{args.port}/{query}",
            flush=True,
        )
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
