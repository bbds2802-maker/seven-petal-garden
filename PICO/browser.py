"""USB-only fallback for the same WebXR build. No directory or LAN access."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import subprocess
import sys
from zipfile import ZipFile

adb, apk = sys.argv[1:]
with ZipFile(apk) as archive:
    page = archive.read('assets/index.html')

class Game(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path != '/':
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(page)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(page)

def device(*args):
    return subprocess.check_output([adb, '-d', *args], text=True).strip()

with ThreadingHTTPServer(('127.0.0.1', 0), Game) as server:
    port = int(device('reverse', 'tcp:0', 'tcp:' + str(server.server_port)))
    url = 'http://127.0.0.1:%d/' % port
    try:
        print('在 PICO 浏览器打开', url, '。请保持 USB 连接，按 Control+C 结束。', flush=True)
        subprocess.run([adb, '-d', 'shell', 'am', 'start', '-a','android.intent.action.VIEW', '-d', url])
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        subprocess.run([adb, '-d', 'reverse', '--remove', 'tcp:' + str(port)])
