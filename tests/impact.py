"""Run after npm run build. Only synthetic records on a loopback server."""
import os, threading, json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(Path(__file__).resolve().parents[1]/'public'))) as server:
    url=f'http://127.0.0.1:{server.server_port}/#settings'
    threading.Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
        for width in (320,1366):
            p=browser.new_page(viewport=dict(width=width,height=820),reduced_motion='reduce')
            p.set_default_timeout(4000)
            errors=[]
            p.on('pageerror',lambda e:errors.append(str(e)))
            def go(target):
                p.goto(url.split('#')[0]+'#'+target)
            for day,size in [('11','1000'),('18','900')]:
                go('purchase')
                for k,v in dict(Venue='West',Vendor='Roaster',Date='2026-12-'+day,Ref='B'+day,Total='34').items():
                    p.fill('#bill'+k,v)
                p.select_option('#billTax','ex')
                for k,v in dict(item='Coffee',grade='Dark',price='34',size=size,count='1',ordered='1').items():
                    p.fill('#billItems [name='+k+']',v)
                p.select_option('#billItems [name=unit]','g')
                p.click('#reviewBill')
                p.check('#billVerified')
                p.click('#postBill')
                p.wait_for_selector('#ledger')
            go('purchases')
            p.click('#continueHistory')
            p.wait_for_selector('#history .watchRow')
            go('shift')
            view=p.locator('#savedImpact')
            expect(view).to_contain_text('A$3.40')
            view.locator('.portion summary').click()
            for i,val in enumerate(['18','1','5','1000','60']):
                view.locator('.portion input').nth(i).fill(val)
            expect(view.locator('output')).to_contain_text('A$68.00')
            expect(view.locator('output')).to_contain_text('A$4.20')
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
            view.screenshot(path=f'/tmp/impact-{width}.png')
            p.emulate_media(media="print")
            p.evaluate("() => {window.print=()=>{window.printOK=document.querySelector('.impactPrint').offsetHeight>0 && document.querySelector('#paper').offsetHeight===0}}")
            view.get_by_text("Print or save PDF").evaluate("el=>el.click()")
            assert p.evaluate("window.printOK")
            p.emulate_media(media="screen")
            with p.expect_download() as d:
                view.get_by_text('Export evidence CSV').click()
            csv=d.value.path().read_text()
            assert 'B11' in csv and 'B18' in csv and '3.4' in csv
            view.locator('select').nth(1).select_option('Custom')
            for i,value in enumerate(['2026-12-01','2026-12-12']):
                view.locator('input[type=date]').nth(i).fill(value)
            expect(view).to_contain_text('0 of 1')
            go('ledger')
            p.locator('#history .watchRow summary').first.click()
            edit=p.locator('#history .watchRow[open] .correction').first
            edit.locator('summary').click()
            for i,value in enumerate(['2','33','66','18','Checked bill']):
                edit.locator('input').nth(i).fill(value)
            edit.get_by_text('Save correction').click()
            expect(p.locator('#notice')).to_contain_text('Correction recorded')
            go('shift')
            expect(view).to_contain_text('A$4.80')
            expect(view).to_contain_text('A$48.00')
            go('ledger')
            p.set_default_timeout(4500)
            for action,values,balance in [
                ('opened',dict(ref='C1',due='2026-12-28',amount='80'),'80.00 outstanding'),
                ('posted',dict(ref='S1',amount='50',available='50'),'30.00 outstanding'),
                ('posted',dict(ref='S2',amount='30',available='30'),'Settled'),
                ('reversed',dict(reason='Void'),'30.00 outstanding')]:
                p.locator('#history .watchRow > summary').first.click()
                if action=='opened':p.click('.caseBox summary')
                form=p.locator('.caseBox form').first
                form.locator('select').first.select_option(action)
                if action=='reversed':form.locator('[name=ref]').select_option('S2')
                for field,value in dict(actor='Owner',**values).items():
                    form.locator('[name='+field+']').fill(value)
                form.locator('[type=checkbox]').check()
                form.locator('button').click()
                expect(p.locator('#history')).to_contain_text(balance)
            go('quotes')
            p.click('#emptyDemo')
            p.click('#sections a[href="#purchases"]')
            p.click('#purchases a[href="#insights"]')
            expect(p.locator('#purchaseEvidence')).to_contain_text('A$55.98')
            assert not errors,errors
            p.close()
            print(width,'purchase, correction, dashboard, export and demo passed')
        browser.close()
    server.shutdown()
