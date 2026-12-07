from http.server import SimpleHTTPRequestHandler, HTTPServer
from pathlib import Path
class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.startswith('/employer/'):
            self.path='/index.html'
        return super().do_GET()
HTTPServer(('127.0.0.1',8768), lambda *args,**kwargs: Handler(*args,directory=str(Path('tmp/talent-preview').resolve()),**kwargs)).serve_forever()
