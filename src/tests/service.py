import http.client,io,os,sys,threading,json
from reportlab.pdfgen.canvas import Canvas
sys.path.insert(0,'.')
import server
os.environ.pop('NEBIUS_API_KEY',None)
os.environ.pop('NEBIUS_MODEL',None)
srv=server.ThreadingHTTPServer(('127.0.0.1',8765),server.Handler)
threading.Thread(target=srv.serve_forever,daemon=True).start()
def post(path,data,status,origin=server.ORIGIN):
    c=http.client.HTTPConnection('127.0.0.1',8765)
    c.request('POST','/api/'+path,data,{'Origin':origin})
    r=c.getresponse()
    assert r.status==status,r.status
    return r.read()
for text in ('Coffee 1kg $34',''):
    buf=io.BytesIO();pdf=Canvas(buf);pdf.drawString(50,700,text);pdf.showPage();pdf.save()
    result=post('pdf',buf.getvalue(),200 if text else 422)
    if text:assert text in json.loads(result)['text']
post('pdf',b'bad',422)
post('extract',b'test',503)
post('extract',b'test',403,'https://example.org')
for row in [dict(raw='absent'),dict(raw='a',pack_price='34abc')]:
    try:server.validate([row],'a')
    except ValueError:continue
    raise AssertionError
srv.shutdown()
print('7 service checks passed')
