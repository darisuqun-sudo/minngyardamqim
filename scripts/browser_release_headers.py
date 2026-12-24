"""Serve the actual configured Vercel security headers in browser fixtures."""
import http.server,json
from pathlib import Path
from urllib.parse import urlsplit
rules=json.loads((Path(__file__).resolve().parents[1]/'vercel.json').read_text())['headers']
general={h['key']:h['value'] for rule in rules if rule['source']=='/(.*)' for h in rule['headers']}
admin={h['key']:h['value'] for rule in rules if rule['source']=='/yusuf' for h in rule['headers']}
class ReleaseHeaderHandler(http.server.SimpleHTTPRequestHandler):
 def parse_request(self):
  ok=super().parse_request()
  if ok:self.original_path=urlsplit(self.path).path
  return ok
 def end_headers(self):
  headers={**general,**(admin if getattr(self,'original_path','')=='/yusuf' else {})}
  for name,value in headers.items():self.send_header(name,value)
  super().end_headers()
