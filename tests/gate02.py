"""Local browser acceptance only. Run from project root after npm run build."""
import os, threading, json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

os.chdir('public')
server=ThreadingHTTPServer(('127.0.0.1',0), SimpleHTTPRequestHandler)
threading.Thread(target=server.serve_forever, daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    for width in (320,390,768,1440):
        p=browser.new_page(viewport={'width':width,'height':844},reduced_motion='reduce')
        p.set_default_timeout(5000)
        errors=[]
        p.on('pageerror',lambda error:errors.append(str(error)))
        def fits():
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),p.url
        p.goto(url+'#purchase')
        p.on('dialog',lambda d:d.accept())
        def read():
            csv='item,pack_size,unit,pack_count,pack_price,packs_ordered,gst_basis,currency\nBeans,1,kg,1,34,2,ex,AUD'
            p.set_input_files('#billFile',dict(name='test.csv',mimeType='text/csv',buffer=csv.encode()))
            p.wait_for_selector('#billPreview select')
        read()
        p.get_by_text('Load item rows',exact=True).click()
        for k,v in dict(Venue='West',Vendor='Roaster',Ref='INV-1',Date='2026-12-11',Total='67',Discount='1').items():
            p.fill('#bill'+k,v)
        p.click('#reviewBill')
        info=p.inner_text('#billCheck')
        assert all(x in info for x in ['West','Roaster','AUD','67.00','68.00','Row 2','34.00','1.00','Excluding GST']),info
        fits()
        p.check('#rememberColumns')
        p.check('#billVerified')
        p.click('#postBill')
        p.wait_for_selector('body[data-screen="ledger"]')
        p.goto(url+'#purchase')
        read()
        p.fill('#billVendor','Roaster')
        p.select_option('#billTax','ex')
        for venue in ['East','West']:
            p.fill('#billVenue',venue)
            p.get_by_text('Use saved columns for this supplier',exact=True).click()
            assert ('No matching' if venue=='East' else 'Check these columns') in p.inner_text('#readStatus')
        p.fill('#billVenue','East')
        p.get_by_text('Load item rows',exact=True).click()
        assert 'again' in p.inner_text('#readStatus')
        p.goto(url+'#settings')
        def export():
            with p.expect_download() as save:
                p.click('#exportLog')
            return save.value.path().read_bytes()
        original=export()
        data=json.loads(original)
        assert len(data['records'])==1 and data['records'][0]['total']==6700
        def restore(raw):
            p.set_input_files('#watchFile',dict(name='backup.json',mimeType='application/json',buffer=raw))
        data['records'][0]['total']+=1
        restore(json.dumps(data).encode())
        p.wait_for_function("document.querySelector('#notice').textContent.includes('Could not open')")
        assert not p.is_visible('#backupReview') and export()==original
        restore(original)
        p.wait_for_selector('#backupReview')
        assert '1 identical' in p.inner_text('#restoreCounts')
        p.click('#cancelReview')
        assert not errors,errors
        print(width,'passed',flush=True)
        p.close()
    browser.close()
server.shutdown()
