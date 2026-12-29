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
        p.goto(url+'?studio=1#purchase')
        p.on('dialog',lambda d:d.accept())
        def read():
            csv='item,pack_size,unit,pack_count,pack_price,packs_ordered,gst_basis,currency\nBeans,1,kg,1,40,20,ex,AUD'
            p.set_input_files('#billFile',dict(name='test.csv',mimeType='text/csv',buffer=csv.encode()))
            p.wait_for_selector('#billPreview select')
        read()
        p.get_by_text('Load item rows',exact=True).click()
        for k,v in dict(Venue='West',Vendor='Roaster',Ref='INV-1',Date='2026-12-11',Total='800',Discount='0').items():
            p.fill('#bill'+k,v)
        p.click('#reviewBill')
        p.check('#billVerified')
        p.click('#postBill')
        p.locator('#history .watchRow > summary').first.click()
        p.get_by_text('Check delivery',exact=True).click()
        for count in [18,20,20]:
            pending=p.get_by_label("Product received").input_value()
            if count==20:p.get_by_label("Product received").select_option("resolved" if pending=="pending" else "pending")
            p.get_by_label('Total packs received so far').fill(str(count))
            p.get_by_label('Checked by',exact=True).fill('Test reviewer')
            p.get_by_label('Delivery note or evidence reference').fill('NOTE-'+str(count))
            p.get_by_text('Record delivery check' if count==18 else 'Update delivery check' if pending=='pending' else 'Record later delivery',exact=True).click()
            if count==18:
                p.get_by_text('2 missing',exact=False).first.wait_for()
                assert '80.00' in p.inner_text('#watchHint')
                p.goto(url+'?studio=1#teams')
                p.get_by_text('Delivery checks · 1').click()
                p.click('[data-receipt]')
                p.wait_for_selector('#history .watchRow[open]')
            elif pending!='pending':
                p.locator('#history .watchRow > summary').first.click()
                p.get_by_text('Substitution under review',exact=False).first.wait_for()
                p.get_by_label('Product received').wait_for()
            else:
                p.locator('#history .watchRow > summary').first.click()
            fits()
            assert '0.00' in p.inner_text('#watchTotals')
        p.get_by_text('Delivery checked',exact=True).click()
        assert 'No credit created' in p.inner_text('#history')
        assert not errors,errors
        print(width,'F07 passed')
        p.close()
