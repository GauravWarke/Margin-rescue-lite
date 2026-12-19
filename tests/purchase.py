"""Run after the static build. Uses synthetic local purchases only."""
import threading,os
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def check(browser,width):
    p=browser.new_page(viewport={'width':width,'height':844},reduced_motion='reduce')
    p.set_default_timeout(6000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(url+'#home')
    p.click('#btn-sample')
    assert p.is_visible('#sampleNotice')
    p.click('#sampleNotice a')
    for n in [1,2]:
        if n==2:p.goto(url+'#purchase')
        assert not p.is_visible('#sampleNotice')
        for name,value in dict(Venue='West',Vendor='Test supplier',Date='2026-12-1'+str(n),Ref='INV-'+str(n),Total='33').items():
            p.fill('#bill'+name,value)
        p.select_option('#billTax','ex')
        for name,value in dict(item='Beans',price='34',size='1000' if n==1 else '900',count='1',ordered='1').items():
            p.fill('#billItems [name='+name+']',value)
        p.select_option('#billItems [name=unit]','g')
        p.click('#reviewBill')
        assert 'differs' in p.inner_text('#billCheck'),p.inner_text('#billCheck')
        p.fill('#billTotal','34')
        p.click('#reviewBill')
        assert ('Waiting for next purchase' if n==1 else '11.1%') in p.inner_text('#billCheck'),p.inner_text('#billCheck')
        assert p.is_disabled('#postBill')
        p.check('#billVerified')
        p.click('#postBill')
        assert p.is_visible('#ledger'),p.inner_text('#billCheck')
        assert ('Starting price' if n==1 else '11.1%') in p.inner_text('#history'),p.inner_text('#history')
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    p.locator('#history summary').first.click()
    assert '0.037778/g' in p.inner_text('#history')
    p.goto(url+'#purchase')
    p.set_input_files('#billFile',{'name':'sample.csv','mimeType':'text/csv','buffer':b'item,pack_size,unit,pack_count,pack_price,packs_ordered\nCoffee,900,g,1,34,1'})
    p.get_by_text('Load item rows').click()
    assert p.input_value('#billItems [name=item]')=='Coffee'
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert not errors,errors
    p.close()
    print(width,'purchase passed',flush=True)

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='public')) as server:
    url=f'http://127.0.0.1:{server.server_port}/'
    threading.Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
        for width in [390,1366,320]:check(b,width)
        b.close()
    server.shutdown()
