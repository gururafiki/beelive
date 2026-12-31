"""BeeLive data pipeline.

  uv run beelive data              download and process all sources, except noise and commute
  uv run beelive data census …     only these sources
  uv run beelive build             write dist/, the files the app loads
  uv run beelive preview           look at the result on a map in the browser

Noise and commute need extra tools and rarely change:

  uv run --group noise beelive data noise
  uv run --group commute beelive data commute
"""

import importlib
import json
import sys
import time
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from pipeline.build import build
from pipeline.common import DIST, ROOT, TABLES, db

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
            preview()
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


def preview(port: int = 8000):
    if not DIST.exists():
        build()
    server = Server(("localhost", port), partial(SimpleHTTPRequestHandler, directory=ROOT))
    url = f"http://localhost:{port}/tools/preview.html"
    print(f"{url} (stop with Ctrl+C)")
    webbrowser.open(url)
    server.serve_forever()
