#!/usr/bin/env python3
"""Serve this static site from its own directory using only the Python stdlib."""

import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class StaticSiteHandler(SimpleHTTPRequestHandler):
    """Serve files with explicit browser-friendly types for project data files."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(Path(__file__).resolve().parent), **kwargs)

    def guess_type(self, path):
        suffix = Path(path).suffix.lower()
        explicit_types = {
            ".js": "text/javascript",
            ".mjs": "text/javascript",
            ".json": "application/json",
            ".csv": "text/csv; charset=utf-8",
            ".svg": "image/svg+xml",
            ".css": "text/css",
        }
        return explicit_types.get(suffix, super().guess_type(path))


def main():
    """Parse command-line options and run the local static server."""
    parser = argparse.ArgumentParser(description="Serve the European Hockey Leagues static site.")
    parser.add_argument("port", nargs="?", type=int, default=8000)
    parser.add_argument("--host", default="127.0.0.1")
    args = parser.parse_args()
    server = ThreadingHTTPServer((args.host, args.port), StaticSiteHandler)
    print(f"Serving European Hockey Leagues at http://{args.host}:{args.port}/", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.", flush=True)
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
