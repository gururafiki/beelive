"""BeeLive data pipeline.

  uv run beelive data              download and process all sources, except noise and commute
  uv run beelive data census …     only these sources
  uv run beelive build             write dist/, the files the app loads
  uv run beelive preview           look at the result on a map in the browser
  uv run beelive homes             let the app show homes for sale, only on this computer

Noise and commute need extra tools and rarely change:

  uv run --group noise beelive data noise
  uv run --group commute beelive data commute
"""

import importlib
import json
import re
import sys
import time
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit

from pipeline.build import build
from pipeline.common import DIST, ROOT, TABLES, db
from pipeline.listings import STREETS, NoAnswer, homes_for_sale

# `areas` comes first, because every other source needs it.
SOURCES = ["areas", "census", "homes", "income", "deprivation", "prices", "crime", "schools", "places", "streets", "heritage",
           "council_tax", "rents", "survey", "floods", "plans"]


def main():
    match sys.argv[1:]:
        case ["data", *names]:
            for name in names or SOURCES:
                data(name)
        case ["build"]:
            build()
        case ["preview"]:
            if not DIST.exists():
                build()
            serve("tools/preview.html")
        case ["homes"]:
            serve()
        case _:
            print(__doc__)


def data(name: str):
    print(name, flush=True)
    start = time.time()
    date = importlib.import_module(f"pipeline.sources.{name}").run(db())
    path = TABLES / "dates.json"
    dates = json.loads(path.read_text()) if path.exists() else {}
    path.write_text(json.dumps({**dates, name: date}, indent=2, sort_keys=True) + "\n")
    print(f"  done in {time.time() - start:.0f}s, data from {date}")


class Server(ThreadingHTTPServer):
    request_queue_size = 100  # browsers ask for many files at once. With the usual 5, some of them fail


class Files(SimpleHTTPRequestHandler):
    """The files of the project. And under /homes the homes for sale in a ward, because a web page can't ask for them itself."""

    def do_GET(self):
        address = urlsplit(self.path)
        if address.path != "/homes" or not STREETS.exists():
            return super().do_GET()
        wishes = parse_qs(address.query)
        try:
            bedrooms, low, high = (int(wishes[name][0]) if name in wishes else None for name in ("bedrooms", "price_from", "price_to"))
            status, answer = 200, homes_for_sale(wishes["ward"][0], tuple(wishes.get("type", [])), bedrooms, low, high)
        except (KeyError, ValueError) as problem:
            status, answer = 400, {"problem": repr(problem)}
        except NoAnswer as problem:
            status, answer = 502, {"problem": str(problem)}
        body = json.dumps(answer).encode()
        self.send_response(status)
        # The app runs on another port of this computer. A page from the internet can't read the answer.
        if re.fullmatch(r"http://(localhost|127\.0\.0\.1):\d+", origin := self.headers.get("Origin", "")):
            self.send_header("Access-Control-Allow-Origin", origin)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def serve(page: str | None = None, port: int = 8000):
    server = Server(("localhost", port), partial(Files, directory=ROOT))
    url = f"http://localhost:{port}/{page}"
    print(f"{url if page else 'The app can ask for homes now'} (stop with Ctrl+C)", flush=True)
    if page:
        webbrowser.open(url)
    server.serve_forever()
