from http.server import SimpleHTTPRequestHandler, HTTPServer
from pathlib import Path
class Handler(SimpleHTTPRequestHandler):
 def do_GET(self):
  if self.path.startswith('/employer/') or self.path=='/': self.path='/index.html'
  return super().do_GET()
HTTPServer(('127.0.0.1',8769),lambda *args,**kwargs:Handler(*args,directory=str(Path('tmp/workspace-preview').resolve()),**kwargs)).serve_forever()
