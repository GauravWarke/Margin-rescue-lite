"""Start the local demo with an optional, masked, in-memory API key."""
import getpass,os,sys,threading,webbrowser
from server import Handler,ThreadingHTTPServer,ORIGIN
if __name__=='__main__':
    if sys.stdin.isatty() and not os.getenv('NEBIUS_API_KEY'):
        key=getpass.getpass('Nebius key (hidden, Enter to use offline): ').strip()
        if key:os.environ['NEBIUS_API_KEY']=key
    with ThreadingHTTPServer(('127.0.0.1',8765),Handler) as http:
        print(ORIGIN,'Open Compare > Nebius. Stop with Ctrl+C.')
        threading.Timer(.5,lambda:webbrowser.open(ORIGIN+'/#compare')).start()
        try:http.serve_forever()
        except KeyboardInterrupt:pass
