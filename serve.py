"""
Local development server for the T.H Clean Pro site.

Two things the stock `python -m http.server` gets wrong for this site:

1. It lets Chrome cache index.html, so edits look like they never happened
   no matter how many times you refresh.
2. It does not support HTTP Range requests. Video seeking REQUIRES them —
   without Range support the scroll-controlled hero video cannot scrub at
   all, because the browser can never jump to an arbitrary point in the file.

This server fixes both. Run it from this folder:

    python serve.py

Then open http://localhost:8734
"""

import http.server
import os
import re

PORT = 8734

RANGE_RE = re.compile(r"bytes=(\d*)-(\d*)")


class DevHandler(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".mp4": "video/mp4",
        ".gif": "image/gif",
        ".svg": "image/svg+xml",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        self.send_header("Accept-Ranges", "bytes")
        super().end_headers()

    def do_GET(self):
        rng = self.headers.get("Range")
        if not rng:
            return super().do_GET()

        path = self.translate_path(self.path)
        if not os.path.isfile(path):
            return super().do_GET()

        m = RANGE_RE.match(rng.strip())
        if not m:
            return super().do_GET()

        size = os.path.getsize(path)
        start_s, end_s = m.group(1), m.group(2)

        if start_s == "":                      # suffix form: bytes=-500
            length = int(end_s or 0)
            start = max(0, size - length)
            end = size - 1
        else:
            start = int(start_s)
            end = int(end_s) if end_s else size - 1

        if start >= size:
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{size}")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return

        end = min(end, size - 1)
        length = end - start + 1

        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(path))
        self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.send_header("Content-Length", str(length))
        self.end_headers()

        with open(path, "rb") as f:
            f.seek(start)
            remaining = length
            while remaining > 0:
                chunk = f.read(min(64 * 1024, remaining))
                if not chunk:
                    break
                try:
                    self.wfile.write(chunk)
                except (BrokenPipeError, ConnectionResetError):
                    return                      # browser moved on; not an error
                remaining -= len(chunk)

    def log_message(self, fmt, *args):
        pass                                    # keep the console quiet


if __name__ == "__main__":
    # Threading matters: a single-threaded server stalls the whole site
    # while one big file (the hero video) is still streaming.
    http.server.ThreadingHTTPServer.allow_reuse_address = True
    with http.server.ThreadingHTTPServer(("", PORT), DevHandler) as httpd:
        print(f"Serving on http://localhost:{PORT}")
        print("  caching:  disabled")
        print("  ranges:   enabled (required for scroll-driven video)")
        httpd.serve_forever()
