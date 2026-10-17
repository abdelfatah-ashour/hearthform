"""Local static server for Hearthform (stdlib only, no build step).

Same as `python3 -m http.server 3303 --bind 127.0.0.1`, but with a larger
listen backlog: the stock server queues only 5 connections, so a browser
opening many parallel requests (or several test browsers) gets resets.
"""

import functools
import http.server
import os

PORT = int(os.environ.get("PORT", "3303"))
ROOT = os.path.dirname(os.path.abspath(__file__))


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128


handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)

if __name__ == "__main__":
    with Server(("127.0.0.1", PORT), handler) as httpd:
        print(f"Serving Hearthform at http://127.0.0.1:{PORT}/")
        httpd.serve_forever()
