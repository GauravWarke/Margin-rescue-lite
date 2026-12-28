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
        p.on('dialog',lambda d:d.accept())
        for price,date in [(38,'2026-12-11'),(40,'2026-12-18')]:
            p.goto(url+'?studio=1#purchase')
            
            def read():
                csv='item,pack_size,unit,pack_count,pack_price,packs_ordered,gst_basis,currency\nBeans,1,kg,1,'+str(price)+',20,ex,AUD'
                p.set_input_files('#billFile',dict(name='test.csv',mimeType='text/csv',buffer=csv.encode()))
                p.wait_for_selector('#billPreview select')
            read()
            p.get_by_text('Load item rows',exact=True).click()
            for k,v in dict(Venue='West',Vendor='Roaster',Ref='INV-'+str(price),Date=date,Total=str(price*20),Discount='0').items():
                p.fill('#bill'+k,v)
            p.click('#reviewBill')
            p.check('#billVerified')
            p.click('#postBill')
            p.wait_for_selector('body[data-screen="ledger"]')
        def visit(page):
            p.goto(url+'?studio=1#'+page)
            p.wait_for_selector('body[data-screen="'+page+'"]')
        visit('pro')
        assert 'Beans' in p.inner_text('#pro')
        visit('teams')
        task=p.locator('#teams [data-taskrow]')
        assert task.count()==1
        task.locator('input').first.fill('Taylor')
        task.locator('select').select_option(index=2)
        visit('partners')
        assert 'Taylor' in p.inner_text('#partners') and 'Reviewed' in p.inner_text('#partners')
        p.fill('#partners textarea','Confirm the supplier adjustment')
        visit('ledger')
        for i in [0,1]:
            row=p.locator('#history .watchRow').first
            row.locator('summary').first.click()
            if not i:row.locator('.caseBox summary').click()
            form=row.locator('.caseBox form')
            for k,v in dict(actor='Owner',ref='NOTE' if not i else 'STMT-1',amount='40',**({'available':'40'} if i else {'due':'2027-01-01'})).items():
                form.locator('[name='+k+']').fill(v)
            form.locator('[type=checkbox]').check()
            form.locator('button').click()
            p.wait_for_selector('#history .watchRow:not([open])')
        visit('partners')
        assert 'Posted credit A$40.00' in p.inner_text('#partners')
        assert p.input_value('#partners textarea')=='Confirm the supplier adjustment'
        visit('teams')
        assert task.count()==1 and 'Posted credit A$40.00' in task.inner_text()
        assert not errors,errors
        print(width,'local handoff passed')
        p.close()
