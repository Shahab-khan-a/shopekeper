import http.server, functools, os
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cross-Origin-Opener-Policy', 'same-origin')
        self.send_header('Cross-Origin-Embedder-Policy', 'require-corp')
        self.send_header('Cross-Origin-Resource-Policy', 'same-origin')
        super().end_headers()
    def guess_type(self, path):
        if path.endswith('.wasm'):
            return 'application/wasm'
        return super().guess_type(path)
    def log_message(self, fmt, *args):
        pass
os.chdir(os.path.expanduser('~/workspace/shopkeeper-app/dist'))
http.server.ThreadingHTTPServer(('127.0.0.1', 8082), H).serve_forever()
