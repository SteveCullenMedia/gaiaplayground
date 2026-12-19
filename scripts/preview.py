"""Read-only development preview. Run with Python 3.9+ from an extracted checkout."""
import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from ipaddress import IPv4Address, IPv4Network
from pathlib import Path
import socket
import subprocess
import threading
from urllib.parse import unquote, urlsplit

HERE = Path(__file__).resolve().parent
SITE = (HERE.parent / 'dist').resolve()
PRIVATE = [IPv4Network(n) for n in ('10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16')]


def private(ip):
    try:
        return any(IPv4Address(ip) in net for net in PRIVATE)
    except ValueError:
        return False


def wifi():
    for interface in ('en0', 'en1', 'en2'):
        try:
            addr = subprocess.check_output(['/usr/sbin/ipconfig', 'getifaddr', interface],
                                           text=True, stderr=subprocess.DEVNULL).strip()
            if private(addr):
                return addr
        except OSError:
            break
        except subprocess.CalledProcessError:
            continue
    try:
        return next((ip for ip in socket.gethostbyname_ex(socket.gethostname())[2] if private(ip)), None)
    except OSError:
        return None


class Preview(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript',
                      '.webmanifest': 'application/manifest+json', '.bin': 'application/octet-stream'}

    def translate_path(self, path):
        if urlsplit(path).path == '/test/':
            return str(HERE / 'device-check.html')
        return super().translate_path(path)

    def send_head(self):
        url = urlsplit(self.path)
        file = Path(self.translate_path(self.path))
        if ('..' in unquote(url.path).split('/') or '%00' in url.path
                or (url.path != '/test/' and not file.resolve().is_relative_to(SITE))
                or any((file / name).is_symlink() for name in ('index.html', 'index.htm'))):
            self.send_error(404)
            return
        return super().send_head()

    def list_directory(self, path):
        self.send_error(404)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, *args):
        pass


def server(address, port):
    def handler(*args, **kwargs):
        return Preview(*args, directory=str(SITE), **kwargs)
    return ThreadingHTTPServer((address, port), handler)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--lan', nargs='?', const='auto', metavar='PRIVATE_IP',
                        help='also allow iPad testing on trusted Wi-Fi')
    parser.add_argument('--port', type=int, default=8765)
    args = parser.parse_args()
    lan = wifi() if args.lan == 'auto' else args.lan
    if args.lan and not private(lan):
        parser.error('Use --lan followed by the Mac’s private Wi-Fi IPv4 address.')
    if not 1 <= args.port <= 65535:
        parser.error('Specify a port between 1 and 65535.')
    if not (SITE / 'explorer/index.html').is_file():
        parser.error('Extract the repository first, including dist/.')
    try:
        with server('127.0.0.1', args.port) as local:
            if lan:
                remote = server(lan, args.port)
                threading.Thread(target=remote.serve_forever, daemon=True).start()
                print(f'iPad on trusted Wi-Fi    http://{lan}:{args.port}/test/')
            print(f'Mac                      http://127.0.0.1:{args.port}/test/')
            print('Press Control-C to stop.', flush=True)
            local.serve_forever()
    except KeyboardInterrupt:
        pass
    except OSError as error:
        parser.error(f'{error}. Check the Wi-Fi address or try --port 8766.')
