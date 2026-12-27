"""Serve only the unchanged single HTML file, on an ephemeral loopback port."""
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from shutil import copyfileobj
from threading import Thread


@contextmanager
def single_file(path):
    class FileOnly(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path != '/':
                self.send_error(404)
                return
            with path.open('rb') as source:
                self.send_response(200)
                self.send_header('Content-Type', 'text/html; charset=utf-8')
                self.send_header('Content-Length', str(path.stat().st_size))
                self.end_headers()
                copyfileobj(source, self.wfile)

        def log_message(self, *_):
            pass

    with ThreadingHTTPServer(('127.0.0.1', 0), FileOnly) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f'http://127.0.0.1:{server.server_port}/'
        finally:
            server.shutdown()
            thread.join()
